import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  RefreshCw,
  CheckCircle2,
  XCircle,
  ClipboardCheck,
  PlayCircle,
  MessageSquarePlus,
  Eye,
  MapPin,
  Phone,
  Clock,
  AlertTriangle,
  FileText,
  X,
} from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import { bookingService } from '../../services/bookingService';
import { getBookingStatusMeta, getPaymentStatusMeta } from '../../utils/statusBadges';

const STATUS_TABS = [
  { key: 'all', label: 'All Bookings' },
  { key: 'pending', label: 'Pending Confirmation' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function BookingManagementTable({ role = 'gardener' }) {
  const { token, showToast } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);

  const [detailBooking, setDetailBooking] = useState(null);
  const [actionModal, setActionModal] = useState(null);
  const [statusNote, setStatusNote] = useState('');

  const [noteModal, setNoteModal] = useState(null);
  const [noteText, setNoteText] = useState('');

  const fetchBookings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const { ok, data } =
        role === 'admin'
          ? await bookingService.getAllBookings({}, token)
          : await bookingService.getGardenerBookings({}, token);
      if (!ok) throw new Error(data?.error || 'Failed to load service bookings');
      setBookings(data.bookings || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, role]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const counts = useMemo(() => {
    const map = {
      all: bookings.length,
      pending: 0,
      confirmed: 0,
      in_progress: 0,
      completed: 0,
      rejected: 0,
      cancelled: 0,
    };
    bookings.forEach((b) => {
      if (Object.prototype.hasOwnProperty.call(map, b.status)) {
        map[b.status] += 1;
      }
    });
    return map;
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const executeStatusChange = async () => {
    if (!actionModal) return;
    setBusyId(actionModal.booking._id);
    try {
      const { ok, data } = await bookingService.updateBookingStatus(
        actionModal.booking._id,
        {
          status: actionModal.targetStatus,
          statusNote: statusNote.trim(),
        },
        token
      );
      if (!ok) throw new Error(data?.error || 'Failed to update booking');

      showToast(data.message || 'Booking updated.', 'success');
      setActionModal(null);
      setStatusNote('');
      await fetchBookings();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const executeAddNote = async () => {
    if (!noteModal || !noteText.trim()) return;
    setBusyId(noteModal._id);
    try {
      const { ok, data } = await bookingService.addStatusNote(
        noteModal._id,
        noteText.trim(),
        token
      );
      if (!ok) throw new Error(data?.error || 'Failed to post update note');
      showToast('Update note saved and visible to customer.', 'success');
      setNoteModal(null);
      setNoteText('');
      await fetchBookings();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-charcoal-200 dark:border-night-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">
              {role === 'admin'
                ? `Platform Service Bookings (${bookings.length})`
                : `Assigned Service Bookings (${bookings.length})`}
            </h2>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              {role === 'admin'
                ? 'Monitor service booking requests across customers and gardeners.'
                : 'Workflow: Pending Confirmation → Confirmed → In Progress → Completed. Payment status stays separate.'}
            </p>
          </div>
          <Button variant="outline" size="sm" icon={RefreshCw} onClick={fetchBookings} isLoading={loading}>
            Refresh
          </Button>
        </div>

        <div className="px-5 py-3 bg-offwhite-100/70 dark:bg-night-900/50 border-b border-charcoal-200 dark:border-night-700 flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                  active
                    ? 'bg-forest text-white dark:bg-sage dark:text-night-950'
                    : 'bg-white dark:bg-night-800 text-charcoal-700 dark:text-charcoal-200 border border-charcoal-200 dark:border-night-700'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[10px] font-bold opacity-80">{counts[tab.key] ?? 0}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="m-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading && bookings.length === 0 ? (
          <div className="p-8 text-center text-xs text-charcoal-600 dark:text-charcoal-400">
            Loading service bookings...
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Calendar className="w-8 h-8 text-charcoal-400 dark:text-night-500 mx-auto" />
            <p className="text-xs font-semibold text-charcoal-700 dark:text-gray-200">No Service Bookings Found</p>
            <p className="text-[11px] text-charcoal-600 dark:text-charcoal-400">
              Customer booking requests will appear here once submitted.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-offwhite-100 dark:bg-night-900 text-charcoal-700 dark:text-charcoal-300 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-semibold">Booking #</th>
                  <th className="px-3 py-3 font-semibold">Service</th>
                  <th className="px-3 py-3 font-semibold">Customer</th>
                  {role === 'admin' && <th className="px-3 py-3 font-semibold">Gardener</th>}
                  <th className="px-3 py-3 font-semibold">Schedule</th>
                  <th className="px-3 py-3 font-semibold">Booking / Payment</th>
                  <th className="px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-200 dark:divide-night-700">
                {filteredBookings.map((b) => {
                  const isBusy = busyId === b._id;
                  const bMeta = getBookingStatusMeta(b.status);
                  const pMeta = getPaymentStatusMeta(b.paymentStatus);

                  return (
                    <tr key={b._id} className="align-top hover:bg-offwhite-100/60 dark:hover:bg-night-900/40">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-forest-900 dark:text-gray-100">{b.bookingNumber}</div>
                        <div className="text-[11px] font-bold text-forest-800 dark:text-sage-300 mt-0.5">
                          ৳{Number(b.servicePrice).toLocaleString()}
                        </div>
                        {b.invoiceCode && (
                          <Link
                            to={b.invoiceId ? `/invoices/${b.invoiceId}` : `/invoices/booking/${b._id}`}
                            className="inline-flex items-center gap-1 text-[10px] font-mono text-forest-700 dark:text-sage-300 hover:underline mt-0.5"
                          >
                            <FileText className="w-3 h-3 shrink-0" />
                            <span>{b.invoiceCode}</span>
                          </Link>
                        )}
                      </td>

                      <td className="px-3 py-3">
                        <div className="font-semibold text-charcoal-900 dark:text-gray-100">{b.serviceName}</div>
                        <div className="text-[11px] text-charcoal-600 dark:text-charcoal-400">
                          {b.serviceDuration || b.service?.estimatedDuration}
                        </div>
                      </td>

                      <td className="px-3 py-3 max-w-[190px]">
                        <div className="font-semibold text-charcoal-900 dark:text-gray-100 truncate">
                          {b.customer?.name || 'Customer'}
                        </div>
                        {b.customer?.phone && (
                          <div className="text-[11px] text-charcoal-600 dark:text-charcoal-400 flex items-center gap-1">
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{b.customer.phone}</span>
                          </div>
                        )}
                        <div className="text-[11px] text-charcoal-600 dark:text-charcoal-400 flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{b.serviceAddress}</span>
                        </div>
                      </td>

                      {role === 'admin' && (
                        <td className="px-3 py-3">
                          <div className="font-semibold text-charcoal-900 dark:text-gray-100">
                            {b.gardener?.name || 'Gardener'}
                          </div>
                        </td>
                      )}

                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-medium text-charcoal-900 dark:text-gray-100">
                          {new Date(b.preferredDate).toLocaleDateString()}
                        </div>
                        <div className="text-[11px] text-charcoal-600 dark:text-charcoal-400 flex items-center gap-1">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{b.preferredTime}</span>
                        </div>
                      </td>

                      <td className="px-3 py-3 space-y-1">
                        <Badge variant={bMeta.variant} size="sm">
                          {bMeta.label}
                        </Badge>
                        <div>
                          <Badge variant={pMeta.variant} size="sm">
                            Pay: {pMeta.label}
                          </Badge>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button variant="ghost" size="sm" icon={Eye} onClick={() => setDetailBooking(b)}>
                            Details
                          </Button>

                          <Link to={b.invoiceId ? `/invoices/${b.invoiceId}` : `/invoices/booking/${b._id}`}>
                            <Button variant="outline" size="sm" icon={FileText}>
                              Invoice
                            </Button>
                          </Link>

                          {role === 'gardener' && b.status === 'pending' && (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                icon={ClipboardCheck}
                                disabled={isBusy}
                                onClick={() => {
                                  setStatusNote('');
                                  setActionModal({
                                    booking: b,
                                    targetStatus: 'confirmed',
                                    title: 'Confirm Service Booking?',
                                    description: `Accept appointment for ${b.serviceName} on ${new Date(
                                      b.preferredDate
                                    ).toLocaleDateString()} at ${b.preferredTime}. Note: Confirming does NOT mark payment as Paid.`,
                                  });
                                }}
                              >
                                Confirm
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                icon={XCircle}
                                disabled={isBusy}
                                onClick={() => {
                                  setStatusNote('');
                                  setActionModal({
                                    booking: b,
                                    targetStatus: 'rejected',
                                    title: 'Reject Service Booking?',
                                    description: 'Provide a reason if you cannot fulfill this appointment.',
                                  });
                                }}
                              >
                                Reject
                              </Button>
                            </>
                          )}

                          {role === 'gardener' && b.status === 'confirmed' && (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                icon={PlayCircle}
                                disabled={isBusy}
                                onClick={() => {
                                  setStatusNote('');
                                  setActionModal({
                                    booking: b,
                                    targetStatus: 'in_progress',
                                    title: 'Mark Service In Progress?',
                                    description: 'Let the customer know you have started working on this service.',
                                  });
                                }}
                              >
                                Start Progress
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                icon={CheckCircle2}
                                disabled={isBusy}
                                onClick={() => {
                                  setStatusNote('');
                                  setActionModal({
                                    booking: b,
                                    targetStatus: 'completed',
                                    title: 'Mark Service Completed?',
                                    description: 'Confirm that this gardening service appointment has been completed.',
                                  });
                                }}
                              >
                                Complete
                              </Button>
                            </>
                          )}

                          {role === 'gardener' && b.status === 'in_progress' && (
                            <Button
                              variant="primary"
                              size="sm"
                              icon={CheckCircle2}
                              disabled={isBusy}
                              onClick={() => {
                                setStatusNote('');
                                setActionModal({
                                  booking: b,
                                  targetStatus: 'completed',
                                  title: 'Mark Service Completed?',
                                  description: 'Confirm that this gardening service appointment has been completed.',
                                });
                              }}
                            >
                              Complete
                            </Button>
                          )}

                          {role === 'gardener' && !['rejected', 'cancelled'].includes(b.status) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={MessageSquarePlus}
                              disabled={isBusy}
                              onClick={() => {
                                setNoteText('');
                                setNoteModal(b);
                              }}
                            >
                              Add Note
                            </Button>
                          )}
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

      {detailBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <Card padding="p-6" className="w-full max-w-lg max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-xs text-charcoal-600 dark:text-charcoal-400">{detailBooking.bookingNumber}</p>
                <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">{detailBooking.serviceName}</h3>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  <Badge variant={getBookingStatusMeta(detailBooking.status).variant} size="sm">
                    Booking: {getBookingStatusMeta(detailBooking.status).label}
                  </Badge>
                  <Badge variant={getPaymentStatusMeta(detailBooking.paymentStatus).variant} size="sm">
                    Payment: {getPaymentStatusMeta(detailBooking.paymentStatus).label}
                  </Badge>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailBooking(null)}
                className="p-1 rounded-lg text-charcoal-500 hover:bg-offwhite-200 dark:hover:bg-night-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-charcoal-700 dark:text-charcoal-300">
              <p><span className="font-semibold">Customer:</span> {detailBooking.customer?.name} ({detailBooking.customer?.email})</p>
              <p>
                <span className="font-semibold">Appointment:</span>{' '}
                {new Date(detailBooking.preferredDate).toLocaleDateString()} at {detailBooking.preferredTime}
              </p>
              <p><span className="font-semibold">Location:</span> {detailBooking.serviceAddress}</p>
              {detailBooking.notes && <p><span className="font-semibold">Customer Notes:</span> {detailBooking.notes}</p>}
              {detailBooking.statusNote && <p><span className="font-semibold">Latest Status Note:</span> {detailBooking.statusNote}</p>}
            </div>

            {Array.isArray(detailBooking.statusHistory) && detailBooking.statusHistory.length > 0 && (
              <div className="pt-3 border-t border-charcoal-200 dark:border-night-700 space-y-2">
                <p className="text-xs font-bold text-forest-900 dark:text-sage-300">Status History</p>
                <ul className="space-y-2 text-xs">
                  {[...detailBooking.statusHistory].reverse().map((h, i) => (
                    <li key={i} className="p-2.5 rounded-lg bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={getBookingStatusMeta(h.status).variant} size="sm">
                          {getBookingStatusMeta(h.status).label}
                        </Badge>
                        <span className="text-[10px] text-charcoal-500">
                          {new Date(h.updatedAt).toLocaleString()}
                        </span>
                      </div>
                      {h.note && <p className="mt-1 text-charcoal-700 dark:text-charcoal-300">{h.note}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>
      )}

      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <Card padding="p-6" className="w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">{actionModal.title}</h3>
            <p className="text-xs text-charcoal-700 dark:text-charcoal-300">{actionModal.description}</p>
            <div>
              <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
                Status Note (visible to customer)
              </label>
              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="e.g. Confirmed for 10:00 AM visit / Soil treatment started"
                className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setActionModal(null)}>Cancel</Button>
              <Button
                variant={actionModal.targetStatus === 'rejected' ? 'danger' : 'primary'}
                size="sm"
                isLoading={busyId === actionModal.booking._id}
                onClick={executeStatusChange}
              >
                Confirm
              </Button>
            </div>
          </Card>
        </div>
      )}

      {noteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <Card padding="p-6" className="w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
              Add Customer Update Note
            </h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              Booking: <span className="font-mono font-semibold">{noteModal.bookingNumber}</span> — {noteModal.serviceName}
            </p>
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Share arrival time, materials prepared, or progress updates..."
              className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setNoteModal(null)}>Cancel</Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={busyId === noteModal._id}
                disabled={noteText.trim().length < 2}
                onClick={executeAddNote}
              >
                Save Note
              </Button>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
