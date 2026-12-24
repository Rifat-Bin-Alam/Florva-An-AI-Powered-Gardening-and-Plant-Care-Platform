import PDFDocument from 'pdfkit';
import type { IInvoiceDocument } from './invoice.interface.js';

const formatPaymentStatus = (raw: string): string => {
  const map: Record<string, string> = {
    unpaid: 'Unpaid',
    pending: 'Pending',
    paid: 'Paid',
    failed: 'Failed',
    cancelled: 'Cancelled',
    refunded: 'Refunded',
  };
  return map[raw] || raw;
};

const formatFulfillmentStatus = (
  raw: string,
  targetType: 'order' | 'booking'
): string => {
  if (raw === 'pending') {
    return targetType === 'booking' ? 'Pending Confirmation' : 'Pending';
  }
  const map: Record<string, string> = {
    confirmed: 'Confirmed',
    in_progress: 'In Progress',
    completed: 'Completed',
    delivered: 'Delivered',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
    refunded: 'Refunded',
  };
  return map[raw] || raw;
};

/**
 * Render a clean, downloadable PDF buffer for a Florva Invoice using PDFKit.
 */
export const buildInvoicePdfBuffer = async (
  invoice: IInvoiceDocument
): Promise<Buffer> => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const forest = '#174D32';
    const muted = '#4B5563';
    const border = '#D1D5DB';

    // Header band
    doc.rect(0, 0, doc.page.width, 96).fill(forest);
    doc
      .fillColor('#FFFFFF')
      .fontSize(24)
      .font('Helvetica-Bold')
      .text('FLORVA', 48, 28);
    doc
      .fillColor('#DDECE2')
      .fontSize(10)
      .font('Helvetica')
      .text('Botanical Plant Care & Gardening Platform', 48, 58);

    doc
      .fillColor('#FFFFFF')
      .fontSize(16)
      .font('Helvetica-Bold')
      .text('INVOICE', 400, 28, { align: 'right', width: 147 });
    doc
      .fillColor('#DDECE2')
      .fontSize(9)
      .font('Helvetica')
      .text(invoice.invoiceCode, 360, 52, { align: 'right', width: 187 });

    // Metadata row
    let y = 122;
    doc.fillColor('#111827').fontSize(9).font('Helvetica-Bold');
    doc.text('Invoice Code:', 48, y);
    doc.font('Helvetica').text(invoice.invoiceCode, 130, y);

    doc.font('Helvetica-Bold').text('Issued Date:', 340, y);
    doc
      .font('Helvetica')
      .text(new Date(invoice.issuedAt).toLocaleDateString(), 420, y);

    y += 16;
    doc
      .font('Helvetica-Bold')
      .text(
        invoice.targetType === 'order' ? 'Order Ref:' : 'Booking Ref:',
        48,
        y
      );
    doc.font('Helvetica').text(invoice.referenceNumber, 130, y);

    doc.font('Helvetica-Bold').text('Payment Status:', 340, y);
    doc
      .font('Helvetica-Bold')
      .fillColor(invoice.paymentStatus === 'paid' ? '#047857' : '#B45309')
      .text(formatPaymentStatus(invoice.paymentStatus), 420, y);

    y += 16;
    doc.fillColor('#111827').font('Helvetica-Bold').text('Payment Method:', 48, y);
    doc.font('Helvetica').text(invoice.paymentMethod, 130, y);

    doc
      .font('Helvetica-Bold')
      .text(
        invoice.targetType === 'order' ? 'Order Status:' : 'Booking Status:',
        340,
        y
      );
    doc
      .font('Helvetica')
      .text(
        formatFulfillmentStatus(invoice.fulfillmentStatus, invoice.targetType),
        420,
        y
      );

    y += 28;
    doc.moveTo(48, y).lineTo(547, y).strokeColor(border).lineWidth(1).stroke();
    y += 16;

    // Customer & Gardener columns
    doc.fillColor(forest).fontSize(10).font('Helvetica-Bold').text('BILL TO', 48, y);
    if (invoice.gardenerSnapshot) {
      doc.text('SERVICE GARDENER', 320, y);
    }

    y += 16;
    doc.fillColor('#111827').fontSize(9.5).font('Helvetica-Bold');
    doc.text(invoice.customerSnapshot.name, 48, y);
    if (invoice.gardenerSnapshot) {
      doc.text(
        invoice.gardenerSnapshot.shopName || invoice.gardenerSnapshot.name,
        320,
        y
      );
    }

    y += 14;
    doc.fillColor(muted).fontSize(9).font('Helvetica');
    const custLines = [
      invoice.customerSnapshot.email,
      invoice.customerSnapshot.phone,
      invoice.customerSnapshot.address,
    ].filter(Boolean);
    custLines.forEach((line, idx) => {
      doc.text(line, 48, y + idx * 13, { width: 240 });
    });

    if (invoice.gardenerSnapshot) {
      const gardLines = [
        invoice.gardenerSnapshot.name,
        invoice.gardenerSnapshot.email,
        invoice.gardenerSnapshot.phone,
        invoice.gardenerSnapshot.specialty,
      ].filter(Boolean);
      gardLines.forEach((line, idx) => {
        doc.text(line, 320, y + idx * 13, { width: 220 });
      });
    }

    const blockHeight = Math.max(custLines.length, 4) * 13 + 22;
    y += blockHeight;

    // Items table header
    doc.rect(48, y, 499, 24).fill('#F1F5F0');
    doc.fillColor(forest).fontSize(9).font('Helvetica-Bold');
    doc.text('ITEM / SERVICE', 58, y + 7, { width: 230 });
    doc.text('QTY', 300, y + 7, { width: 45, align: 'right' });
    doc.text('UNIT PRICE', 355, y + 7, { width: 85, align: 'right' });
    doc.text('LINE TOTAL', 450, y + 7, { width: 87, align: 'right' });
    y += 30;

    // Items rows
    invoice.items.forEach((item) => {
      doc.fillColor('#111827').fontSize(9.5).font('Helvetica-Bold');
      doc.text(item.name, 58, y, { width: 230 });
      doc.font('Helvetica').fillColor('#111827');
      doc.text(String(item.quantity), 300, y, { width: 45, align: 'right' });
      doc.text(`BDT ${item.unitPrice.toLocaleString()}`, 355, y, {
        width: 85,
        align: 'right',
      });
      doc.text(`BDT ${item.lineTotal.toLocaleString()}`, 450, y, {
        width: 87,
        align: 'right',
      });

      y += 14;
      if (item.description) {
        doc.fillColor(muted).fontSize(8).font('Helvetica');
        doc.text(item.description, 58, y, { width: 250 });
        y += 15;
      } else {
        y += 6;
      }
      doc
        .moveTo(48, y)
        .lineTo(547, y)
        .strokeColor('#E5E7EB')
        .lineWidth(0.5)
        .stroke();
      y += 8;
    });

    // Totals box
    y += 10;
    const labelX = 340;
    const valX = 445;

    doc.fillColor(muted).fontSize(9.5).font('Helvetica');
    doc.text('Subtotal:', labelX, y, { width: 95, align: 'right' });
    doc.fillColor('#111827').text(`BDT ${invoice.subtotal.toLocaleString()}`, valX, y, {
      width: 92,
      align: 'right',
    });

    y += 18;
    doc.fillColor(muted).text('Delivery Fee:', labelX, y, {
      width: 95,
      align: 'right',
    });
    doc
      .fillColor('#111827')
      .text(
        invoice.deliveryFee === 0
          ? 'Free'
          : `BDT ${invoice.deliveryFee.toLocaleString()}`,
        valX,
        y,
        { width: 92, align: 'right' }
      );

    y += 22;
    doc.rect(labelX - 10, y - 4, 217, 26).fill('#F0F6F2');
    doc.fillColor(forest).fontSize(11).font('Helvetica-Bold');
    doc.text('TOTAL:', labelX, y + 3, { width: 95, align: 'right' });
    doc.text(`BDT ${invoice.totalAmount.toLocaleString()}`, valX, y + 3, {
      width: 92,
      align: 'right',
    });

    // Footer
    y += 58;
    doc.moveTo(48, y).lineTo(547, y).strokeColor(border).lineWidth(0.5).stroke();
    y += 12;
    doc
      .fillColor(muted)
      .fontSize(8)
      .font('Helvetica')
      .text(
        'This invoice was generated automatically from verified Florva database records. ' +
          'Thank you for supporting sustainable botanical living.',
        48,
        y,
        { align: 'center', width: 499 }
      );

    if (invoice.paidAt) {
      doc.text(
        `Paid on: ${new Date(invoice.paidAt).toLocaleString()}`,
        48,
        y + 14,
        { align: 'center', width: 499 }
      );
    }

    doc.end();
  });
};
