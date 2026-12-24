import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Sprout,
  Plus,
  Search,
  Droplets,
  Sun,
  Calendar,
  Pencil,
  Trash2,
  Eye,
  Upload,
  X,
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

const EMPTY_FORM = {
  name: '',
  species: '',
  acquiredDate: '',
  locationType: 'indoor',
  locationDetail: '',
  wateringFrequencyDays: '7',
  lastWateredAt: '',
  sunlight: '',
  soil: '',
  notes: ''
};

export default function MyPlantsPage() {
  const { token, showToast } = useAuth();
  const { cartCount } = useCart();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isScheduleView = searchParams.get('view') === 'schedule';

  const [plants, setPlants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlant, setEditingPlant] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const fetchPlants = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (locationFilter !== 'all') params.locationType = locationFilter;

      const { ok, data } = await plantService.getMyPlants(params, token);
      if (!ok) throw new Error(data?.error || 'Failed to load your plants');
      setPlants(data.plants || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, search, locationFilter]);

  useEffect(() => {
    fetchPlants();
  }, [fetchPlants]);

  const stats = useMemo(() => {
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    const dueCount = plants.filter(
      (p) => p.nextWateringDate && new Date(p.nextWateringDate) <= endOfToday
    ).length;
    const indoorCount = plants.filter((p) => p.locationType === 'indoor').length;
    const outdoorCount = plants.filter((p) => p.locationType === 'outdoor').length;
    return { total: plants.length, dueCount, indoorCount, outdoorCount };
  }, [plants]);

  const openAddModal = () => {
    setEditingPlant(null);
    setFormData(EMPTY_FORM);
    setImageFile(null);
    setImagePreview('');
    setModalOpen(true);
  };

  const openEditModal = (plant) => {
    setEditingPlant(plant);
    setFormData({
      name: plant.name || '',
      species: plant.species || '',
      acquiredDate: plant.acquiredDate ? new Date(plant.acquiredDate).toISOString().split('T')[0] : '',
      locationType: plant.locationType || 'indoor',
      locationDetail: plant.locationDetail || '',
      wateringFrequencyDays: String(plant.wateringFrequencyDays ?? 7),
      lastWateredAt: plant.lastWateredAt ? new Date(plant.lastWateredAt).toISOString().split('T')[0] : '',
      sunlight: plant.sunlight || '',
      soil: plant.soil || '',
      notes: plant.notes || ''
    });
    setImageFile(null);
    setImagePreview(plant.image || '');
    setModalOpen(true);
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      showToast('Please select a JPG, PNG, or WebP photograph.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Photograph file size must be 5 MB or smaller.', 'error');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast('Plant name is required.', 'error');
      return;
    }
    const freq = Number(formData.wateringFrequencyDays);
    if (Number.isNaN(freq) || freq < 1 || freq > 365) {
      showToast('Watering frequency must be between 1 and 365 days.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('name', formData.name.trim());
      payload.append('species', formData.species.trim());
      payload.append('locationType', formData.locationType);
      payload.append('locationDetail', formData.locationDetail.trim());
      payload.append('wateringFrequencyDays', String(freq));
      payload.append('acquiredDate', formData.acquiredDate);
      payload.append('lastWateredAt', formData.lastWateredAt);
      payload.append('sunlight', formData.sunlight.trim());
      payload.append('soil', formData.soil.trim());
      payload.append('notes', formData.notes.trim());
      if (imageFile) payload.append('image', imageFile);

      const { ok, data } = editingPlant
        ? await plantService.updatePlant(editingPlant._id, payload, token)
        : await plantService.createPlant(payload, token);
      if (!ok) throw new Error(data?.error || 'Failed to save plant');

      showToast(editingPlant ? 'Plant updated.' : 'Plant added to your collection!', 'success');
      setModalOpen(false);
      await fetchPlants();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkWatered = async (plantId) => {
    setBusyId(plantId);
    try {
      const { ok, data } = await plantService.markWatered(plantId, undefined, token);
      if (!ok) throw new Error(data?.error || 'Failed to record watering');

      showToast(data.message || 'Watering recorded!', 'success');
      await fetchPlants();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget._id);
    try {
      const { ok, data } = await plantService.deletePlant(deleteTarget._id, token);
      if (!ok) throw new Error(data?.error || 'Failed to delete plant');

      showToast('Plant removed from collection.', 'info');
      setDeleteTarget(null);
      await fetchPlants();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const sidebarLinks = getCustomerSidebarLinks({
    pathname: location.pathname,
    search: location.search,
    cartCount,
    plantsCount: stats.total
  });

  const sortedSchedulePlants = useMemo(() => {
    return [...plants].sort((a, b) => {
      const aTime = a.nextWateringDate ? new Date(a.nextWateringDate).getTime() : Number.MAX_SAFE_INTEGER;
      const bTime = b.nextWateringDate ? new Date(b.nextWateringDate).getTime() : Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });
  }, [plants]);

  return (
    <DashboardLayout
      title={isScheduleView ? 'Plant Care Schedule' : 'My Personal Plants'}
      subtitle={
        isScheduleView
          ? 'Track upcoming and overdue watering dates and log completed care in one view.'
          : 'Track your personal plant collection, growth locations, and watering schedules.'
      }
      role="customer"
      sidebarLinks={sidebarLinks}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={isScheduleView ? 'outline' : 'secondary'}
            size="sm"
            icon={Sprout}
            onClick={() => setSearchParams({})}
          >
            All Plants
          </Button>
          <Button
            variant={isScheduleView ? 'secondary' : 'outline'}
            size="sm"
            icon={Droplets}
            onClick={() => setSearchParams({ view: 'schedule' })}
          >
            Care Schedule
          </Button>
          <Button variant="primary" size="sm" icon={Plus} onClick={openAddModal}>
            Add Plant
          </Button>
        </div>
      }
    >
      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="p-4">
          <p className="text-xs font-semibold text-charcoal-600 dark:text-charcoal-400">Total Plants</p>
          <p className="text-2xl font-bold text-forest-900 dark:text-gray-100 mt-1">{stats.total}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-semibold text-charcoal-600 dark:text-charcoal-400">Due for Watering</p>
          <p className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1">{stats.dueCount}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-semibold text-charcoal-600 dark:text-charcoal-400">Indoor Plants</p>
          <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">{stats.indoorCount}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-semibold text-charcoal-600 dark:text-charcoal-400">Outdoor Plants</p>
          <p className="text-2xl font-bold text-forest-900 dark:text-sage-300 mt-1">{stats.outdoorCount}</p>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card padding="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by plant name, species, or location..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100"
            />
          </div>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
          >
            <option value="all">All Locations</option>
            <option value="indoor">Indoor</option>
            <option value="outdoor">Outdoor</option>
            <option value="custom">Custom Location</option>
          </select>
        </div>
      </Card>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && plants.length === 0 ? (
        <Card padding="p-8" className="text-center text-xs text-charcoal-600 dark:text-charcoal-400">
          Loading your plants...
        </Card>
      ) : plants.length === 0 ? (
        <Card padding="p-10" className="text-center space-y-3">
          <Sprout className="w-10 h-10 text-forest-700 dark:text-sage-400 mx-auto" />
          <h2 className="text-lg font-bold text-forest-900 dark:text-gray-100">
            No Plants Added Yet
          </h2>
          <p className="text-xs text-charcoal-600 dark:text-charcoal-300 max-w-md mx-auto">
            Add your indoor or outdoor plants to upload photographs, record watering dates, and track basic care schedules.
          </p>
          <Button variant="primary" size="sm" icon={Plus} onClick={openAddModal}>
            Add Your First Plant
          </Button>
        </Card>
      ) : isScheduleView ? (
        <Card padding="p-0" className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-charcoal-200 dark:border-night-700 flex items-center justify-between">
            <h2 className="text-sm font-bold text-forest-900 dark:text-gray-100 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-forest-700 dark:text-sage-400" />
              <span>Upcoming Watering Schedule ({sortedSchedulePlants.length})</span>
            </h2>
            <span className="text-xs text-charcoal-600 dark:text-charcoal-400">
              Ordered by next watering date
            </span>
          </div>

          <div className="divide-y divide-charcoal-200/80 dark:divide-night-700">
            {sortedSchedulePlants.map((plant) => {
              const isDue =
                plant.nextWateringDate &&
                new Date(plant.nextWateringDate).setHours(0, 0, 0, 0) <= new Date().setHours(0, 0, 0, 0);

              return (
                <div
                  key={plant._id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-offwhite-50 dark:hover:bg-night-900/40 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Link
                      to={`/my-plants/${plant._id}`}
                      className="w-12 h-12 rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-600 shrink-0"
                    >
                      <ProductImage
                        src={plant.image}
                        alt={plant.name}
                        className="w-12 h-12 object-cover"
                        wrapperClassName="w-12 h-12"
                      />
                    </Link>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/my-plants/${plant._id}`}
                          className="text-sm font-bold text-forest-900 dark:text-gray-100 hover:underline truncate"
                        >
                          {plant.name}
                        </Link>
                        {isDue ? (
                          <Badge variant="warning" size="sm">
                            Watering Due
                          </Badge>
                        ) : (
                          <Badge variant="success" size="sm">
                            On Track
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-charcoal-600 dark:text-charcoal-300">
                        Every {plant.wateringFrequencyDays} day(s)
                        {plant.lastWateredAt
                          ? ` • Last watered ${new Date(plant.lastWateredAt).toLocaleDateString()}`
                          : ' • Not yet logged'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">Next Watering</p>
                      <p className="text-xs font-bold text-forest-900 dark:text-sage-300">
                        {plant.nextWateringDate
                          ? new Date(plant.nextWateringDate).toLocaleDateString()
                          : 'Not scheduled'}
                      </p>
                    </div>

                    <Button
                      variant={isDue ? 'primary' : 'outline'}
                      size="sm"
                      icon={Droplets}
                      isLoading={busyId === plant._id}
                      disabled={busyId === plant._id}
                      onClick={() => handleMarkWatered(plant._id)}
                    >
                      Mark Watered
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {plants.map((plant) => {
            const isDue =
              plant.nextWateringDate &&
              new Date(plant.nextWateringDate).setHours(0, 0, 0, 0) <= new Date().setHours(0, 0, 0, 0);

            return (
              <Card key={plant._id} padding="p-0" className="overflow-hidden flex flex-col justify-between">
                <div>
                  <Link
                    to={`/my-plants/${plant._id}`}
                    className="block h-44 bg-offwhite-100 dark:bg-night-900 border-b border-charcoal-200 dark:border-night-700 relative overflow-hidden"
                  >
                    <ProductImage
                      src={plant.image}
                      alt={plant.name}
                      className="w-full h-full object-cover"
                      wrapperClassName="w-full h-full"
                    />
                    <div className="absolute top-3 left-3">
                      <Badge variant="default" size="sm" className="capitalize">
                        {plant.locationType === 'custom' && plant.locationDetail
                          ? plant.locationDetail
                          : plant.locationType}
                      </Badge>
                    </div>
                    {isDue && (
                      <div className="absolute top-3 right-3">
                        <Badge variant="warning" size="sm">
                          Watering Due
                        </Badge>
                      </div>
                    )}
                  </Link>

                  <div className="p-4 space-y-2.5">
                    <div>
                      <Link to={`/my-plants/${plant._id}`}>
                        <h3 className="text-base font-bold text-forest-900 dark:text-gray-100 hover:underline line-clamp-1">
                          {plant.name}
                        </h3>
                      </Link>
                      {plant.species && (
                        <p className="text-xs italic text-charcoal-600 dark:text-charcoal-400">
                          {plant.species}
                        </p>
                      )}
                    </div>

                    <div className="p-2.5 rounded-lg bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-1 text-[11px] text-charcoal-700 dark:text-charcoal-300">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <Droplets className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                          Every {plant.wateringFrequencyDays} day(s)
                        </span>
                        {plant.sunlight && (
                          <span className="flex items-center gap-1 truncate max-w-[110px]">
                            <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            {plant.sunlight}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-charcoal-600 dark:text-charcoal-400">
                        <span>
                          Last:{' '}
                          {plant.lastWateredAt
                            ? new Date(plant.lastWateredAt).toLocaleDateString()
                            : 'Not recorded'}
                        </span>
                        <span>
                          Next:{' '}
                          {plant.nextWateringDate
                            ? new Date(plant.nextWateringDate).toLocaleDateString()
                            : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-charcoal-200 dark:border-night-700 flex flex-wrap items-center justify-between gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Droplets}
                    isLoading={busyId === plant._id}
                    disabled={busyId === plant._id}
                    onClick={() => handleMarkWatered(plant._id)}
                  >
                    Watered
                  </Button>
                  <div className="flex items-center gap-1">
                    <Link to={`/my-plants/${plant._id}`}>
                      <Button variant="ghost" size="sm" icon={Eye}>
                        View
                      </Button>
                    </Link>
                    <Button variant="ghost" size="sm" icon={Pencil} onClick={() => openEditModal(plant)} />
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Trash2}
                      className="text-rose-700 dark:text-rose-400"
                      onClick={() => setDeleteTarget(plant)}
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Plant Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <Card padding="p-6" className="w-full max-w-lg space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-charcoal-200 dark:border-night-700 pb-3">
              <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
                {editingPlant ? 'Edit Personal Plant' : 'Add Personal Plant'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-charcoal-500 hover:bg-offwhite-200 dark:hover:bg-night-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
                    Plant Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={formData.name}
                    onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Balcony Peace Lily"
                    className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
                    Species (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formData.species}
                    onChange={(e) => setFormData((p) => ({ ...p, species: e.target.value }))}
                    placeholder="e.g. Spathiphyllum"
                    className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
                    Location Type
                  </label>
                  <select
                    value={formData.locationType}
                    onChange={(e) => setFormData((p) => ({ ...p, locationType: e.target.value }))}
                    className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                  >
                    <option value="indoor">Indoor</option>
                    <option value="outdoor">Outdoor</option>
                    <option value="custom">Custom Location</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
                    Specific Spot (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formData.locationDetail}
                    onChange={(e) => setFormData((p) => ({ ...p, locationDetail: e.target.value }))}
                    placeholder="e.g. South Windowsill"
                    className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
                    Water Every (Days)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={formData.wateringFrequencyDays}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, wateringFrequencyDays: e.target.value }))
                    }
                    className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
                    Last Watered
                  </label>
                  <input
                    type="date"
                    value={formData.lastWateredAt}
                    onChange={(e) => setFormData((p) => ({ ...p, lastWateredAt: e.target.value }))}
                    className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
                    Date Acquired
                  </label>
                  <input
                    type="date"
                    value={formData.acquiredDate}
                    onChange={(e) => setFormData((p) => ({ ...p, acquiredDate: e.target.value }))}
                    className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
                    Sunlight Requirement (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formData.sunlight}
                    onChange={(e) => setFormData((p) => ({ ...p, sunlight: e.target.value }))}
                    placeholder="e.g. Bright indirect light"
                    className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
                    Soil Info (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formData.soil}
                    onChange={(e) => setFormData((p) => ({ ...p, soil: e.target.value }))}
                    placeholder="e.g. Well-draining cocopeat mix"
                    className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
                  Care Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={1500}
                  value={formData.notes}
                  onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Observations, repotting history, or feeding notes..."
                  className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200">
                  Plant Photograph (JPG, PNG, WebP up to 5 MB)
                </label>
                <div className="flex items-center gap-3">
                  {imagePreview && (
                    <div className="w-16 h-16 rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-700 shrink-0">
                      <ProductImage src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-offwhite-100 dark:bg-night-900 text-xs font-semibold text-charcoal-800 dark:text-gray-200 hover:border-forest cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{imageFile ? imageFile.name : 'Choose Photo'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageChange} />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-charcoal-200 dark:border-night-700">
                <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
                  {editingPlant ? 'Save Plant' : 'Add Plant'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <Card padding="p-6" className="w-full max-w-sm space-y-4">
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
              Delete Plant Record?
            </h3>
            <p className="text-xs text-charcoal-700 dark:text-charcoal-300">
              Remove <span className="font-semibold">{deleteTarget.name}</span> from your personal plant collection?
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={busyId === deleteTarget._id}
                onClick={handleDeleteConfirm}
              >
                Delete Plant
              </Button>
            </div>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
