import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  AlertTriangle,
  Clock,
  Tag,
  UserCheck,
  Calendar,
  MapPin,
  CheckCircle2
} from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import { useAuth } from '../../context/AuthContext';
import { gardeningServiceApi } from '../../services/gardeningServiceApi';
import { bookingService } from '../../services/bookingService';

export default function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, token, isAuthenticated, showToast } = useAuth();

  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null);

  const todayStr = new Date().toISOString().split('T')[0];
  const defaultAddress =
    typeof user?.address === 'object'
      ? [user.address.street, user.address.city].filter(Boolean).join(', ')
      : user?.address || '';

  const [preferredDate, setPreferredDate] = useState(todayStr);
  const [preferredTime, setPreferredTime] = useState('10:00 AM');
  const [serviceAddress, setServiceAddress] = useState(defaultAddress);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (defaultAddress && !serviceAddress) {
      setServiceAddress(defaultAddress);
    }
  }, [defaultAddress, serviceAddress]);

  const fetchService = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErrorState(null);
    try {
      const { ok, data } = await gardeningServiceApi.getCatalogById(id);
      if (!ok) {
        setErrorState({
          message: data?.error || 'Gardening service not found.',
          unavailable: Boolean(data?.unavailable)
        });
        return;
      }
      setService(data.service);
    } catch (err) {
      setErrorState({ message: err.message || 'Unable to load service.', unavailable: false });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchService();
  }, [fetchService]);

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (!service) return;

    if (!preferredDate || !preferredTime.trim() || !serviceAddress.trim()) {
      showToast('Please provide booking date, time, and service location.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const { ok, data } = await bookingService.createBooking(
        {
          serviceId: service._id,
          preferredDate,
          preferredTime: preferredTime.trim(),
          serviceAddress: serviceAddress.trim(),
          notes: notes.trim()
        },
        token
      );
      if (!ok) throw new Error(data?.error || 'Booking submission failed');

      showToast(`Booking ${data.booking.bookingNumber} submitted successfully!`, 'success');
      navigate(`/bookings/${data.booking._id}?created=1`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <Card padding="p-8" className="h-72 animate-pulse bg-offwhite-100 dark:bg-night-800" />
      </div>
    );
  }

  if (errorState || !service) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <Card padding="p-8" className="text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto" />
          <h1 className="text-xl font-bold text-forest-900 dark:text-gray-100">
            {errorState?.unavailable ? 'Service Currently Unavailable' : 'Service Not Found'}
          </h1>
          <p className="text-sm text-charcoal-700 dark:text-charcoal-300">
            {errorState?.message || 'This gardening service could not be loaded.'}
          </p>
          <Link to="/services" className="inline-block">
            <Button variant="primary" size="md" icon={ArrowLeft}>
              Back to Services
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div
      className={
        isAuthenticated
          ? 'space-y-6'
          : 'max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6'
      }
    >
      <nav className="flex flex-wrap items-center gap-2 text-xs text-charcoal-600 dark:text-charcoal-400">
        <Link to="/" className="hover:text-forest-700 dark:hover:text-sage-300">
          Home
        </Link>
        <span>/</span>
        <Link to="/services" className="hover:text-forest-700 dark:hover:text-sage-300">
          Gardening Services
        </Link>
        <span>/</span>
        <span className="font-semibold text-forest-900 dark:text-sage-300">{service.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Service Details */}
        <Card padding="p-6" className="lg:col-span-7 space-y-5">
          <div className="h-64 rounded-xl overflow-hidden border border-charcoal-200 dark:border-night-700 bg-offwhite-100 dark:bg-night-900">
            <ProductImage
              src={service.image}
              alt={service.name}
              className="w-full h-full object-cover"
              wrapperClassName="w-full h-full"
            />
          </div>

          <div className="space-y-2 border-b border-charcoal-200 dark:border-night-700 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="forest" size="sm" icon={Tag}>
                {service.category}
              </Badge>
              <Badge variant="success" size="sm" icon={CheckCircle2}>
                Available for Booking
              </Badge>
            </div>
            <h1 className="text-2xl font-bold text-forest-900 dark:text-gray-100">{service.name}</h1>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <span className="text-2xl font-extrabold text-forest-800 dark:text-sage-300">
                ৳{Number(service.price).toLocaleString()} BDT
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-600 dark:text-charcoal-300">
                <Clock className="w-4 h-4 text-forest-700 dark:text-sage-400" />
                Est. Duration: {service.estimatedDuration}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-charcoal-600 dark:text-charcoal-400">
              Service Scope & Details
            </h2>
            <p className="text-sm text-charcoal-700 dark:text-charcoal-300 leading-relaxed whitespace-pre-line">
              {service.description}
            </p>
          </div>

          {service.gardener && (
            <div className="p-4 rounded-xl bg-forest-50 dark:bg-night-900 border border-forest-200 dark:border-night-700 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-forest text-white flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-600 dark:text-charcoal-400">
                  Service Provided By
                </p>
                <p className="text-sm font-bold text-forest-900 dark:text-gray-100">
                  {service.gardener.shopInfo?.shopName
                    ? `${service.gardener.shopInfo.shopName} — ${service.gardener.name}`
                    : service.gardener.name}
                </p>
                {(service.gardener.shopInfo?.city || service.gardener.specialty) && (
                  <p className="text-xs text-charcoal-700 dark:text-charcoal-300">
                    {[service.gardener.shopInfo?.city, service.gardener.specialty].filter(Boolean).join(' • ')}
                  </p>
                )}
              </div>
            </div>
          )}

          <Link to="/services" className="inline-block">
            <Button variant="outline" size="sm" icon={ArrowLeft}>
              Back to All Services
            </Button>
          </Link>
        </Card>

        {/* Right: Booking Request Form */}
        <Card padding="p-6" className="lg:col-span-5 space-y-4">
          <div className="border-b border-charcoal-200 dark:border-night-700 pb-3">
            <h2 className="text-base font-bold text-forest-900 dark:text-gray-100 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-forest-700 dark:text-sage-400" />
              <span>Request Appointment</span>
            </h2>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400 mt-0.5">
              Choose your preferred date, time slot, and service address. You can pay online via Stripe immediately after submitting or later from your bookings.
            </p>
          </div>

          {!isAuthenticated ? (
            <div className="space-y-3 py-2">
              <p className="text-xs text-charcoal-700 dark:text-charcoal-300">
                Please sign in with your Customer account to submit a service booking request.
              </p>
              <Link to="/login" className="block">
                <Button variant="primary" size="md" className="w-full">
                  Sign In to Book Service
                </Button>
              </Link>
            </div>
          ) : user?.role !== 'customer' ? (
            <div className="p-3.5 rounded-lg bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 text-xs text-charcoal-700 dark:text-charcoal-300">
              Only Customer accounts can submit gardening service bookings.
            </div>
          ) : (
            <form onSubmit={handleBookingSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="booking-date"
                  className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1"
                >
                  Preferred Date *
                </label>
                <input
                  id="booking-date"
                  type="date"
                  required
                  min={todayStr}
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                />
              </div>

              <div>
                <label
                  htmlFor="booking-time"
                  className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1"
                >
                  Preferred Time *
                </label>
                <select
                  id="booking-time"
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                >
                  <option value="09:00 AM">09:00 AM</option>
                  <option value="10:00 AM">10:00 AM</option>
                  <option value="11:30 AM">11:30 AM</option>
                  <option value="02:00 PM">02:00 PM</option>
                  <option value="04:00 PM">04:00 PM</option>
                  <option value="05:30 PM">05:30 PM</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="booking-address"
                  className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1"
                >
                  Service Location / Address *
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-charcoal-500 absolute left-3 top-2.5" />
                  <input
                    id="booking-address"
                    type="text"
                    required
                    maxLength={300}
                    value={serviceAddress}
                    onChange={(e) => setServiceAddress(e.target.value)}
                    placeholder="House, Road, Area, City"
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="booking-notes"
                  className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1"
                >
                  Notes for Gardener (Optional)
                </label>
                <textarea
                  id="booking-notes"
                  rows={3}
                  maxLength={600}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share plant count, access notes, or specific issues..."
                  className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                />
              </div>

              <Button type="submit" variant="primary" size="md" className="w-full" isLoading={submitting}>
                Submit Booking Request
              </Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
