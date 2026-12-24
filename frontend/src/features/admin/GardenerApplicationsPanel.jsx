import React, { useState, useEffect, useCallback } from 'react';
import {
  UserCheck,
  FileText,
  CheckCircle2,
  XCircle,
  Eye,
  RefreshCw,
  AlertTriangle,
  MapPin,
  Store,
  X,
} from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import { useAuth } from '../../context/AuthContext';
import { adminService } from '../../services/adminService';

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
];

export default function GardenerApplicationsPanel({ onUpdated }) {
  const { token, showToast } = useAuth();
  const [applications, setApplications] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detailApp, setDetailApp] = useState(null);
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [busyId, setBusyId] = useState(null);

  const fetchApplications = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const { ok, data } = await adminService.getGardenerApplications({}, token);
      if (!ok) throw new Error(data?.error || 'Failed to load gardener applications');
      setApplications(data.applications || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const filteredApps =
    filter === 'all'
      ? applications
      : applications.filter((a) => a.gardenerStatus === filter);

  const handleOpenPdf = async (app) => {
    try {
      const blob = await adminService.fetchApplicationDocumentBlob(app._id, token);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReviewSubmit = async () => {
    if (!reviewModal) return;
    setBusyId(reviewModal.app._id);
    try {
      const { ok, data } = await adminService.reviewGardenerApplication(
        reviewModal.app._id,
        {
          decision: reviewModal.decision,
          reviewNotes: reviewNotes.trim(),
        },
        token
      );
      if (!ok) throw new Error(data?.error || 'Failed to record review decision');

      showToast(data.message || `Application ${reviewModal.decision}.`, 'success');
      setReviewModal(null);
      setReviewNotes('');
      await fetchApplications();
      onUpdated?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const statusBadge = (status) => {
    if (status === 'approved') return 'success';
    if (status === 'rejected') return 'danger';
    return 'warning';
  };

  return (
    <>
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-charcoal-200 dark:border-night-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-forest-900 dark:text-gray-100 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-forest-700 dark:text-sage-400" />
              <span>Gardener Shop Applications ({applications.length})</span>
            </h2>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              Review shop details, inspect verification PDFs securely, and approve or reject gardener applicants.
            </p>
          </div>
          <Button variant="outline" size="sm" icon={RefreshCw} onClick={fetchApplications} isLoading={loading}>
            Refresh
          </Button>
        </div>

        <div className="px-5 py-3 bg-offwhite-100/70 dark:bg-night-900/50 border-b border-charcoal-200 dark:border-night-700 flex flex-wrap gap-2">
          {STATUS_FILTERS.map((f) => {
            const count =
              f.key === 'all'
                ? applications.length
                : applications.filter((a) => a.gardenerStatus === f.key).length;
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  active
                    ? 'bg-forest text-white dark:bg-sage dark:text-night-950'
                    : 'bg-white dark:bg-night-800 text-charcoal-700 dark:text-charcoal-200 border border-charcoal-200 dark:border-night-700'
                }`}
              >
                {f.label} ({count})
              </button>
            );
          })}
        </div>

        {error && (
          <div className="m-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading && applications.length === 0 ? (
          <div className="p-8 text-center text-xs text-charcoal-600 dark:text-charcoal-400">
            Loading gardener applications...
          </div>
        ) : filteredApps.length === 0 ? (
          <div className="p-10 text-center text-xs text-charcoal-600 dark:text-charcoal-400">
            No {filter === 'all' ? '' : filter} gardener applications found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-offwhite-100 dark:bg-night-900 text-charcoal-700 dark:text-charcoal-300 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-semibold">Applicant</th>
                  <th className="px-3 py-3 font-semibold">Shop & Location</th>
                  <th className="px-3 py-3 font-semibold">Submitted</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-200 dark:divide-night-700">
                {filteredApps.map((app) => (
                  <tr key={app._id} className="hover:bg-offwhite-100/60 dark:hover:bg-night-900/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-charcoal-900 dark:text-gray-100">{app.name}</div>
                      <div className="text-[11px] text-charcoal-600 dark:text-charcoal-400">{app.email}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-forest-900 dark:text-sage-300 flex items-center gap-1">
                        <Store className="w-3.5 h-3.5 shrink-0" />
                        <span>{app.shopInfo?.shopName || app.specialty || 'Legacy Gardener'}</span>
                      </div>
                      {(app.shopInfo?.city || app.shopInfo?.shopAddress) && (
                        <div className="text-[11px] text-charcoal-600 dark:text-charcoal-400 flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>
                            {[app.shopInfo?.shopAddress, app.shopInfo?.city].filter(Boolean).join(', ')}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-charcoal-600 dark:text-charcoal-400">
                      {new Date(app.verification?.submittedAt || app.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={statusBadge(app.gardenerStatus)} size="sm" className="capitalize">
                        {app.gardenerStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button variant="ghost" size="sm" icon={Eye} onClick={() => setDetailApp(app)}>
                          Details
                        </Button>
                        {app.verification?.hasVerificationDocument && (
                          <Button variant="outline" size="sm" icon={FileText} onClick={() => handleOpenPdf(app)}>
                            PDF
                          </Button>
                        )}
                        {app.gardenerStatus !== 'approved' && (
                          <Button
                            variant="primary"
                            size="sm"
                            icon={CheckCircle2}
                            onClick={() => {
                              setReviewNotes('');
                              setReviewModal({
                                app,
                                decision: 'approved',
                                title: `Approve ${app.shopInfo?.shopName || app.name}?`,
                              });
                            }}
                          >
                            Approve
                          </Button>
                        )}
                        {app.gardenerStatus !== 'rejected' && (
                          <Button
                            variant="danger"
                            size="sm"
                            icon={XCircle}
                            onClick={() => {
                              setReviewNotes('');
                              setReviewModal({
                                app,
                                decision: 'rejected',
                                title: `Reject ${app.shopInfo?.shopName || app.name}?`,
                              });
                            }}
                          >
                            Reject
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {detailApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <Card padding="p-6" className="w-full max-w-lg space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                {detailApp.shopInfo?.shopLogo && (
                  <div className="w-12 h-12 rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-700 shrink-0">
                    <ProductImage src={detailApp.shopInfo.shopLogo} alt="Shop Logo" className="w-full h-full object-cover" />
                  </div>
                )}
                <div>
                  <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
                    {detailApp.shopInfo?.shopName || detailApp.name}
                  </h3>
                  <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
                    {detailApp.name} • {detailApp.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailApp(null)}
                className="p-1 rounded-lg text-charcoal-500 hover:bg-offwhite-200 dark:hover:bg-night-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-charcoal-700 dark:text-charcoal-300">
              <p><span className="font-semibold">Personal Phone:</span> {detailApp.phone || 'N/A'}</p>
              <p><span className="font-semibold">Shop Phone:</span> {detailApp.shopInfo?.shopPhone || 'N/A'}</p>
              <p><span className="font-semibold">Location:</span> {[detailApp.shopInfo?.shopAddress, detailApp.shopInfo?.city].filter(Boolean).join(', ') || 'N/A'}</p>
              {detailApp.shopInfo?.shopDescription && (
                <p><span className="font-semibold">Description:</span> {detailApp.shopInfo.shopDescription}</p>
              )}
              {detailApp.verification?.supportingNotes && (
                <p><span className="font-semibold">Supporting Notes:</span> {detailApp.verification.supportingNotes}</p>
              )}
              {detailApp.verification?.reviewNotes && (
                <p><span className="font-semibold">Admin Review Notes:</span> {detailApp.verification.reviewNotes}</p>
              )}
            </div>

            {detailApp.verification?.hasVerificationDocument && (
              <div className="pt-2 border-t border-charcoal-200 dark:border-night-700 flex justify-end">
                <Button variant="outline" size="sm" icon={FileText} onClick={() => handleOpenPdf(detailApp)}>
                  Open Verification PDF
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}

      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <Card padding="p-6" className="w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">{reviewModal.title}</h3>
            <p className="text-xs text-charcoal-700 dark:text-charcoal-300">
              {reviewModal.decision === 'approved'
                ? 'Approving grants this user full Gardener shop permissions to list products and manage gardening services.'
                : 'Rejecting blocks this applicant from signing into any Gardener workspace.'}
            </p>
            <div>
              <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">
                Review Notes (Optional)
              </label>
              <input
                type="text"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="e.g. Trade license PDF verified / Missing license details"
                className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setReviewModal(null)}>Cancel</Button>
              <Button
                variant={reviewModal.decision === 'rejected' ? 'danger' : 'primary'}
                size="sm"
                isLoading={busyId === reviewModal.app._id}
                onClick={handleReviewSubmit}
              >
                Confirm {reviewModal.decision === 'approved' ? 'Approval' : 'Rejection'}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
