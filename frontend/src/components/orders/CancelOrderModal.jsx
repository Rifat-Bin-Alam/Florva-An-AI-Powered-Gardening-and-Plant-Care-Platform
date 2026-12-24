import React, { useState, useEffect } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';

export const CUSTOMER_CANCELLATION_REASONS = [
  'Ordered by mistake',
  'Changed my mind',
  'Found a better alternative',
  'Delivery takes too long',
  'Product/order no longer needed',
  'Other',
];

export default function CancelOrderModal({
  isOpen,
  order,
  submitting = false,
  onClose,
  onConfirm,
}) {
  const [selectedReason, setSelectedReason] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedReason('');
      setCustomReason('');
      setValidationError('');
    }
  }, [isOpen, order?._id]);

  if (!isOpen || !order) return null;

  const isOther = selectedReason === 'Other';
  const trimmedCustom = customReason.trim();
  const isCustomValid = !isOther || (trimmedCustom.length >= 3 && trimmedCustom.length <= 500);
  const canSubmit = Boolean(selectedReason) && isCustomValid && !submitting;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedReason) {
      setValidationError('Please select a cancellation reason.');
      return;
    }
    if (isOther && trimmedCustom.length < 3) {
      setValidationError('Please enter a brief explanation (at least 3 characters).');
      return;
    }
    setValidationError('');
    onConfirm({
      reason: selectedReason,
      customReason: isOther ? trimmedCustom : '',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-order-modal-title"
    >
      <Card
        padding="p-6"
        className="w-full max-w-md space-y-4 shadow-2xl border border-charcoal-200 dark:border-night-700"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="cancel-order-modal-title"
              className="text-base font-bold text-forest-900 dark:text-gray-100"
            >
              Cancel Pending Order?
            </h3>
            <p className="text-xs font-mono text-charcoal-600 dark:text-charcoal-400 mt-0.5">
              {order.orderNumber} • ৳{Number(order.totalAmount).toLocaleString()} BDT
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1 rounded-lg text-charcoal-500 hover:bg-offwhite-200 dark:hover:bg-night-700 cursor-pointer disabled:opacity-50"
            aria-label="Close cancellation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-charcoal-700 dark:text-charcoal-300 leading-relaxed">
          Please tell us why you are cancelling this order. Reserved stock will be restored once,
          and your original invoice will remain available for your records.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
              Cancellation Reason *
            </legend>
            {CUSTOMER_CANCELLATION_REASONS.map((reason) => {
              const checked = selectedReason === reason;
              return (
                <label
                  key={reason}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-100 font-semibold'
                      : 'bg-offwhite-100 dark:bg-night-900 border-charcoal-200 dark:border-night-700 text-charcoal-800 dark:text-gray-200 hover:border-charcoal-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="cancellationReason"
                    value={reason}
                    checked={checked}
                    onChange={() => {
                      setSelectedReason(reason);
                      setValidationError('');
                    }}
                    className="accent-rose-600"
                  />
                  <span>{reason}</span>
                </label>
              );
            })}
          </fieldset>

          {isOther && (
            <div className="space-y-1.5">
              <label
                htmlFor="custom-cancel-reason"
                className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200"
              >
                Please explain why *
              </label>
              <textarea
                id="custom-cancel-reason"
                rows={3}
                maxLength={500}
                required
                value={customReason}
                onChange={(e) => {
                  setCustomReason(e.target.value);
                  if (validationError) setValidationError('');
                }}
                placeholder="Tell us more about why you need to cancel..."
                className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              />
              <div className="flex justify-between text-[11px] text-charcoal-500 dark:text-charcoal-400">
                <span>Minimum 3 characters required</span>
                <span>{trimmedCustom.length}/500</span>
              </div>
            </div>
          )}

          {validationError && (
            <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-charcoal-100 dark:border-night-700">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={submitting}
            >
              Keep Order
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              isLoading={submitting}
              disabled={!canSubmit}
            >
              Confirm Cancellation
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
