import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { User, Mail, Phone, MapPin, Save, ArrowLeft, CheckCircle2, AlertCircle, Store } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import {
  getCustomerSidebarLinks,
  getGardenerSidebarLinks,
  getAdminSidebarLinks
} from '../../utils/roleNavigation';
import { authService } from '../../services/authService';

export default function ProfilePage() {
  const { user, token, refreshUser, showToast } = useAuth();
  const { cartCount } = useCart();
  const location = useLocation();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [street, setStreet] = useState(
    typeof user?.address === 'object' ? user.address.street || '' : user?.address || ''
  );
  const [city, setCity] = useState(
    typeof user?.address === 'object' ? user.address.city || '' : ''
  );
  const [specialty, setSpecialty] = useState(user?.specialty || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const dashboardPath =
    user?.role === 'admin' ? '/admin' : user?.role === 'gardener' ? '/gardener' : '/customer';

  const sidebarLinks =
    user?.role === 'admin'
      ? getAdminSidebarLinks({ pathname: location.pathname })
      : user?.role === 'gardener'
        ? getGardenerSidebarLinks({ pathname: location.pathname })
        : getCustomerSidebarLinks({ pathname: location.pathname, search: location.search, cartCount });

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSavedNotice(false);

    if (!name.trim()) {
      setError('Full name is required.');
      return;
    }

    setSaving(true);
    try {
      const { ok, data } = await authService.updateProfile(
        {
          name: name.trim(),
          phone: phone.trim(),
          address: { street: street.trim(), city: city.trim() },
          ...(user?.role === 'gardener' ? { specialty: specialty.trim() } : {})
        },
        token
      );
      if (!ok) throw new Error(data?.error || 'Failed to update profile');

      if (refreshUser) refreshUser(data.user);
      setSavedNotice(true);
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Account Profile"
      subtitle="Manage your personal contact information and default delivery address."
      role={user?.role || 'customer'}
      sidebarLinks={sidebarLinks}
      headerActions={
        <Link to={dashboardPath}>
          <Button variant="outline" size="sm" icon={ArrowLeft}>
            Back to Dashboard
          </Button>
        </Link>
      }
    >
      <div className="max-w-3xl space-y-6">
        {user?.role === 'gardener' && (
          <Card padding="p-6" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-charcoal-200 dark:border-night-700">
              <h2 className="text-base font-bold text-forest-900 dark:text-gray-100 flex items-center gap-2">
                <Store className="w-4 h-4 text-forest-700 dark:text-sage-400" />
                <span>Gardener Shop Profile</span>
              </h2>
              <Badge variant="success" size="sm" className="capitalize">
                {user?.gardenerStatus === 'none' || !user?.gardenerStatus ? 'approved' : user.gardenerStatus}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-charcoal-500 dark:text-charcoal-400">Shop Name</p>
                <p className="font-semibold text-charcoal-900 dark:text-gray-100 mt-0.5">
                  {user?.shopInfo?.shopName || 'Standard Florva Shop'}
                </p>
              </div>
              <div>
                <p className="text-charcoal-500 dark:text-charcoal-400">City / District</p>
                <p className="font-semibold text-charcoal-900 dark:text-gray-100 mt-0.5">
                  {user?.shopInfo?.city || 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-charcoal-500 dark:text-charcoal-400">Shop Address</p>
                <p className="font-semibold text-charcoal-900 dark:text-gray-100 mt-0.5">
                  {user?.shopInfo?.shopAddress || 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-charcoal-500 dark:text-charcoal-400">Shop Contact</p>
                <p className="font-semibold text-charcoal-900 dark:text-gray-100 mt-0.5">
                  {user?.shopInfo?.shopPhone || user?.phone || 'Not specified'}
                </p>
              </div>
              {user?.shopInfo?.shopDescription && (
                <div className="sm:col-span-2">
                  <p className="text-charcoal-500 dark:text-charcoal-400">Shop Description</p>
                  <p className="text-charcoal-700 dark:text-charcoal-300 mt-0.5">
                    {user.shopInfo.shopDescription}
                  </p>
                </div>
              )}
            </div>
          </Card>
        )}

        <Card padding="p-6" className="space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-charcoal-200 dark:border-night-700">
            <div className="w-12 h-12 rounded-xl bg-forest-50 dark:bg-forest-950/70 border border-forest-200 dark:border-forest-800 text-forest-800 dark:text-sage-300 flex items-center justify-center font-bold text-lg">
              {user?.name?.charAt(0) || 'U'}
            </div>
            <div>
              <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">{user?.name}</h2>
              <div className="flex items-center gap-2 mt-0.5">
                <Badge variant="forest" size="sm" className="capitalize">
                  {user?.role}
                </Badge>
                <span className="text-xs text-charcoal-600 dark:text-charcoal-300 flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" /> {user?.email}
                </span>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {savedNotice && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Your profile changes have been saved to MongoDB.</span>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <Input
              label="Full Name"
              required
              icon={User}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />

            <Input
              label="Phone Number"
              icon={Phone}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+880 1700-000000"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Street Address"
                icon={MapPin}
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="House, Road, Area"
              />
              <Input
                label="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Dhaka"
              />
            </div>

            {user?.role === 'gardener' && (
              <Input
                label="Horticulture Specialty"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
              />
            )}

            <div className="pt-2 flex justify-end">
              <Button type="submit" variant="primary" size="md" icon={Save} isLoading={saving}>
                Save Profile Changes
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </DashboardLayout>
  );
}
