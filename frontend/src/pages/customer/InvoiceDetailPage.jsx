import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Printer,
  Sprout,
  AlertTriangle,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import {
  getAdminSidebarLinks,
  getCustomerSidebarLinks,
  getGardenerSidebarLinks,
} from '../../utils/roleNavigation';
import { invoiceService } from '../../services/invoiceService';
import {
  getBookingStatusMeta,
  getOrderStatusMeta,
  getPaymentStatusMeta,
} from '../../utils/statusBadges';

export default function InvoiceDetailPage({ lookupMode = 'id' }) {
  const { id, orderId, bookingId } = useParams();
  const location = useLocation();
  const { user, token, showToast } = useAuth();
  const { cartCount } = useCart();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  const fetchInvoice = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      let res;
      if (lookupMode === 'order' && orderId) {
        res = await invoiceService.getByOrder(orderId, token);
      } else if (lookupMode === 'booking' && bookingId) {
        res = await invoiceService.getByBooking(bookingId, token);
      } else if (id) {
        res = await invoiceService.getById(id, token);
      } else {
        throw new Error('Missing invoice identifier.');
      }

      if (!res.ok) throw new Error(res.data?.error || 'Unable to load invoice.');
      setInvoice(res.data.invoice);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, lookupMode, id, orderId, bookingId]);

  useEffect(() => {
    fetchInvoice();
  }, [fetchInvoice]);

  const handleDownloadPdf = async () => {
    if (!invoice) return;
    setDownloading(true);
    try {
      const blob = await invoiceService.downloadPdfBlob(invoice._id, token);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoice.invoiceCode}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDownloading(false);
    }
  };

  const sidebarLinks =
    user?.role === 'admin'
      ? getAdminSidebarLinks({ pathname: location.pathname })
      : user?.role === 'gardener'
        ? getGardenerSidebarLinks({ pathname: location.pathname })
        : getCustomerSidebarLinks({ pathname: location.pathname, search: location.search, cartCount });

  const backPath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'gardener'
        ? '/gardener?tab=invoices'
        : '/invoices';

  const payMeta = getPaymentStatusMeta(invoice?.paymentStatus);
  const statusMeta =
    invoice?.targetType === 'booking'
      ? getBookingStatusMeta(invoice?.fulfillmentStatus)
      : getOrderStatusMeta(invoice?.fulfillmentStatus);

  return (
    <DashboardLayout
      title={invoice ? `Invoice ${invoice.invoiceCode}` : 'Invoice'}
      subtitle="Read-only verified Florva invoice generated from database records."
      role={user?.role || 'customer'}
      sidebarLinks={sidebarLinks}
      headerActions={
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Link to={backPath}>
            <Button variant="outline" size="sm" icon={ArrowLeft}>
              Back
            </Button>
          </Link>
          {invoice && (
            <>
              <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()}>
                Print
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={Download}
                isLoading={downloading}
                onClick={handleDownloadPdf}
              >
                Download PDF
              </Button>
            </>
          )}
        </div>
      }
    >
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <Card padding="p-8" className="text-center text-xs text-charcoal-600 dark:text-charcoal-400">
          Loading invoice...
        </Card>
      ) : invoice ? (
        <Card padding="p-0" className="max-w-4xl mx-auto overflow-hidden invoice-printable">
          {/* Header Banner */}
          <div className="bg-forest text-white px-6 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                <Sprout className="w-5 h-5 text-sage-200" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight">FLORVA</h2>
                <p className="text-xs text-sage-100">{invoice.platformName}</p>
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-xs uppercase tracking-widest text-sage-200 font-semibold">
                {invoice.targetType === 'booking' ? 'Service Invoice' : 'Order Invoice'}
              </p>
              <p className="font-mono text-lg font-bold">{invoice.invoiceCode}</p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6 text-xs">
            {/* Metadata & Badges */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pb-5 border-b border-charcoal-200 dark:border-night-700">
              <div>
                <p className="text-charcoal-500 dark:text-charcoal-400 font-semibold uppercase text-[10px]">
                  Issue Date
                </p>
                <p className="font-bold text-charcoal-900 dark:text-gray-100 mt-0.5">
                  {new Date(invoice.issuedAt).toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="text-charcoal-500 dark:text-charcoal-400 font-semibold uppercase text-[10px]">
                  {invoice.targetType === 'booking' ? 'Booking Reference' : 'Order Reference'}
                </p>
                <p className="font-mono font-bold text-forest-900 dark:text-sage-300 mt-0.5">
                  {invoice.referenceNumber}
                </p>
              </div>
              <div>
                <p className="text-charcoal-500 dark:text-charcoal-400 font-semibold uppercase text-[10px] mb-1">
                  Payment Status
                </p>
                <Badge variant={payMeta.variant} size="sm">{payMeta.label}</Badge>
              </div>
              <div>
                <p className="text-charcoal-500 dark:text-charcoal-400 font-semibold uppercase text-[10px] mb-1">
                  {invoice.targetType === 'booking' ? 'Booking Status' : 'Order Status'}
                </p>
                <Badge variant={statusMeta.variant} size="sm">{statusMeta.label}</Badge>
              </div>
            </div>

            {/* Customer & Gardener */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-forest-700 dark:text-sage-400">
                  Bill To (Customer)
                </p>
                <p className="text-sm font-bold text-charcoal-900 dark:text-gray-100">
                  {invoice.customerSnapshot?.name}
                </p>
                {invoice.customerSnapshot?.email && (
                  <p className="text-charcoal-600 dark:text-charcoal-300">{invoice.customerSnapshot.email}</p>
                )}
                {invoice.customerSnapshot?.phone && (
                  <p className="text-charcoal-600 dark:text-charcoal-300">{invoice.customerSnapshot.phone}</p>
                )}
                {invoice.customerSnapshot?.address && (
                  <p className="text-charcoal-600 dark:text-charcoal-300">{invoice.customerSnapshot.address}</p>
                )}
              </div>

              {invoice.gardenerSnapshot && (
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-forest-700 dark:text-sage-400">
                    Service Gardener
                  </p>
                  <p className="text-sm font-bold text-charcoal-900 dark:text-gray-100">
                    {invoice.gardenerSnapshot.shopName || invoice.gardenerSnapshot.name}
                  </p>
                  <p className="text-charcoal-600 dark:text-charcoal-300">{invoice.gardenerSnapshot.name}</p>
                  {invoice.gardenerSnapshot.email && (
                    <p className="text-charcoal-600 dark:text-charcoal-300">{invoice.gardenerSnapshot.email}</p>
                  )}
                  {invoice.gardenerSnapshot.phone && (
                    <p className="text-charcoal-600 dark:text-charcoal-300">{invoice.gardenerSnapshot.phone}</p>
                  )}
                </div>
              )}
            </div>

            {/* Line Items Table */}
            <div className="overflow-x-auto border border-charcoal-200 dark:border-night-700 rounded-xl">
              <table className="w-full text-left">
                <thead className="bg-offwhite-100 dark:bg-night-900 text-forest-900 dark:text-sage-300 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Item / Service</th>
                    <th className="px-3 py-3 font-semibold text-right">Qty</th>
                    <th className="px-3 py-3 font-semibold text-right">Unit Price</th>
                    <th className="px-4 py-3 font-semibold text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-charcoal-200 dark:divide-night-700">
                  {(invoice.items || []).map((item, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-charcoal-900 dark:text-gray-100">{item.name}</p>
                        {item.description && (
                          <p className="text-[11px] text-charcoal-600 dark:text-charcoal-400 mt-0.5">
                            {item.description}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">{item.quantity}</td>
                      <td className="px-3 py-3 text-right">৳{Number(item.unitPrice).toLocaleString()}</td>
                      <td className="px-4 py-3 text-right font-bold">
                        ৳{Number(item.lineTotal).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals & Payment Method */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2">
              <div className="space-y-1 text-charcoal-600 dark:text-charcoal-400">
                <p>
                  <span className="font-semibold text-charcoal-800 dark:text-gray-200">Payment Method:</span>{' '}
                  {invoice.paymentMethod}
                </p>
                {invoice.paidAt && (
                  <p className="text-emerald-700 dark:text-emerald-400">
                    Paid on {new Date(invoice.paidAt).toLocaleString()}
                  </p>
                )}
              </div>

              <div className="w-full sm:w-72 space-y-2 p-4 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700">
                <div className="flex justify-between">
                  <span className="text-charcoal-600 dark:text-charcoal-400">Subtotal</span>
                  <span>৳{Number(invoice.subtotal).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-charcoal-600 dark:text-charcoal-400">Delivery Fee</span>
                  <span>{invoice.deliveryFee === 0 ? 'Free' : `৳${invoice.deliveryFee}`}</span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-forest-900 dark:text-sage-300 pt-2 border-t border-charcoal-200 dark:border-night-700">
                  <span>Total</span>
                  <span>৳{Number(invoice.totalAmount).toLocaleString()} BDT</span>
                </div>
              </div>
            </div>
          </div>
        </Card>
      ) : null}
    </DashboardLayout>
  );
}
