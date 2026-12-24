import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Droplets,
  Sun,
  Sprout,
  Calendar,
  MapPin,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getCustomerSidebarLinks } from '../../utils/roleNavigation';
import { plantService } from '../../services/plantService';

export default function PlantDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { token, showToast } = useAuth();
  const { cartCount } = useCart();

  const [plant, setPlant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wateringBusy, setWateringBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchPlant = useCallback(async () => {
    if (!token || !id) return;
    setLoading(true);
    setError('');
    try {
      const { ok, data } = await plantService.getPlantById(id, token);
      if (!ok) throw new Error(data?.error || 'Could not load plant details');
      setPlant(data.plant);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, id]);

  useEffect(() => {
    fetchPlant();
  }, [fetchPlant]);

  const handleMarkWatered = async () => {
    if (!plant) return;
    setWateringBusy(true);
    try {
      const { ok, data } = await plantService.markWatered(plant._id, undefined, token);
      if (!ok) throw new Error(data?.error || 'Failed to record watering');

      setPlant(data.plant);
      showToast(`Watering logged for ${plant.name}!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setWateringBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!plant) return;
    setDeleting(true);
    try {
      const { ok, data } = await plantService.deletePlant(plant._id, token);
      if (!ok) throw new Error(data?.error || 'Failed to delete plant');
      showToast('Plant deleted from your collection.', 'info');
      navigate('/my-plants');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const sidebarLinks = getCustomerSidebarLinks({
    pathname: location.pathname,
    search: location.search,
    cartCount
  });

  return (
    <DashboardLayout
      title={plant?.name || 'Plant Details'}
      subtitle={plant?.species ? `Species: ${plant.species}` : 'Personal plant profile and care schedule.'}
      role="customer"
      sidebarLinks={sidebarLinks}
      headerActions={
        <Link to="/my-plants">
          <Button variant="outline" size="sm" icon={ArrowLeft}>
            Back to My Plants
          </Button>
        </Link>
      }
    >
      {loading ? (
        <Card padding="p-8" className="h-64 animate-pulse bg-offwhite-100 dark:bg-night-800" />
      ) : error || !plant ? (
        <Card padding="p-8" className="text-center space-y-3">
          <AlertTriangle className="w-9 h-9 text-rose-600 mx-auto" />
          <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">
            Plant Record Unavailable
          </h2>
          <p className="text-xs text-charcoal-600 dark:text-charcoal-400">{error}</p>
          <Link to="/my-plants" className="inline-block">
            <Button variant="primary" size="sm" icon={ArrowLeft}>
              Return to My Plants
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Card padding="p-6" className="lg:col-span-7 space-y-5">
            <div className="h-72 rounded-xl overflow-hidden border border-charcoal-200 dark:border-night-700 bg-offwhite-100 dark:bg-night-900">
              <ProductImage
                src={plant.image}
                alt={plant.name}
                className="w-full h-full object-cover"
                wrapperClassName="w-full h-full"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="forest" size="sm" icon={MapPin} className="capitalize">
                {plant.locationType}
                {plant.locationDetail ? ` • ${plant.locationDetail}` : ''}
              </Badge>
              {plant.acquiredDate && (
                <Badge variant="default" size="sm" icon={Calendar}>
                  Acquired {new Date(plant.acquiredDate).toLocaleDateString()}
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-lg bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-1">
                <span className="font-semibold text-charcoal-600 dark:text-charcoal-400 flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-amber-500" /> Sunlight
                </span>
                <p className="font-bold text-charcoal-900 dark:text-gray-100">
                  {plant.sunlight || 'Not specified'}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-1">
                <span className="font-semibold text-charcoal-600 dark:text-charcoal-400 flex items-center gap-1.5">
                  <Sprout className="w-3.5 h-3.5 text-forest-700 dark:text-sage-400" /> Soil Mix
                </span>
                <p className="font-bold text-charcoal-900 dark:text-gray-100">
                  {plant.soil || 'Not specified'}
                </p>
              </div>
            </div>

            {plant.notes && (
              <div className="space-y-1">
                <h2 className="text-xs font-bold uppercase tracking-wider text-charcoal-600 dark:text-charcoal-400">
                  Care Notes
                </h2>
                <p className="text-xs text-charcoal-700 dark:text-charcoal-300 leading-relaxed whitespace-pre-line">
                  {plant.notes}
                </p>
              </div>
            )}

            <div className="pt-2 border-t border-charcoal-200 dark:border-night-700 flex justify-end">
              <Button variant="danger" size="sm" icon={Trash2} onClick={() => setDeleteOpen(true)}>
                Delete Plant
              </Button>
            </div>
          </Card>

          <Card padding="p-6" className="lg:col-span-5 space-y-4">
            <div className="border-b border-charcoal-200 dark:border-night-700 pb-3">
              <h2 className="text-base font-bold text-forest-900 dark:text-gray-100 flex items-center gap-2">
                <Droplets className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Plant Care & Watering Schedule</span>
              </h2>
              <p className="text-xs text-charcoal-600 dark:text-charcoal-400 mt-0.5">
                Estimated schedule computed from your watering frequency and last watering date.
              </p>
            </div>

            <div className="divide-y divide-charcoal-200 dark:divide-night-700 rounded-xl border border-charcoal-200 dark:border-night-700 bg-offwhite-100/60 dark:bg-night-900/50 text-xs">
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-charcoal-600 dark:text-charcoal-400">Watering Frequency</span>
                <span className="font-bold text-forest-900 dark:text-gray-100">
                  Every {plant.wateringFrequencyDays} day(s)
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-charcoal-600 dark:text-charcoal-400">Last Watered</span>
                <span className="font-bold text-charcoal-900 dark:text-gray-100">
                  {plant.lastWateredAt
                    ? new Date(plant.lastWateredAt).toLocaleDateString()
                    : 'Not yet recorded'}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-charcoal-600 dark:text-charcoal-400">Next Estimated Watering</span>
                <span className="font-bold text-forest-800 dark:text-sage-300">
                  {plant.nextWateringDate
                    ? new Date(plant.nextWateringDate).toLocaleDateString()
                    : 'Record first watering'}
                </span>
              </div>
            </div>

            <Button
              variant="primary"
              size="md"
              icon={Droplets}
              isLoading={wateringBusy}
              disabled={wateringBusy}
              onClick={handleMarkWatered}
              className="w-full"
            >
              Mark as Watered Today
            </Button>
          </Card>
        </div>
      )}

      {deleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <Card padding="p-6" className="w-full max-w-sm space-y-4">
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">Delete {plant?.name}?</h3>
            <p className="text-xs text-charcoal-700 dark:text-charcoal-300">
              This will permanently remove the plant record and its stored photograph.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDeleteOpen(false)}>Cancel</Button>
              <Button variant="danger" size="sm" isLoading={deleting} onClick={handleDelete}>Delete</Button>
            </div>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
