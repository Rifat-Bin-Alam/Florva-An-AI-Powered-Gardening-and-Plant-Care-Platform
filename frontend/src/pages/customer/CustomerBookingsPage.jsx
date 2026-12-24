import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Calendar,
  RefreshCw,
  Wrench,
  MapPin,
  Clock,
  XCircle,
  AlertTriangle
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getCustomerSidebarLinks } from '../../utils/roleNavigation';
import { bookingService } from '../../services/bookingService';

export default function CustomerBookingsPage() {
  const { token, showToast } = useAuth();
  const { cartCount } = useCart();
  const location = useLocation();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const fetchBookings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const { ok, data } = await bookingService.getMyBookings(token);
      if (!ok) throw new Error(data?.error || 'Failed to load service bookings');
      setBookings(data.bookings || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleCancelBooking = async (bookingId) => {
    setBusyId(bookingId);
    try {
      const { ok, data } = await bookingService.cancelBooking(
        bookingId,
        'Cancelled by customer',
        token
      );
      if (!ok) throw new Error(data?.error || 'Failed to cancel booking');

      showToast('Service booking cancelled.', 'info');
      await fetchBookings();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const badgeVariant = (status) => {
    if (status === 'completed' || status === 'confirmed') return 'success';
    if (status === 'rejected' || status === 'cancelled') return 'danger';
    return 'warning';
  };

  const sidebarLinks = getCustomerSidebarLinks({
    pathname: location.pathname,
    search: location.search,
    cartCount
  });

  return (
    <DashboardLayout
      title="My Service Bookings"
      subtitle="Track gardening appointment requests and review status updates from your horticulturist."
      role="customer"
      sidebarLinks={sidebarLinks}
      headerActions={
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" icon={RefreshCw} onClick={fetchBookings} isLoading={loading}>
            Refresh
          </Button>
          <Link to="/services">
            <Button variant="primary" size="sm" icon={Wrench}>
              Browse Services
            </Button>
          </Link>
        </div>
      }
    >
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && bookings.length === 0 ? (
        <Card padding="p-8" className="text-center text-xs text-charcoal-600 dark:text-charcoal-400">
          Loading your service bookings...
        </Card>
      ) : bookings.length === 0 ? (
        <Card padding="p-10" className="text-center space-y-3">
          <Calendar className="w-10 h-10 text-forest-700 dark:text-sage-400 mx-auto" />
          <h2 className="text-lg font-bold text-forest-900 dark:text-gray-100">
            No Service Bookings Yet
          </h2>
          <p className="text-xs text-charcoal-600 dark:text-charcoal-300 max-w-md mx-auto">
            Explore our gardening services to book plant consultations, repotting, or garden maintenance.
          </p>
          <Link to="/services" className="inline-block">
            <Button variant="primary" size="sm" icon={Wrench}>
              Explore Gardening Services
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <Card key={b._id} padding="p-5" className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-200 dark:border-night-700 pb-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-forest-900 dark:text-gray-100">
                      {b.bookingNumber}
                    </span>
                    <Badge variant={badgeVariant(b.status)} size="sm" className="capitalize">
                      {b.status}
                    </Badge>
                  </div>
                  <h3 className="text-base font-bold text-charcoal-900 dark:text-gray-100">
                    {b.serviceName}
                  </h3>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[11px] text-charcoal-600 dark:text-charcoal-400 block">
                      Service Fee
                    </span>
                    <span className="text-base font-extrabold text-forest-900 dark:text-sage-300">
                      ৳{Number(b.servicePrice).toLocaleString()}
                    </span>
                  </div>

                  {b.status === 'pending' && (
                    <Button
                      variant="danger"
                      size="sm"
                      icon={XCircle}
                      isLoading={busyId === b._id}
                      disabled={busyId === b._id}
                      onClick={() => handleCancelBooking(b._id)}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-charcoal-700 dark:text-charcoal-300">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-forest-700 dark:text-sage-400 shrink-0" />
                  <span>{new Date(b.preferredDate).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-forest-700 dark:text-sage-400 shrink-0" />
                  <span>{b.preferredTime} ({b.serviceDuration})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-forest-700 dark:text-sage-400 shrink-0" />
                  <span className="truncate">{b.serviceAddress}</span>
                </div>
              </div>

              {b.gardener && (
                <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
                  Assigned Gardener: <span className="font-semibold text-charcoal-800 dark:text-gray-200">{b.gardener.name}</span>
                </p>
              )}

              {b.statusNote && (
                <div className="p-3 rounded-lg bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 text-xs text-charcoal-700 dark:text-charcoal-300">
                  <span className="font-semibold">Update Note:</span> {b.statusNote}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
