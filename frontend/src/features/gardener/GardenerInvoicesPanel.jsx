import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Eye, Download, RefreshCw, AlertTriangle } from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import { invoiceService } from '../../services/invoiceService';
import { getBookingStatusMeta, getPaymentStatusMeta } from '../../utils/statusBadges';

export default function GardenerInvoicesPanel() {
  const { token, showToast } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);

  const fetchInvoices = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const { ok, data } = await invoiceService.getGardenerInvoices(token);
      if (!ok) throw new Error(data?.error || 'Failed to load service invoices');
      setInvoices(data.invoices || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const handleDownloadPdf = async (inv) => {
    setDownloadingId(inv._id);
    try {
      const blob = await invoiceService.downloadPdfBlob(inv._id, token);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${inv.invoiceCode}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <Card padding="p-0" className="overflow-hidden">
      <div className="px-5 py-4 border-b border-charcoal-200 dark:border-night-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-forest-900 dark:text-gray-100 flex items-center gap-2">
            <FileText className="w-4 h-4 text-forest-700 dark:text-sage-400" />
            <span>Service Booking Invoices ({invoices.length})</span>
          </h2>
          <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
            Invoices linked to gardening service bookings assigned to you.
          </p>
        </div>
        <Button variant="outline" size="sm" icon={RefreshCw} onClick={fetchInvoices} isLoading={loading}>
          Refresh
        </Button>
      </div>

      {error && (
        <div className="m-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && invoices.length === 0 ? (
        <div className="p-8 text-center text-xs text-charcoal-600 dark:text-charcoal-400">
          Loading service invoices...
        </div>
      ) : invoices.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <FileText className="w-8 h-8 text-charcoal-400 dark:text-night-500 mx-auto" />
          <p className="text-xs font-semibold text-charcoal-700 dark:text-gray-200">
            No Service Invoices Yet
          </p>
          <p className="text-[11px] text-charcoal-600 dark:text-charcoal-400">
            Invoices appear here automatically when customers book your gardening services.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-offwhite-100 dark:bg-night-900 text-charcoal-700 dark:text-charcoal-300 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-3 font-semibold">Invoice Code</th>
                <th className="px-3 py-3 font-semibold">Booking / Service</th>
                <th className="px-3 py-3 font-semibold">Customer</th>
                <th className="px-3 py-3 font-semibold">Amount</th>
                <th className="px-3 py-3 font-semibold">Payment</th>
                <th className="px-3 py-3 font-semibold">Booking Status</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal-200 dark:divide-night-700">
              {invoices.map((inv) => {
                const payMeta = getPaymentStatusMeta(inv.paymentStatus);
                const bookingMeta = getBookingStatusMeta(inv.fulfillmentStatus);
                return (
                  <tr key={inv._id} className="hover:bg-offwhite-100/60 dark:hover:bg-night-900/40">
                    <td className="px-4 py-3 font-mono font-bold text-forest-900 dark:text-sage-300 whitespace-nowrap">
                      {inv.invoiceCode}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-charcoal-900 dark:text-gray-100">
                        {inv.items?.[0]?.name || 'Gardening Service'}
                      </div>
                      <div className="font-mono text-[11px] text-charcoal-600 dark:text-charcoal-400">
                        {inv.referenceNumber}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-charcoal-700 dark:text-charcoal-300">
                      {inv.customerSnapshot?.name || 'Customer'}
                    </td>
                    <td className="px-3 py-3 font-bold text-forest-900 dark:text-gray-100 whitespace-nowrap">
                      ৳{Number(inv.totalAmount).toLocaleString()}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={payMeta.variant} size="sm">{payMeta.label}</Badge>
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={bookingMeta.variant} size="sm">{bookingMeta.label}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Link to={`/invoices/${inv._id}`}>
                          <Button variant="outline" size="sm" icon={Eye}>View</Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Download}
                          isLoading={downloadingId === inv._id}
                          onClick={() => handleDownloadPdf(inv)}
                        >
                          PDF
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
