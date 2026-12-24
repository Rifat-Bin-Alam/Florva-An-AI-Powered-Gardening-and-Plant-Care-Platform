import React, { useState, useEffect, useCallback } from 'react';
import {
  Wrench,
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Upload,
  X,
} from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import { useAuth } from '../../context/AuthContext';
import { gardeningServiceApi } from '../../services/gardeningServiceApi';

const SERVICE_CATEGORIES = [
  'Plant Care Consultation',
  'Garden Maintenance',
  'Plant Repotting',
  'Lawn Maintenance',
  'Garden Design',
  'Pest Inspection',
  'Plant Disease Consultation',
  'Other',
];

const EMPTY_FORM = {
  name: '',
  description: '',
  category: 'Plant Care Consultation',
  price: '',
  estimatedDuration: '60 mins',
  isAvailable: true,
};

export default function GardenerServiceManager() {
  const { token, showToast } = useAuth();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [detailService, setDetailService] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const fetchServices = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (categoryFilter !== 'All') params.category = categoryFilter;
      if (availabilityFilter !== 'all') params.availability = availabilityFilter;

      const { ok, data } = await gardeningServiceApi.getGardenerServices(params, token);
      if (!ok) throw new Error(data?.error || 'Failed to load services');
      setServices(data.services || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, search, categoryFilter, availabilityFilter]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const openCreateModal = () => {
    setEditingService(null);
    setFormData(EMPTY_FORM);
    setImageFile(null);
    setImagePreview('');
    setFormModalOpen(true);
  };

  const openEditModal = (service) => {
    setEditingService(service);
    setFormData({
      name: service.name || '',
      description: service.description || '',
      category: service.category || 'Plant Care Consultation',
      price: String(service.price ?? ''),
      estimatedDuration: service.estimatedDuration || '',
      isAvailable: Boolean(service.isAvailable),
    });
    setImageFile(null);
    setImagePreview(service.image || '');
    setFormModalOpen(true);
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      showToast('Please select a JPG, PNG, or WebP image.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Image file must be 5 MB or smaller.', 'error');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.description.trim() || !formData.estimatedDuration.trim()) {
      showToast('Please fill in all required service fields.', 'error');
      return;
    }
    const priceNum = Number(formData.price);
    if (formData.price === '' || Number.isNaN(priceNum) || priceNum < 0) {
      showToast('Please enter a valid non-negative price.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('name', formData.name.trim());
      payload.append('description', formData.description.trim());
      payload.append('category', formData.category);
      payload.append('price', String(priceNum));
      payload.append('estimatedDuration', formData.estimatedDuration.trim());
      payload.append('isAvailable', String(formData.isAvailable));
      if (imageFile) {
        payload.append('image', imageFile);
      }

      const { ok, data } = editingService
        ? await gardeningServiceApi.updateService(editingService._id, payload, token)
        : await gardeningServiceApi.createService(payload, token);

      if (!ok) throw new Error(data?.error || 'Failed to save gardening service');

      showToast(
        editingService ? 'Service updated successfully.' : 'Gardening service created successfully.',
        'success'
      );
      setFormModalOpen(false);
      await fetchServices();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAvailability = async (service) => {
    setBusyId(service._id);
    try {
      const { ok, data } = await gardeningServiceApi.updateAvailability(
        service._id,
        !service.isAvailable,
        token
      );
      if (!ok) throw new Error(data?.error || 'Failed to update availability');

      showToast(data.message || 'Service availability updated.', 'success');
      await fetchServices();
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
      const { ok, data } = await gardeningServiceApi.deleteService(deleteTarget._id, token);
      if (!ok) throw new Error(data?.error || 'Failed to delete service');

      showToast('Gardening service deleted.', 'info');
      setDeleteTarget(null);
      await fetchServices();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <Card padding="p-5" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-forest-900 dark:text-gray-100 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-forest-700 dark:text-sage-400" />
              <span>My Gardening Services ({services.length})</span>
            </h2>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              Create, update, and toggle availability for horticultural consultations and garden care offerings.
            </p>
          </div>
          <Button variant="primary" size="sm" icon={Plus} onClick={openCreateModal}>
            Add Service
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your services..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest/40"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
          >
            <option value="All">All Service Categories</option>
            {SERVICE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>

          <select
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value)}
            className="rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
          >
            <option value="all">All Availability States</option>
            <option value="available">Available Only</option>
            <option value="unavailable">Unavailable Only</option>
          </select>
        </div>
      </Card>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && services.length === 0 ? (
        <Card padding="p-8" className="text-center text-xs text-charcoal-600 dark:text-charcoal-400">
          Loading your gardening services...
        </Card>
      ) : services.length === 0 ? (
        <Card padding="p-10" className="text-center space-y-3">
          <Wrench className="w-9 h-9 text-forest-700 dark:text-sage-400 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
              No Gardening Services Found
            </h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400 max-w-md mx-auto">
              Publish your horticultural services such as Plant Repotting, Garden Maintenance, or Care Consultation so customers can book them.
            </p>
          </div>
          <Button variant="primary" size="sm" icon={Plus} onClick={openCreateModal}>
            Create First Service
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {services.map((svc) => (
            <Card key={svc._id} padding="p-0" className="overflow-hidden flex flex-col justify-between">
              <div>
                <div className="h-44 w-full bg-offwhite-100 dark:bg-night-900 border-b border-charcoal-200 dark:border-night-700 relative overflow-hidden">
                  <ProductImage
                    src={svc.image}
                    alt={svc.name}
                    className="w-full h-full object-cover"
                    wrapperClassName="w-full h-full"
                  />
                  <div className="absolute top-3 left-3">
                    <Badge variant="default" size="sm">{svc.category}</Badge>
                  </div>
                  <div className="absolute top-3 right-3">
                    <Badge variant={svc.isAvailable ? 'success' : 'danger'} size="sm">
                      {svc.isAvailable ? 'Available' : 'Unavailable'}
                    </Badge>
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100 line-clamp-1">{svc.name}</h3>
                  <p className="text-xs text-charcoal-600 dark:text-charcoal-300 line-clamp-2 min-h-[2.2rem]">
                    {svc.description}
                  </p>
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="text-base font-extrabold text-forest-800 dark:text-sage-300">
                      ৳{Number(svc.price).toLocaleString()}
                    </span>
                    <span className="inline-flex items-center gap-1 text-charcoal-600 dark:text-charcoal-400">
                      <Clock className="w-3.5 h-3.5" />
                      {svc.estimatedDuration}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-charcoal-200/80 dark:border-night-700 flex flex-wrap items-center justify-between gap-2 bg-offwhite-50/70 dark:bg-night-900/40">
                <button
                  type="button"
                  disabled={busyId === svc._id}
                  onClick={() => handleToggleAvailability(svc)}
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    svc.isAvailable
                      ? 'text-amber-700 dark:text-amber-300 hover:underline'
                      : 'text-emerald-700 dark:text-emerald-300 hover:underline'
                  }`}
                >
                  {svc.isAvailable ? (
                    <><XCircle className="w-3.5 h-3.5" /> Mark Unavailable</>
                  ) : (
                    <><CheckCircle2 className="w-3.5 h-3.5" /> Make Available</>
                  )}
                </button>

                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" icon={Eye} onClick={() => setDetailService(svc)}>View</Button>
                  <Button variant="outline" size="sm" icon={Pencil} onClick={() => openEditModal(svc)}>Edit</Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Trash2}
                    className="text-rose-700 dark:text-rose-400"
                    onClick={() => setDeleteTarget(svc)}
                  />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {formModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto" role="dialog" aria-modal="true">
          <Card padding="p-6" className="w-full max-w-lg space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-charcoal-200 dark:border-night-700 pb-3">
              <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
                {editingService ? 'Edit Gardening Service' : 'Add New Gardening Service'}
              </h3>
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="p-1 rounded-lg text-charcoal-500 hover:bg-offwhite-200 dark:hover:bg-night-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Service Name *</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={formData.name}
                  onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Indoor Plant Repotting & Soil Refresh"
                  className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData((p) => ({ ...p, category: e.target.value }))}
                    className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                  >
                    {SERVICE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Price (BDT) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={formData.price}
                    onChange={(e) => setFormData((p) => ({ ...p, price: e.target.value }))}
                    placeholder="e.g. 800"
                    className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Estimated Duration *</label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={formData.estimatedDuration}
                    onChange={(e) => setFormData((p) => ({ ...p, estimatedDuration: e.target.value }))}
                    placeholder="e.g. 60 - 90 mins"
                    className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                  />
                </div>

                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-charcoal-800 dark:text-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isAvailable}
                      onChange={(e) => setFormData((p) => ({ ...p, isAvailable: e.target.checked }))}
                      className="rounded border-charcoal-300 text-forest focus:ring-forest"
                    />
                    <span>Available for customer booking</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Description *</label>
                <textarea
                  rows={3}
                  required
                  maxLength={1500}
                  value={formData.description}
                  onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe what is included in this service visit..."
                  className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200">
                  Service Photograph (JPG, PNG, WebP up to 5 MB)
                </label>
                <div className="flex items-center gap-3">
                  {imagePreview && (
                    <div className="w-16 h-16 rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-700 shrink-0">
                      <ProductImage src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-offwhite-100 dark:bg-night-900 text-xs font-semibold text-charcoal-800 dark:text-gray-200 hover:border-forest cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{imageFile ? imageFile.name : 'Choose Image'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageChange} />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-charcoal-200 dark:border-night-700">
                <Button type="button" variant="outline" size="sm" onClick={() => setFormModalOpen(false)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
                  {editingService ? 'Save Changes' : 'Publish Service'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {detailService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <Card padding="p-6" className="w-full max-w-md space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge variant={detailService.isAvailable ? 'success' : 'danger'} size="sm">
                  {detailService.isAvailable ? 'Available' : 'Unavailable'}
                </Badge>
                <h3 className="text-base font-bold text-forest-900 dark:text-gray-100 mt-1.5">{detailService.name}</h3>
                <p className="text-xs text-charcoal-600 dark:text-charcoal-400">{detailService.category}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailService(null)}
                className="p-1 rounded-lg text-charcoal-500 hover:bg-offwhite-200 dark:hover:bg-night-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {detailService.image && (
              <div className="h-44 rounded-xl overflow-hidden border border-charcoal-200 dark:border-night-700">
                <ProductImage src={detailService.image} alt={detailService.name} className="w-full h-full object-cover" />
              </div>
            )}
            <p className="text-xs text-charcoal-700 dark:text-charcoal-300 leading-relaxed whitespace-pre-line">
              {detailService.description}
            </p>
            <div className="flex items-center justify-between text-xs pt-2 border-t border-charcoal-200 dark:border-night-700">
              <span className="font-bold text-forest-800 dark:text-sage-300">
                ৳{Number(detailService.price).toLocaleString()} BDT
              </span>
              <span className="text-charcoal-600 dark:text-charcoal-400">
                Duration: {detailService.estimatedDuration}
              </span>
            </div>
          </Card>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <Card padding="p-6" className="w-full max-w-sm space-y-4">
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">Delete Gardening Service?</h3>
            <p className="text-xs text-charcoal-700 dark:text-charcoal-300">
              Are you sure you want to delete <span className="font-semibold">{deleteTarget.name}</span>? This permanently removes the service listing and its uploaded image.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>Cancel</Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={busyId === deleteTarget._id}
                onClick={handleDeleteConfirm}
              >
                Delete Service
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
