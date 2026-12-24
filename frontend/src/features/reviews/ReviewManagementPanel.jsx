import React, { useState, useEffect, useCallback } from 'react';
import {
  MessageSquare,
  Search,
  RefreshCw,
  Send,
  ShieldAlert,
  EyeOff,
  Eye,
  Trash2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import StarRating from '../../components/common/StarRating';
import ProductImage from '../../components/cards/ProductImage';
import { useAuth } from '../../context/AuthContext';
import { reviewService } from '../../services/reviewService';

export default function ReviewManagementPanel({ role = 'gardener', products = [] }) {
  const { token, showToast } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const [productFilter, setProductFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('');

  const [replyDrafts, setReplyDrafts] = useState({});
  const [busyId, setBusyId] = useState(null);

  const [modModal, setModModal] = useState(null);
  const [modReason, setModReason] = useState('');

  const fetchReviews = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const params = { page: String(page), limit: '10' };
      if (productFilter !== 'all') params.productId = productFilter;
      if (ratingFilter !== 'all') params.rating = ratingFilter;
      if (searchInput.trim()) params.search = searchInput.trim();

      const { ok, data } = await reviewService.getManageReviews(params, token);
      if (!ok) throw new Error(data?.error || 'Failed to load reviews');

      setReviews(data.reviews || []);
      setPagination(data.pagination || { total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, page, productFilter, ratingFilter, searchInput]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleReplySubmit = async (reviewId) => {
    const comment = (replyDrafts[reviewId] || '').trim();
    if (comment.length < 2) {
      showToast('Please enter a reply of at least 2 characters.', 'error');
      return;
    }

    setBusyId(reviewId);
    try {
      const { ok, data } = await reviewService.replyToReview(reviewId, comment, token);
      if (!ok) throw new Error(data?.error || 'Failed to submit reply');

      showToast('Official gardener reply published.', 'success');
      setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
      await fetchReviews();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleModerate = async () => {
    if (!modModal) return;
    setBusyId(modModal.review._id);
    try {
      const { ok, data } = await reviewService.moderateReview(
        modModal.review._id,
        { action: modModal.action, reason: modReason.trim() },
        token
      );
      if (!ok) throw new Error(data?.error || 'Moderation failed');

      showToast(data.message || 'Moderation action recorded.', 'success');
      setModModal(null);
      setModReason('');
      await fetchReviews();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card padding="p-5" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-forest-900 dark:text-gray-100 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-forest-700 dark:text-sage-400" />
              <span>
                {role === 'admin'
                  ? `Platform Review Moderation (${pagination.total || 0})`
                  : `Customer Reviews & Official Replies (${pagination.total || 0})`}
              </span>
            </h2>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              {role === 'admin'
                ? 'Audit customer reviews and gardener replies. All moderation actions are logged.'
                : 'Read verified customer feedback and submit one permanent official reply per review.'}
            </p>
          </div>
          <Button variant="outline" size="sm" icon={RefreshCw} onClick={fetchReviews} isLoading={loading}>
            Refresh
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setPage(1);
                setSearchInput(e.target.value);
              }}
              placeholder="Search review text..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest/40"
            />
          </div>

          <select
            value={productFilter}
            onChange={(e) => {
              setPage(1);
              setProductFilter(e.target.value);
            }}
            className="rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
          >
            <option value="all">All Products</option>
            {products.map((p) => (
              <option key={p._id} value={p._id}>{p.name}</option>
            ))}
          </select>

          <select
            value={ratingFilter}
            onChange={(e) => {
              setPage(1);
              setRatingFilter(e.target.value);
            }}
            className="rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
          >
            <option value="all">All Star Ratings</option>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={String(r)}>{r} Stars</option>
            ))}
          </select>
        </div>
      </Card>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && reviews.length === 0 ? (
        <Card padding="p-8" className="text-center text-xs text-charcoal-600 dark:text-charcoal-400">
          Loading customer reviews...
        </Card>
      ) : reviews.length === 0 ? (
        <Card padding="p-10" className="text-center space-y-2">
          <MessageSquare className="w-8 h-8 text-charcoal-400 dark:text-night-500 mx-auto" />
          <p className="text-sm font-semibold text-forest-900 dark:text-gray-100">No matching reviews found</p>
          <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
            Customer reviews will appear here after orders are delivered and reviewed.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => {
            const hasReply = Boolean(rev.gardenerReply && rev.gardenerReply.comment);
            return (
              <Card key={rev._id} padding="p-5" className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {rev.product?.image && (
                      <div className="w-11 h-11 rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-700 shrink-0">
                        <ProductImage src={rev.product.image} alt={rev.product.name} className="w-11 h-11 object-cover" />
                      </div>
                    )}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-forest-900 dark:text-gray-100">
                          {rev.product?.name || 'Product'}
                        </span>
                        <StarRating value={rev.rating} size="sm" />
                        {rev.isHidden && <Badge variant="danger" size="sm">Hidden by Moderation</Badge>}
                      </div>
                      <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
                        By <span className="font-semibold text-charcoal-800 dark:text-gray-200">{rev.customer?.name || 'Customer'}</span> •{' '}
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  {role === 'admin' && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {rev.isHidden ? (
                        <Button
                          variant="outline"
                          size="sm"
                          icon={Eye}
                          onClick={() => setModModal({ review: rev, action: 'restore', title: 'Restore Review?' })}
                        >
                          Restore
                        </Button>
                      ) : (
                        <Button
                          variant="danger"
                          size="sm"
                          icon={EyeOff}
                          onClick={() => setModModal({ review: rev, action: 'hide', title: 'Hide Review from Public?' })}
                        >
                          Hide
                        </Button>
                      )}
                      {hasReply && (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          className="text-rose-700 dark:text-rose-400"
                          onClick={() => setModModal({ review: rev, action: 'remove_reply', title: 'Remove Gardener Reply?' })}
                        >
                          Remove Reply
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {rev.title && (
                  <h3 className="text-sm font-bold text-charcoal-900 dark:text-gray-100">{rev.title}</h3>
                )}
                <p className="text-xs text-charcoal-700 dark:text-charcoal-300 leading-relaxed">{rev.comment}</p>

                {hasReply ? (
                  <div className="p-3.5 rounded-xl bg-forest-50 dark:bg-night-900 border border-forest-200 dark:border-night-700 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-forest-900 dark:text-sage-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Official Gardener Reply — {rev.gardenerReply.gardener?.name || 'Florva Horticulturist'}
                      </span>
                      <span className="text-[11px] text-charcoal-600 dark:text-charcoal-400">
                        {new Date(rev.gardenerReply.repliedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs text-charcoal-800 dark:text-gray-200">{rev.gardenerReply.comment}</p>
                  </div>
                ) : (
                  role === 'gardener' &&
                  !rev.isHidden && (
                    <div className="pt-2 border-t border-charcoal-200 dark:border-night-700 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        maxLength={1000}
                        value={replyDrafts[rev._id] || ''}
                        onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [rev._id]: e.target.value }))}
                        placeholder="Write a permanent official gardener reply..."
                        className="flex-1 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest/40"
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        icon={Send}
                        isLoading={busyId === rev._id}
                        disabled={busyId === rev._id}
                        onClick={() => handleReplySubmit(rev._id)}
                      >
                        Post Reply
                      </Button>
                    </div>
                  )
                )}

                {role === 'admin' && rev.moderationLogs?.length > 0 && (
                  <div className="pt-2 border-t border-charcoal-200 dark:border-night-700 text-[11px] text-charcoal-600 dark:text-charcoal-400 space-y-1">
                    <span className="font-semibold flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                      Moderation Audit Log:
                    </span>
                    {rev.moderationLogs.map((log, i) => (
                      <div key={i} className="pl-5">
                        <span className="font-mono uppercase">{log.action}</span> by{' '}
                        {log.moderatedBy?.name || 'Admin'} on {new Date(log.moderatedAt).toLocaleString()}
                        {log.reason ? ` — "${log.reason}"` : ''}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-charcoal-600 dark:text-charcoal-400">
                Page {page} of {pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {modModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <Card padding="p-6" className="w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">{modModal.title}</h3>
            <p className="text-xs text-charcoal-700 dark:text-charcoal-300">
              This action will be recorded permanently in the review moderation audit log.
            </p>
            <input
              type="text"
              value={modReason}
              onChange={(e) => setModReason(e.target.value)}
              placeholder="Moderation reason (e.g. off-topic / spam)..."
              className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setModModal(null)}>Cancel</Button>
              <Button variant="danger" size="sm" isLoading={busyId === modModal.review._id} onClick={handleModerate}>
                Confirm Action
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
