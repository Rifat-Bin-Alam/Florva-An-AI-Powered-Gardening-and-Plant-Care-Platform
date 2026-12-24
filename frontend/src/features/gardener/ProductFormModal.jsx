import React, { useRef } from 'react';
import { Package, Edit2, AlertCircle, X, Image as ImageIcon, Plus } from 'lucide-react';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { resolveProductImageUrl } from '../../components/cards/ProductImage';

const PRODUCT_CATEGORIES = [
  'Indoor Plants',
  'Flowering Plants',
  'Succulents & Cacti',
  'Pots & Planters',
  'Fertilizers & Soil',
  'Gardening Tools',
  'Other',
];

/**
 * Shared Create / Edit Product modal for the Gardener workspace.
 * Supports image upload (max 5 MB, resized server-side to 100x100 px <= 100 KB)
 * and quick botanical preset generation.
 */
export default function ProductFormModal({
  mode = 'create',
  isOpen,
  onClose,
  formData,
  setFormData,
  imagePreview,
  onImageChange,
  onSelectPreset,
  formError,
  submitting,
  onSubmit,
}) {
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const isEdit = mode === 'edit';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-night-800 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto border border-charcoal-200 dark:border-night-600 shadow-2xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-charcoal-100 dark:border-night-700 pb-3">
          <div className="flex items-center gap-2">
            {isEdit ? (
              <Edit2 className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            ) : (
              <Package className="w-5 h-5 text-forest dark:text-sage-400" />
            )}
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
              {isEdit ? 'Edit Plant Specimen' : 'Add Botanical Specimen'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-offwhite dark:hover:bg-night-700 text-charcoal-400 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {formError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label="Specimen / Product Name"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="E.g. Monstera Deliciosa"
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-charcoal-700 dark:text-charcoal-300 uppercase tracking-wider mb-1.5">
                Category *
              </label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-charcoal-200 dark:border-night-600 bg-white dark:bg-night-900 text-charcoal-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest-600"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-700 dark:text-charcoal-300 uppercase tracking-wider mb-1.5">
                Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-charcoal-200 dark:border-night-600 bg-white dark:bg-night-900 text-charcoal-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest-600"
              >
                <option value="in_stock">In Stock</option>
                <option value="out_of_stock">Out of Stock</option>
                <option value="discontinued">Discontinued</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Price (BDT ৳)"
              type="number"
              min="0"
              required
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              placeholder="1500"
            />
            <Input
              label="Available Stock Count"
              type="number"
              min="0"
              required
              value={formData.stock}
              onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
              placeholder="20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal-700 dark:text-charcoal-300 uppercase tracking-wider mb-1.5">
              Botanical Description *
            </label>
            <textarea
              rows={3}
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Care guidelines, sunlight needs, and botanical characteristics..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-charcoal-200 dark:border-night-600 bg-white dark:bg-night-900 text-charcoal-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest-600"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-charcoal-700 dark:text-charcoal-300 uppercase tracking-wider">
              {isEdit
                ? 'Product Image (Leave blank to keep existing 100x100 thumbnail)'
                : 'Product Image * (Upload: max 5 MB • Final: 100 × 100 px, ≤ 100 KB)'}
            </label>

            <div className="flex items-center gap-4 p-3 rounded-xl border border-charcoal-200 dark:border-night-600 bg-offwhite dark:bg-night-900">
              {imagePreview ? (
                <div className="w-[100px] h-[100px] rounded-lg overflow-hidden bg-forest-900 shrink-0 border border-charcoal-300 relative shadow-xs">
                  <img
                    src={resolveProductImageUrl(imagePreview)}
                    alt="Preview"
                    className="w-[100px] h-[100px] object-cover"
                    onError={(e) => {
                      const host = window.location.hostname || 'localhost';
                      if (
                        !e.target.dataset.triedBackend &&
                        imagePreview &&
                        !imagePreview.startsWith('http') &&
                        !imagePreview.startsWith('blob:')
                      ) {
                        e.target.dataset.triedBackend = 'true';
                        e.target.src = `http://${host}:5000${imagePreview.startsWith('/') ? '' : '/'}${imagePreview}`;
                      }
                    }}
                  />
                  <div className="absolute bottom-1 right-1 bg-black/70 text-[8px] text-white px-1 rounded">
                    100×100 px
                  </div>
                </div>
              ) : (
                <div className="w-[100px] h-[100px] rounded-lg border-2 border-dashed border-charcoal-300 dark:border-night-600 flex flex-col items-center justify-center text-charcoal-400 shrink-0">
                  <ImageIcon className="w-6 h-6 mb-1" />
                  <span className="text-[9px]">100 × 100</span>
                </div>
              )}

              <div className="space-y-1.5 flex-grow">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={onImageChange}
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  className={`text-xs text-charcoal-600 dark:text-charcoal-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:text-white cursor-pointer ${
                    isEdit ? 'file:bg-amber-600 hover:file:bg-amber-700' : 'file:bg-forest hover:file:bg-forest-800'
                  }`}
                />
                <p className="text-[10px] text-charcoal-400">
                  {isEdit
                    ? 'Selecting a new file crops it to 100 × 100 pixels, compresses it, and removes the old image.'
                    : 'Accepts JPG, PNG, WebP (up to 5 MB). Server verifies image content, crops to 100 × 100 px, and compresses under 100 KB.'}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] text-charcoal-500 font-bold uppercase tracking-wider">
                    Or Pick Preset:
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectPreset('snake_plant')}
                    className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white dark:bg-night-800 border border-charcoal-200 dark:border-night-600 hover:border-forest text-forest dark:text-sage-300 cursor-pointer"
                  >
                    Snake Plant
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectPreset('monstera')}
                    className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white dark:bg-night-800 border border-charcoal-200 dark:border-night-600 hover:border-forest text-forest dark:text-sage-300 cursor-pointer"
                  >
                    Monstera
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-charcoal-100 dark:border-night-700">
            <Button variant="ghost" size="md" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              type="submit"
              icon={isEdit ? Edit2 : Plus}
              isLoading={submitting}
              disabled={submitting}
            >
              {isEdit ? 'Save Changes' : 'Publish Specimen'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
