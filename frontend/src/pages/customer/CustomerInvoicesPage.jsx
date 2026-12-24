import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FileText, Download, Eye, RefreshCw, AlertTriangle } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getCustomerSidebarLinks } from '../../utils/roleNavigation';
import { invoiceService } from '../../services/invoiceService';
import {
  getBookingStatusMeta,
  getOrderStatusMeta,
  getPaymentStatusMeta,
} from '../../utils/statusBadges';

const TYPE_FILTERS = [
  { key: 'all', label: 'All Invoices' },
  { key: 'order', label: 'Product Orders' },
  { key: 'booking', label: 'Gardening Services' },
];

export default function CustomerInvoicesPage() {
  const { token, showToast } = useAuth();
  const { cartCount } = useCart();
  const location = useLocation();

  const [invoices, setInvoices] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);

  const fetchInvoices = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const params = filter === 'all' ? {} : { type: filter };
      const { ok, data } = await invoiceService.getMyInvoices(params, token);
      if (!ok) throw new Error(data?.error || 'Failed to load invoices');
      setInvoices(data.invoices || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, filter]);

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

  const sidebarLinks = getCustomerSidebarLinks({
    pathname: location.pathname,
    search: location.search,
    cartCount,
  });

  return (
    <DashboardLayout
      title="My Invoices"
      subtitle="View, print, or download PDF invoices for all your product orders and gardening service bookings."
      role="customer"
      sidebarLinks={sidebarLinks}
      headerActions={
        <Button variant="outline" size="sm" icon={RefreshCw} onClick={fetchInvoices} isLoading={loading}>
          Refresh
        </Button>
      }
    >
      <div className="flex flex-wrap gap-2">
        {TYPE_FILTERS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              filter === t.key
                ? 'bg-forest text-white dark:bg-sage dark:text-night-950'
                : 'bg-white dark:bg-night-800 text-charcoal-700 dark:text-charcoal-200 border border-charcoal-200 dark:border-night-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Card padding="p-0" className="overflow-hidden">
        {loading && invoices.length === 0 ? (
          <div className="p-8 text-center text-xs text-charcoal-600 dark:text-charcoal-400">
            Loading invoices...
          </div>
        ) : invoices.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FileText className="w-9 h-9 text-charcoal-400 dark:text-night-500 mx-auto" />
            <p className="text-sm font-semibold text-forest-900 dark:text-gray-100">
              No Invoices Found
            </p>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              Invoices are generated automatically whenever you place an order or submit a service booking.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-offwhite-100 dark:bg-night-900 text-charcoal-700 dark:text-charcoal-300 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-semibold">Invoice Code</th>
                  <th className="px-3 py-3 font-semibold">Type / Ref</th>
                  <th className="px-3 py-3 font-semibold">Issued</th>
                  <th className="px-3 py-3 font-semibold">Amount</th>
                  <th className="px-3 py-3 font-semibold">Payment</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-200 dark:divide-night-700">
                {invoices.map((inv) => {
                  const payMeta = getPaymentStatusMeta(inv.paymentStatus);
                  const statusMeta =
                    inv.targetType === 'booking'
                      ? getBookingStatusMeta(inv.fulfillmentStatus)
                      : getOrderStatusMeta(inv.fulfillmentStatus);
                  return (
                    <tr key={inv._id} className="hover:bg-offwhite-100/60 dark:hover:bg-night-900/40">
                      <td className="px-4 py-3 font-mono font-bold text-forest-900 dark:text-sage-300 whitespace-nowrap">
                        {inv.invoiceCode}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-charcoal-900 dark:text-gray-100 capitalize">
                          {inv.targetType === 'booking' ? 'Gardening Service' : 'Product Order'}
                        </div>
                        <div className="font-mono text-[11px] text-charcoal-600 dark:text-charcoal-400">
                          {inv.referenceNumber}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-charcoal-600 dark:text-charcoal-400">
                        {new Date(inv.issuedAt).toLocaleDateString()}
                      </td>
                      <td className="px-3 py-3 font-bold text-forest-900 dark:text-gray-100 whitespace-nowrap">
                        ৳{Number(inv.totalAmount).toLocaleString()}
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={payMeta.variant} size="sm">{payMeta.label}</Badge>
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={statusMeta.variant} size="sm">{statusMeta.label}</Badge>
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
    </DashboardLayout>
  );
}
