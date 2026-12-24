import React, { useState, useEffect, useCallback } from 'react';
import { Package, Plus, Search, Edit2, Trash2, Eye, X, Loader2 } from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { resolveProductImageUrl } from '../../components/cards/ProductImage';
import { useAuth } from '../../context/AuthContext';
import { productService } from '../../services/productService';
import ProductFormModal from './ProductFormModal';

const CATEGORIES = [
  'Indoor Plants',
  'Flowering Plants',
  'Succulents & Cacti',
  'Pots & Planters',
  'Fertilizers & Soil',
  'Gardening Tools',
  'Other',
];

export default function GardenerProductManager({ onProductCountChange, onProductsUpdated }) {
  const { token, showToast } = useAuth();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [formMode, setFormMode] = useState(null); // 'create' | 'edit' | null
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: 'Indoor Plants',
    price: '',
    stock: '',
    status: 'in_stock',
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchProducts = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (categoryFilter !== 'All') params.category = categoryFilter;
      if (statusFilter !== 'All') params.status = statusFilter;

      const { ok, data } = await productService.getGardenerProducts(params, token);
      if (!ok) throw new Error(data?.error || 'Failed to load products');
      setProducts(data.products || []);
      onProductCountChange?.((data.products || []).length);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [token, search, categoryFilter, statusFilter, onProductCountChange, showToast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const ext = file.name ? file.name.substring(file.name.lastIndexOf('.')).toLowerCase() : '';

    if (!validExtensions.includes(ext) && !(file.type && validTypes.includes(file.type.toLowerCase()))) {
      setFormError('Invalid file format. Only JPG, JPEG, PNG, and WebP images are accepted.');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
      setFormError(`Original file too large (${sizeMB} MB). Maximum allowed upload size is 5 MB.`);
      e.target.value = '';
      return;
    }

    setFormError('');
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSelectPreset = (presetName) => {
    const canvas = document.createElement('canvas');
    canvas.width = 250;
    canvas.height = 250;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 250, 250);
    grad.addColorStop(0, presetName === 'snake_plant' ? '#174D32' : '#113A26');
    grad.addColorStop(1, presetName === 'snake_plant' ? '#236542' : '#3D8259');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 250, 250);
    ctx.fillStyle = '#A8C5A0';
    ctx.font = 'bold 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(presetName === 'snake_plant' ? 'Snake Plant' : 'Monstera Specimen', 125, 120);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '12px Inter, system-ui, sans-serif';
    ctx.fillText('Florva Botanical Specimen', 125, 145);

    canvas.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], `${presetName}.jpg`, { type: 'image/jpeg' });
          setImageFile(file);
          setImagePreview(URL.createObjectURL(file));
          setFormError('');
        }
      },
      'image/jpeg',
      0.9
    );
  };

  const openAddModal = () => {
    setFormData({
      name: '',
      description: '',
      category: 'Indoor Plants',
      price: '',
      stock: '',
      status: 'in_stock',
    });
    setImageFile(null);
    setImagePreview('');
    setFormError('');
    setFormMode('create');
  };

  const openEditModal = (product) => {
    setSelectedProduct(product);
    setFormData({
      name: product.name,
      description: product.description,
      category: product.category,
      price: product.price,
      stock: product.stock,
      status: product.status,
    });
    setImageFile(null);
    setImagePreview(product.image);
    setFormError('');
    setFormMode('edit');
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim() || !formData.description.trim() || formData.price === '' || formData.stock === '') {
      setFormError('Please fill in all required fields.');
      return;
    }
    if (formMode === 'create' && !imageFile) {
      setFormError('Please select a product image. It will be resized to 100x100 pixels.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('name', formData.name.trim());
      payload.append('description', formData.description.trim());
      payload.append('category', formData.category);
      payload.append('price', formData.price);
      payload.append('stock', formData.stock);
      payload.append('status', formData.status);
      if (imageFile) payload.append('image', imageFile);

      const { ok, data } =
        formMode === 'edit'
          ? await productService.updateProduct(selectedProduct._id, payload, token)
          : await productService.createProduct(payload, token);

      if (!ok) throw new Error(data?.error || 'Failed to save product');

      showToast(
        formMode === 'edit'
          ? `Specimen "${data.product.name}" updated successfully!`
          : `Specimen "${data.product.name}" created with 100x100 thumbnail!`,
        'success'
      );
      setFormMode(null);
      fetchProducts();
      onProductsUpdated?.();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProduct = async () => {
    setSubmitting(true);
    try {
      const { ok, data } = await productService.deleteProduct(selectedProduct._id, token);
      if (!ok) throw new Error(data?.error || 'Failed to delete product');

      showToast('Product and thumbnail image permanently deleted', 'info');
      setIsDeleteModalOpen(false);
      fetchProducts();
      onProductsUpdated?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusToggle = async (productId, currentStatus) => {
    const nextStatus = currentStatus === 'in_stock' ? 'out_of_stock' : 'in_stock';
    try {
      const { ok, data } = await productService.updateProductStatus(productId, nextStatus, token);
      if (!ok) throw new Error(data?.error || 'Failed to toggle status');

      showToast(`Status updated to ${nextStatus === 'in_stock' ? 'In Stock' : 'Out of Stock'}`, 'success');
      fetchProducts();
      onProductsUpdated?.();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-5 border-charcoal-200/80 dark:border-night-700 bg-white dark:bg-night-800 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-forest dark:text-sage-400" />
              <h2 className="text-lg font-bold text-forest-900 dark:text-gray-100">
                Plant Inventory & Product Management
              </h2>
            </div>
            <p className="text-xs text-charcoal-500 dark:text-charcoal-400">
              Manage your nursery specimens with automated 100 × 100 pixel thumbnail processing.
            </p>
          </div>
          <Button variant="primary" size="md" icon={Plus} onClick={openAddModal} className="w-full sm:w-auto">
            Add New Plant Specimen
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-charcoal-100 dark:border-night-700">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-charcoal-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by specimen name or description..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-charcoal-200 dark:border-night-600 bg-offwhite dark:bg-night-900 text-charcoal-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest-600"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-charcoal-200 dark:border-night-600 bg-offwhite dark:bg-night-900 text-charcoal-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest-600"
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-charcoal-200 dark:border-night-600 bg-offwhite dark:bg-night-900 text-charcoal-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest-600"
            >
              <option value="All">All Statuses</option>
              <option value="in_stock">In Stock</option>
              <option value="out_of_stock">Out of Stock</option>
              <option value="discontinued">Discontinued</option>
            </select>
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="min-h-[200px] flex flex-col items-center justify-center space-y-2 py-12">
          <Loader2 className="w-8 h-8 animate-spin text-forest dark:text-sage-400" />
          <p className="text-xs text-charcoal-500 dark:text-charcoal-400">Loading your botanical inventory...</p>
        </div>
      ) : products.length === 0 ? (
        <Card className="p-12 text-center border-dashed border-2 border-charcoal-200 dark:border-night-700 bg-white dark:bg-night-800 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-forest-50 dark:bg-forest-950/70 text-forest dark:text-sage-400 flex items-center justify-center mx-auto">
            <Package className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">No Plant Specimens Found</h3>
            <p className="text-xs text-charcoal-500 dark:text-charcoal-400 max-w-sm mx-auto">
              {search || categoryFilter !== 'All' || statusFilter !== 'All'
                ? 'No specimens matched your current filters. Try resetting the search or category filters.'
                : 'Your catalog is currently empty. Click "Add New Plant Specimen" to create your first botanical listing!'}
            </p>
          </div>
          <Button variant="primary" size="sm" icon={Plus} onClick={openAddModal}>Add First Product</Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {products.map((p) => (
            <Card
              key={p._id}
              className="p-4 border-charcoal-200/80 dark:border-night-700 bg-white dark:bg-night-800 hover:shadow-botanical transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-[100px] h-[100px] rounded-xl overflow-hidden bg-forest-900 shrink-0 border border-charcoal-200 dark:border-night-600 relative shadow-2xs">
                    <img
                      src={resolveProductImageUrl(p.image)}
                      alt={p.name}
                      width={100}
                      height={100}
                      className="w-[100px] h-[100px] object-cover object-center"
                      onError={(e) => {
                        const host = window.location.hostname || 'localhost';
                        if (!e.target.dataset.triedBackend && p.image && !p.image.startsWith('http') && !p.image.startsWith('blob:')) {
                          e.target.dataset.triedBackend = 'true';
                          e.target.src = `http://${host}:5000${p.image.startsWith('/') ? '' : '/'}${p.image}`;
                          return;
                        }
                        e.target.onerror = null;
                        e.target.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect width="100" height="100" fill="%23174D32"/><text x="50" y="55" fill="white" font-size="12" text-anchor="middle">100x100</text></svg>';
                      }}
                    />
                    <div className="absolute bottom-1 right-1 bg-black/60 text-[9px] text-white px-1 rounded font-mono">100×100</div>
                  </div>

                  <div className="space-y-1 flex-grow overflow-hidden">
                    <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100 truncate" title={p.name}>{p.name}</h3>
                    <Badge variant="default" size="sm">{p.category}</Badge>
                    <div className="pt-1 flex items-baseline gap-2">
                      <span className="text-base font-extrabold text-forest dark:text-sage-300">৳{p.price.toLocaleString()}</span>
                      <span className="text-[11px] text-charcoal-400">• {p.stock} units</span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-charcoal-600 dark:text-charcoal-300 line-clamp-2 leading-relaxed">{p.description}</p>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-charcoal-100 dark:border-night-700">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${p.status === 'in_stock' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                    <span className="capitalize font-medium text-charcoal-700 dark:text-charcoal-300">
                      {p.status === 'in_stock' ? 'In Stock' : p.status === 'out_of_stock' ? 'Out of Stock' : 'Discontinued'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStatusToggle(p._id, p.status)}
                    className="text-[11px] text-forest dark:text-sage-400 hover:underline font-semibold cursor-pointer"
                  >
                    Toggle Status
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-charcoal-100 dark:border-night-700">
                <Button variant="ghost" size="sm" icon={Eye} onClick={() => { setSelectedProduct(p); setIsDetailModalOpen(true); }} className="text-[11px]">Inspect</Button>
                <Button variant="outline" size="sm" icon={Edit2} onClick={() => openEditModal(p)} className="text-[11px]">Edit</Button>
                <Button variant="ghost" size="sm" icon={Trash2} onClick={() => { setSelectedProduct(p); setIsDeleteModalOpen(true); }} className="text-[11px] text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">Delete</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ProductFormModal
        mode={formMode || 'create'}
        isOpen={Boolean(formMode)}
        onClose={() => setFormMode(null)}
        formData={formData}
        setFormData={setFormData}
        imagePreview={imagePreview}
        onImageChange={handleImageChange}
        onSelectPreset={handleSelectPreset}
        formError={formError}
        submitting={submitting}
        onSubmit={handleSubmitForm}
      />

      {isDetailModalOpen && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-night-800 rounded-2xl max-w-md w-full border border-charcoal-200 dark:border-night-600 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-charcoal-100 dark:border-night-700 pb-3">
              <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">Botanical Specimen Details</h3>
              <button type="button" onClick={() => setIsDetailModalOpen(false)} className="p-1 rounded-lg hover:bg-offwhite dark:hover:bg-night-700 text-charcoal-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex gap-4 items-start">
              <div className="w-[100px] h-[100px] rounded-xl overflow-hidden bg-forest-900 shrink-0 border border-charcoal-300 relative shadow-sm">
                <img src={resolveProductImageUrl(selectedProduct.image)} alt={selectedProduct.name} className="w-[100px] h-[100px] object-cover" />
                <div className="absolute bottom-1 right-1 bg-black/70 text-[8px] text-white px-1 rounded">100×100 px</div>
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-bold text-forest-900 dark:text-gray-100">{selectedProduct.name}</h4>
                <Badge variant="default" size="sm">{selectedProduct.category}</Badge>
                <div className="text-lg font-extrabold text-forest dark:text-sage-300 pt-1">৳{selectedProduct.price.toLocaleString()}</div>
                <div className="text-xs text-charcoal-500">Stock Units: <span className="font-semibold">{selectedProduct.stock}</span></div>
              </div>
            </div>
            <div className="space-y-1 text-xs">
              <span className="font-bold text-charcoal-400 uppercase tracking-wider">Description</span>
              <p className="text-charcoal-700 dark:text-charcoal-300 leading-relaxed bg-offwhite dark:bg-night-900 p-3 rounded-lg border border-charcoal-200 dark:border-night-700">
                {selectedProduct.description}
              </p>
            </div>
            <div className="text-[11px] text-charcoal-500 dark:text-charcoal-400 pt-2 border-t border-charcoal-100 dark:border-night-700 space-y-1">
              <p>Image Path: <span className="font-mono text-[10px] text-forest dark:text-sage-400">{selectedProduct.image}</span></p>
              <p>Created: {new Date(selectedProduct.createdAt).toLocaleString()}</p>
              <p>Updated: {new Date(selectedProduct.updatedAt).toLocaleString()}</p>
            </div>
            <Button variant="outline" size="sm" className="w-full" onClick={() => setIsDetailModalOpen(false)}>Close</Button>
          </div>
        </div>
      )}

      {isDeleteModalOpen && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-night-800 rounded-2xl max-w-sm w-full border border-rose-200 dark:border-rose-900/60 shadow-2xl p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/70 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-charcoal-900 dark:text-gray-100">Delete Plant Specimen?</h3>
              <p className="text-xs text-charcoal-600 dark:text-charcoal-300">
                Are you sure you want to permanently delete <strong>"{selectedProduct.name}"</strong>? This removes the database record and its 100×100 image from disk.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <Button variant="ghost" size="md" onClick={() => setIsDeleteModalOpen(false)} disabled={submitting}>Cancel</Button>
              <Button variant="danger" size="md" onClick={handleDeleteProduct} isLoading={submitting} disabled={submitting}>Confirm Delete</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
