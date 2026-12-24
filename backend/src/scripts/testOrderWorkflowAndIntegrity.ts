import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Stripe from 'stripe';
import { env } from '../config/environment.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

const TEST_PORT = 5056;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

const waitForServer = async (url: string, timeoutMs = 15000): Promise<void> => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry until server boots
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for test server at ${url}`);
};

const apiJson = async (
  route: string,
  options: {
    method?: string;
    token?: string;
    body?: Record<string, unknown>;
  } = {}
) => {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE_URL}${route}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json()) as Record<string, any>;
  return { status: res.status, ok: res.ok, data };
};

const sendSignedWebhook = async (eventPayload: Record<string, unknown>) => {
  const rawPayload = JSON.stringify(eventPayload);
  const signer = new Stripe('sk_test_signing_only');
  const signature = signer.webhooks.generateTestHeaderString({
    payload: rawPayload,
    secret: env.stripeWebhookSecret,
  });

  const res = await fetch(`${BASE_URL}/api/stripe/webhook`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'stripe-signature': signature,
    },
    body: rawPayload,
  });
  const data = (await res.json()) as Record<string, any>;
  return { status: res.status, ok: res.ok, data };
};

async function runTests(): Promise<void> {
  if (!env.isStripeWebhookConfigured) {
    throw new Error(
      'STRIPE_WEBHOOK_SECRET must be configured in backend/.env to run webhook verification tests.'
    );
  }

  await mongoose.connect(env.databaseUrl);
  const db = mongoose.connection.db!;

  const getCounts = async () => ({
    users: await db.collection('users').countDocuments(),
    products: await db.collection('products').countDocuments(),
    orders: await db.collection('orders').countDocuments(),
    servicebookings: await db.collection('servicebookings').countDocuments(),
    invoices: await db.collection('invoices').countDocuments(),
    stripewebhookevents: await db
      .collection('stripewebhookevents')
      .countDocuments(),
  });

  const baselineCounts = await getCounts();
  const baselineCounters = await db.collection('counters').find({}).toArray();

  const serverProc = spawn('node', ['dist/server.js'], {
    cwd: backendRoot,
    env: { ...process.env, PORT: String(TEST_PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let serverLogs = '';
  serverProc.stdout.on('data', (c) => {
    serverLogs += c.toString();
  });
  serverProc.stderr.on('data', (c) => {
    serverLogs += c.toString();
  });

  const createdUserIds: mongoose.Types.ObjectId[] = [];
  const createdProductIds: mongoose.Types.ObjectId[] = [];
  const createdOrderIds: mongoose.Types.ObjectId[] = [];
  const createdWebhookEventIds: string[] = [];

  let passed = 0;
  const pass = (name: string) => {
    passed += 1;
    console.log(`PASS [${passed}]: ${name}`);
  };

  try {
    await waitForServer(`${BASE_URL}/api/payments/config`);

    // Create isolated temporary customer, two gardeners (owner + unrelated), and product
    const ts = Date.now();
    const tempCustomerId = new mongoose.Types.ObjectId();
    const tempGardenerId = new mongoose.Types.ObjectId();
    const unrelatedGardenerId = new mongoose.Types.ObjectId();
    const tempProductId = new mongoose.Types.ObjectId();
    createdUserIds.push(tempCustomerId, tempGardenerId, unrelatedGardenerId);
    createdProductIds.push(tempProductId);

    await db.collection('users').insertMany([
      {
        _id: tempCustomerId,
        name: 'Florva Test Customer',
        email: `test-cust-${ts}@example.com`,
        password: 'hashed_placeholder_not_for_login',
        role: 'customer',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: tempGardenerId,
        name: 'Florva Test Gardener',
        email: `test-gard-${ts}@example.com`,
        password: 'hashed_placeholder_not_for_login',
        role: 'gardener',
        isActive: true,
        approvalStatus: 'approved',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: unrelatedGardenerId,
        name: 'Florva Unrelated Gardener',
        email: `test-other-gard-${ts}@example.com`,
        password: 'hashed_placeholder_not_for_login',
        role: 'gardener',
        isActive: true,
        approvalStatus: 'approved',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    const INITIAL_STOCK = 20;
    const UNIT_PRICE = 1000;
    await db.collection('products').insertOne({
      _id: tempProductId,
      gardener: tempGardenerId,
      name: 'Test Workflow Monstera',
      category: 'Indoor Plants',
      description: 'Isolated automated test plant specimen.',
      price: UNIT_PRICE,
      stock: INITIAL_STOCK,
      inStock: true,
      status: 'in_stock',
      image: '/uploads/products/test.png',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const customerToken = jwt.sign({ id: tempCustomerId.toString() }, env.jwtSecret, {
      expiresIn: '1h',
    });
    const gardenerToken = jwt.sign({ id: tempGardenerId.toString() }, env.jwtSecret, {
      expiresIn: '1h',
    });
    const unrelatedGardenerToken = jwt.sign(
      { id: unrelatedGardenerId.toString() },
      env.jwtSecret,
      { expiresIn: '1h' }
    );

    const makeOrder = async (
      paymentMethod: 'Cash on Delivery' | 'Online Payment (Stripe)',
      quantity = 1
    ) => {
      const res = await apiJson('/api/orders', {
        method: 'POST',
        token: customerToken,
        body: {
          items: [{ productId: tempProductId.toString(), quantity }],
          shippingAddress: {
            fullName: 'Florva Test Customer',
            phone: '01700000000',
            street: 'Test Street 1',
            city: 'Dhaka',
            postalCode: '1230',
          },
          paymentMethod,
        },
      });
      assert.equal(res.status, 201, `Expected 201 creating order, got ${res.status}: ${JSON.stringify(res.data)}`);
      createdOrderIds.push(new mongoose.Types.ObjectId(res.data.order._id));
      return res.data.order;
    };

    const getProductStock = async () => {
      const p = await db.collection('products').findOne({ _id: tempProductId });
      return p!.stock as number;
    };

    // TEST 1: Stripe order starts Pending + Unpaid
    const stripeOrder = await makeOrder('Online Payment (Stripe)', 1);
    assert.equal(stripeOrder.orderStatus, 'pending');
    assert.equal(stripeOrder.paymentStatus, 'unpaid');
    assert.ok(stripeOrder.invoiceCode, 'Order should have an invoiceCode');
    const stripeInvoiceCode = stripeOrder.invoiceCode;
    pass('Stripe order created as Pending and Unpaid with unique invoiceCode');

    // TEST 2: Retrying Stripe Checkout session reuses same order & invoiceCode
    if (env.isStripeConfigured) {
      const retry1 = await apiJson(
        `/api/payments/orders/${stripeOrder._id}/checkout-session`,
        { method: 'POST', token: customerToken }
      );
      assert.equal(retry1.status, 200, `Stripe session #1 failed: ${retry1.data.error}`);
      const retry2 = await apiJson(
        `/api/payments/orders/${stripeOrder._id}/checkout-session`,
        { method: 'POST', token: customerToken }
      );
      assert.equal(retry2.status, 200, `Stripe session #2 failed: ${retry2.data.error}`);
      const invoiceCount = await db
        .collection('invoices')
        .countDocuments({ order: new mongoose.Types.ObjectId(stripeOrder._id) });
      const fetchedOrder = await apiJson(`/api/orders/${stripeOrder._id}`, {
        token: customerToken,
      });
      assert.equal(invoiceCount, 1);
      assert.equal(fetchedOrder.data.order.invoiceCode, stripeInvoiceCode);
      assert.equal(fetchedOrder.data.order.orderStatus, 'pending');
      assert.equal(fetchedOrder.data.order.paymentStatus, 'pending');
      pass('Retrying Stripe payment reuses same order and single invoiceCode');
    } else {
      console.log('SKIP: Stripe live retry skipped (STRIPE_SECRET_KEY not configured)');
    }

    // TEST 3: Failed & expired Stripe webhooks do NOT mark order Paid or Confirmed
    const failEventId = `evt_test_fail_${ts}`;
    createdWebhookEventIds.push(failEventId);
    const failRes = await sendSignedWebhook({
      id: failEventId,
      object: 'event',
      type: 'payment_intent.payment_failed',
      data: {
        object: {
          id: `pi_test_fail_${ts}`,
          object: 'payment_intent',
          metadata: { targetType: 'order', targetId: stripeOrder._id },
          last_payment_error: { code: 'card_declined', message: 'Card declined' },
        },
      },
    });
    assert.equal(failRes.status, 200);
    let afterFail = await db
      .collection('orders')
      .findOne({ _id: new mongoose.Types.ObjectId(stripeOrder._id) });
    assert.equal(afterFail!.paymentStatus, 'failed');
    assert.equal(afterFail!.orderStatus, 'pending');

    const expEventId = `evt_test_exp_${ts}`;
    createdWebhookEventIds.push(expEventId);
    const expRes = await sendSignedWebhook({
      id: expEventId,
      object: 'event',
      type: 'checkout.session.expired',
      data: {
        object: {
          id: `cs_test_exp_${ts}`,
          object: 'checkout.session',
          metadata: { targetType: 'order', targetId: stripeOrder._id },
        },
      },
    });
    assert.equal(expRes.status, 200);
    afterFail = await db
      .collection('orders')
      .findOne({ _id: new mongoose.Types.ObjectId(stripeOrder._id) });
    assert.equal(afterFail!.paymentStatus, 'unpaid');
    assert.equal(afterFail!.orderStatus, 'pending');
    pass('Failed and expired Stripe webhooks do not mark order Paid or Confirmed');

    // TEST 4: Verified Stripe payment webhook marks order Paid AND Confirmed + syncs invoice
    const paidEventId = `evt_test_paid_${ts}`;
    createdWebhookEventIds.push(paidEventId);
    const paidRes = await sendSignedWebhook({
      id: paidEventId,
      object: 'event',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_test_paid_${ts}`,
          object: 'checkout.session',
          payment_status: 'paid',
          payment_intent: `pi_test_paid_${ts}`,
          amount_total: Math.round(stripeOrder.totalAmount * 100),
          metadata: { targetType: 'order', targetId: stripeOrder._id },
        },
      },
    });
    assert.equal(paidRes.status, 200);
    const paidOrderDoc = await db
      .collection('orders')
      .findOne({ _id: new mongoose.Types.ObjectId(stripeOrder._id) });
    const paidInvDoc = await db
      .collection('invoices')
      .findOne({ order: new mongoose.Types.ObjectId(stripeOrder._id) });
    assert.equal(paidOrderDoc!.paymentStatus, 'paid');
    assert.equal(paidOrderDoc!.orderStatus, 'confirmed');
    assert.ok(paidOrderDoc!.confirmedAt);
    assert.equal(paidInvDoc!.invoiceCode, stripeInvoiceCode);
    assert.equal(paidInvDoc!.paymentStatus, 'paid');
    assert.equal(paidInvDoc!.fulfillmentStatus, 'confirmed');
    pass('Verified Stripe webhook marks order Paid & Confirmed and syncs invoice');

    // TEST 5: Duplicate webhook event is ignored idempotently
    const dupRes = await sendSignedWebhook({
      id: paidEventId,
      object: 'event',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_test_paid_${ts}`,
          object: 'checkout.session',
          payment_status: 'paid',
          payment_intent: `pi_test_paid_${ts}`,
          amount_total: Math.round(stripeOrder.totalAmount * 100),
          metadata: { targetType: 'order', targetId: stripeOrder._id },
        },
      },
    });
    assert.equal(dupRes.status, 200);
    assert.equal(dupRes.data.duplicate, true);
    pass('Duplicate webhook event rejected idempotently');

    // TEST 6: Customer cannot cancel a Confirmed order
    const custCancelConfirmed = await apiJson(
      `/api/orders/${stripeOrder._id}/cancel`,
      {
        method: 'PATCH',
        token: customerToken,
        body: { reason: 'Changed my mind' },
      }
    );
    assert.equal(custCancelConfirmed.status, 400);
    pass('Customer cannot cancel a Confirmed order');

    // TEST 7: Gardener cancelling a paid order keeps paymentStatus = 'paid' (not falsely refunded)
    const gardCancelPaid = await apiJson(`/api/orders/${stripeOrder._id}/cancel`, {
      method: 'PATCH',
      token: gardenerToken,
      body: { reason: 'Out of stock in nursery' },
    });
    assert.equal(gardCancelPaid.status, 200);
    assert.equal(gardCancelPaid.data.order.orderStatus, 'cancelled');
    assert.equal(gardCancelPaid.data.order.paymentStatus, 'paid');
    assert.equal(gardCancelPaid.data.order.refundedAt, null);
    assert.equal(gardCancelPaid.data.order.cancelledByRole, 'gardener');
    assert.equal(gardCancelPaid.data.order.invoiceCode, stripeInvoiceCode);
    pass('Gardener cancelling a Paid order preserves paymentStatus=paid until explicit refund');

    // TEST 8: COD order stays Pending + Unpaid, and Confirming does NOT mark Paid
    const codOrder = await makeOrder('Cash on Delivery', 1);
    assert.equal(codOrder.orderStatus, 'pending');
    assert.equal(codOrder.paymentStatus, 'unpaid');
    assert.equal(codOrder.cancellationReason, '');
    const codConfirm = await apiJson(`/api/orders/${codOrder._id}/status`, {
      method: 'PATCH',
      token: gardenerToken,
      body: { status: 'confirmed' },
    });
    assert.equal(codConfirm.status, 200);
    assert.equal(codConfirm.data.order.orderStatus, 'confirmed');
    assert.equal(codConfirm.data.order.paymentStatus, 'unpaid');
    pass('COD order stays Unpaid after gardener confirmation');

    // TEST 9: Pending cancellation with Other requires customReason
    const otherOrder = await makeOrder('Cash on Delivery', 2);
    const missingCustom = await apiJson(`/api/orders/${otherOrder._id}/cancel`, {
      method: 'PATCH',
      token: customerToken,
      body: { reason: 'Other', customReason: '  ' },
    });
    assert.equal(missingCustom.status, 400);

    const invalidReason = await apiJson(`/api/orders/${otherOrder._id}/cancel`, {
      method: 'PATCH',
      token: customerToken,
      body: { reason: 'Not a valid reason' },
    });
    assert.equal(invalidReason.status, 400);

    const longCustomExplanation =
      'I had to cancel this plant order because my building management suddenly scheduled exterior balcony renovation and waterproofing work for the next three weeks.\n' +
      'I will not have a safe shaded space to keep indoor or balcony plants during the dust and painting process, and nobody will be home during daytime delivery hours to receive the package properly. ' +
      'Please restock these plants for now — I plan to place a fresh order once the renovation work is completely finished.';
    assert.ok(longCustomExplanation.length > 400);

    const stockBeforeOtherCancel = await getProductStock();
    const otherCancelOk = await apiJson(`/api/orders/${otherOrder._id}/cancel`, {
      method: 'PATCH',
      token: customerToken,
      body: { reason: 'Other', customReason: longCustomExplanation },
    });
    assert.equal(otherCancelOk.status, 200);
    assert.equal(otherCancelOk.data.order.orderStatus, 'cancelled');
    assert.equal(otherCancelOk.data.order.cancellationReason, 'Other');
    assert.equal(
      otherCancelOk.data.order.cancellationCustomReason,
      longCustomExplanation
    );
    assert.equal(otherCancelOk.data.order.cancelledBy, tempCustomerId.toString());
    assert.equal(otherCancelOk.data.order.cancelledByRole, 'customer');
    assert.equal(await getProductStock(), stockBeforeOtherCancel + 2);
    pass('Pending cancellation validates Other customReason, stores long metadata, and restores stock');

    // TEST 10: Duplicate cancel fails & does NOT double-restore stock
    const stockAfterFirstCancel = await getProductStock();
    const dupCancel = await apiJson(`/api/orders/${otherOrder._id}/cancel`, {
      method: 'PATCH',
      token: customerToken,
      body: { reason: 'Changed my mind' },
    });
    assert.ok(dupCancel.status === 400 || dupCancel.status === 409);
    assert.equal(await getProductStock(), stockAfterFirstCancel);
    pass('Duplicate cancellation rejected without double-restoring stock');

    // TEST 11: Cancelled order cannot progress through fulfillment
    const advanceCancelled = await apiJson(`/api/orders/${otherOrder._id}/status`, {
      method: 'PATCH',
      token: gardenerToken,
      body: { status: 'confirmed' },
    });
    assert.equal(advanceCancelled.status, 400);
    pass('Cancelled order cannot advance to Confirmed');

    // TEST 12: Full long cancellation reason visible to customer & owning gardener; unrelated gardener denied (403)
    const custView = await apiJson(`/api/orders/${otherOrder._id}`, {
      token: customerToken,
    });
    const gardView = await apiJson(`/api/orders/${otherOrder._id}`, {
      token: gardenerToken,
    });
    const gardList = await apiJson('/api/orders', {
      token: gardenerToken,
    });
    const unrelatedGardView = await apiJson(`/api/orders/${otherOrder._id}`, {
      token: unrelatedGardenerToken,
    });
    assert.equal(custView.data.order.cancellationReason, 'Other');
    assert.equal(
      custView.data.order.cancellationCustomReason,
      longCustomExplanation
    );
    assert.equal(gardView.data.order.cancellationReason, 'Other');
    assert.equal(
      gardView.data.order.cancellationCustomReason,
      longCustomExplanation
    );
    const listedCancelled = (gardList.data.orders || []).find(
      (o: Record<string, any>) => o._id === otherOrder._id
    );
    assert.ok(listedCancelled, 'Cancelled order should appear in owning gardener order list');
    assert.equal(listedCancelled.cancellationCustomReason, longCustomExplanation);
    assert.equal(unrelatedGardView.status, 403);
    // Original invoice preserved with same code & cancelled fulfillmentStatus
    const cancelledInv = await db
      .collection('invoices')
      .findOne({ order: new mongoose.Types.ObjectId(otherOrder._id) });
    assert.equal(cancelledInv!.invoiceCode, otherOrder.invoiceCode);
    assert.equal(cancelledInv!.fulfillmentStatus, 'cancelled');
    pass('Full long cancellation reason returned to customer & owning gardener; unrelated gardener gets 403; invoice preserved');

    // TEST 13: Simultaneous customer cancel & gardener confirm -> strictly ONE wins
    const raceOrder = await makeOrder('Cash on Delivery', 1);
    const [raceCancel, raceConfirm] = await Promise.all([
      apiJson(`/api/orders/${raceOrder._id}/cancel`, {
        method: 'PATCH',
        token: customerToken,
        body: { reason: 'Changed my mind' },
      }),
      apiJson(`/api/orders/${raceOrder._id}/status`, {
        method: 'PATCH',
        token: gardenerToken,
        body: { status: 'confirmed' },
      }),
    ]);
    const winners = [raceCancel.ok, raceConfirm.ok].filter(Boolean).length;
    assert.equal(
      winners,
      1,
      `Expected exactly 1 winner in race, got cancel=${raceCancel.status}, confirm=${raceConfirm.status}`
    );
    pass('Simultaneous cancel & confirm allows strictly one winner');

    // TEST 14: Concurrent order creation yields strictly unique invoiceCodes
    const concurrentOrders = await Promise.all([
      makeOrder('Cash on Delivery', 1),
      makeOrder('Cash on Delivery', 1),
      makeOrder('Cash on Delivery', 1),
    ]);
    const uniqueCodes = new Set(concurrentOrders.map((o) => o.invoiceCode));
    assert.equal(uniqueCodes.size, 3);
    pass('Concurrent order creation generates strictly unique invoiceCodes');

    console.log(`\nALL ${passed} AUTOMATED TESTS PASSED.`);
  } finally {
    serverProc.kill();
    await new Promise((r) => setTimeout(r, 300));

    if (createdOrderIds.length > 0) {
      await db.collection('orders').deleteMany({ _id: { $in: createdOrderIds } });
      await db
        .collection('invoices')
        .deleteMany({ order: { $in: createdOrderIds } });
    }
    if (createdWebhookEventIds.length > 0) {
      await db
        .collection('stripewebhookevents')
        .deleteMany({ eventId: { $in: createdWebhookEventIds } });
    }
    if (createdProductIds.length > 0) {
      await db
        .collection('products')
        .deleteMany({ _id: { $in: createdProductIds } });
    }
    if (createdUserIds.length > 0) {
      await db.collection('users').deleteMany({ _id: { $in: createdUserIds } });
    }

    await db.collection('counters').deleteMany({});
    if (baselineCounters.length > 0) {
      await db.collection('counters').insertMany(baselineCounters);
    }

    const finalCounts = await getCounts();
    const clean =
      JSON.stringify(baselineCounts) === JSON.stringify(finalCounts);
    console.log('CLEANUP_COUNTS_MATCH_BASELINE:', clean, finalCounts);

    await mongoose.disconnect();
    if (!clean) {
      throw new Error('Database counts did not match baseline after cleanup!');
    }
  }
}

runTests().catch((err) => {
  console.error('TEST_SUITE_FAILED:', err);
  process.exit(1);
});
