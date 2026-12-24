import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sprout,
  User,
  Mail,
  Phone,
  Lock,
  Store,
  MapPin,
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import { authService } from '../../services/authService';

export default function GardenerRegisterPage() {
  const [step, setStep] = useState(1);
  const [submittedApp, setSubmittedApp] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    shopName: '',
    shopDescription: '',
    shopAddress: '',
    city: '',
    shopPhone: '',
    supportingNotes: '',
  });

  const [pdfFile, setPdfFile] = useState(null);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');

  const handlePdfChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMessage('Verification document must be a valid PDF (.pdf) file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('Verification PDF must be 5 MB or smaller.');
      return;
    }
    setErrorMessage('');
    setPdfFile(file);
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMessage('Shop logo must be a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('Shop logo must be 5 MB or smaller.');
      return;
    }
    setErrorMessage('');
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const handleReviewStep = (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!formData.name.trim() || !formData.email.trim() || !formData.phone.trim() || !formData.password) {
      setErrorMessage('Please complete all required personal details.');
      return;
    }
    if (formData.password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }
    if (
      !formData.shopName.trim() ||
      !formData.shopDescription.trim() ||
      !formData.shopAddress.trim() ||
      !formData.city.trim() ||
      !formData.shopPhone.trim()
    ) {
      setErrorMessage('Please complete all required shop details.');
      return;
    }
    if (!pdfFile) {
      setErrorMessage('Please upload your shop verification document in PDF format.');
      return;
    }

    setStep(2);
  };

  const handleFinalSubmit = async () => {
    setErrorMessage('');
    setSubmitting(true);
    try {
      const payload = new FormData();
      Object.entries(formData).forEach(([key, val]) => {
        payload.append(key, typeof val === 'string' ? val.trim() : val);
      });
      payload.append('verificationDocument', pdfFile);
      if (logoFile) payload.append('shopLogo', logoFile);

      const { ok, data } = await authService.applyAsGardener(payload);
      if (!ok) throw new Error(data?.error || 'Failed to submit gardener application.');

      setSubmittedApp(data.application);
    } catch (err) {
      setErrorMessage(err.message);
      setStep(1);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedApp) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
        <Card padding="p-8" className="max-w-lg w-full text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-forest-900 dark:text-gray-100">Application Awaiting Review</h1>
            <p className="text-sm text-charcoal-700 dark:text-charcoal-300">
              Thank you, <span className="font-semibold">{submittedApp.name}</span>. Your application for{' '}
              <span className="font-semibold text-forest-800 dark:text-sage-300">{submittedApp.shopName}</span>{' '}
              is stored with status <span className="font-bold">Pending</span>.
            </p>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              An administrator will inspect your verification PDF before activating Gardener shop permissions. Once approved, you can sign in at the Login page.
            </p>
          </div>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link to="/"><Button variant="outline" size="md">Back to Home</Button></Link>
            <Link to="/login"><Button variant="primary" size="md">Go to Login</Button></Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-xl bg-forest dark:bg-forest-700 flex items-center justify-center text-white mx-auto shadow-sm">
          <Sprout className="w-6 h-6 text-sage" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100">
          Gardener & Shop Verification Application
        </h1>
        <p className="text-xs sm:text-sm text-charcoal-600 dark:text-charcoal-300 max-w-xl mx-auto">
          Apply to open your verified botanical shop and gardening service studio on Florva. Applications require administrator approval.
        </p>
      </div>

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-start gap-2.5 text-xs text-rose-900 dark:text-rose-200">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <p className="font-semibold">{errorMessage}</p>
        </div>
      )}

      <Card padding="p-6 sm:p-8">
        {step === 1 ? (
          <form onSubmit={handleReviewStep} className="space-y-6">
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-forest-900 dark:text-gray-100 border-b border-charcoal-200 dark:border-night-700 pb-2">
                1. Personal Information
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Full Name *</label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-charcoal-500 absolute left-3 top-2.5" />
                    <input type="text" required value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} placeholder="Applicant full name" className="w-full pl-8 pr-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Email Address *</label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-charcoal-500 absolute left-3 top-2.5" />
                    <input type="email" required value={formData.email} onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))} placeholder="gardener@example.com" className="w-full pl-8 pr-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Personal Phone *</label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-charcoal-500 absolute left-3 top-2.5" />
                    <input type="tel" required value={formData.phone} onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))} placeholder="+880 1700-000000" className="w-full pl-8 pr-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Password (min 6 chars) *</label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-charcoal-500 absolute left-3 top-2.5" />
                    <input type="password" required minLength={6} value={formData.password} onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))} placeholder="Create a secure password" className="w-full pl-8 pr-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100" />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-bold text-forest-900 dark:text-gray-100 border-b border-charcoal-200 dark:border-night-700 pb-2">
                2. Shop & Nursery Information
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Shop / Nursery Name *</label>
                  <div className="relative">
                    <Store className="w-3.5 h-3.5 text-charcoal-500 absolute left-3 top-2.5" />
                    <input type="text" required value={formData.shopName} onChange={(e) => setFormData((p) => ({ ...p, shopName: e.target.value }))} placeholder="e.g. GreenLeaf Urban Nursery" className="w-full pl-8 pr-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Shop Contact Number *</label>
                  <input type="tel" required value={formData.shopPhone} onChange={(e) => setFormData((p) => ({ ...p, shopPhone: e.target.value }))} placeholder="+880 1800-000000" className="w-full px-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">City / District *</label>
                  <input type="text" required value={formData.city} onChange={(e) => setFormData((p) => ({ ...p, city: e.target.value }))} placeholder="e.g. Dhaka" className="w-full px-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Shop Street Address *</label>
                  <div className="relative">
                    <MapPin className="w-3.5 h-3.5 text-charcoal-500 absolute left-3 top-2.5" />
                    <input type="text" required value={formData.shopAddress} onChange={(e) => setFormData((p) => ({ ...p, shopAddress: e.target.value }))} placeholder="Sector, Road, Area" className="w-full pl-8 pr-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Shop Description *</label>
                <textarea rows={3} required value={formData.shopDescription} onChange={(e) => setFormData((p) => ({ ...p, shopDescription: e.target.value }))} placeholder="Describe your plant specialties, nursery background, and gardening services..." className="w-full px-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100" />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200">Optional Shop Logo / Photo (JPG, PNG, WebP)</label>
                <div className="flex items-center gap-3">
                  {logoPreview && (
                    <div className="w-14 h-14 rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-700 shrink-0">
                      <ProductImage src={logoPreview} alt="Shop Logo Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-offwhite-100 dark:bg-night-900 text-xs font-semibold text-charcoal-800 dark:text-gray-200 hover:border-forest cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{logoFile ? logoFile.name : 'Upload Shop Logo (Optional)'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleLogoChange} />
                  </label>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-bold text-forest-900 dark:text-gray-100 border-b border-charcoal-200 dark:border-night-700 pb-2">
                3. Verification Document (PDF Required)
              </h2>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200">Shop Verification Document (.pdf up to 5 MB) *</label>
                <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-dashed border-forest/50 dark:border-sage-500/50 bg-forest-50/50 dark:bg-night-900 text-xs font-semibold text-forest-900 dark:text-sage-300 cursor-pointer">
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>{pdfFile ? `${pdfFile.name} (${(pdfFile.size / 1024).toFixed(1)} KB)` : 'Select Verification PDF Document'}</span>
                  <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={handlePdfChange} />
                </label>
              </div>
              <div>
                <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1">Additional Supporting Information (Optional)</label>
                <textarea rows={2} value={formData.supportingNotes} onChange={(e) => setFormData((p) => ({ ...p, supportingNotes: e.target.value }))} placeholder="Trade license reference, horticulture certifications, or years in business..." className="w-full px-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-charcoal-200 dark:border-night-700">
              <Link to="/register" className="text-xs font-semibold text-forest-700 dark:text-sage-300 hover:underline">
                Register as a Customer instead
              </Link>
              <Button type="submit" variant="primary" size="md" icon={ArrowRight}>Review Application</Button>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="border-b border-charcoal-200 dark:border-night-700 pb-3">
              <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">Review Your Gardener Application</h2>
              <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
                Confirm your personal, shop, and verification details before submitting to Florva Administration.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-1.5">
                <p className="font-bold text-forest-900 dark:text-sage-300">Applicant Info</p>
                <p><span className="font-semibold">Name:</span> {formData.name}</p>
                <p><span className="font-semibold">Email:</span> {formData.email}</p>
                <p><span className="font-semibold">Phone:</span> {formData.phone}</p>
              </div>
              <div className="p-4 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-1.5">
                <p className="font-bold text-forest-900 dark:text-sage-300">Shop Info</p>
                <p><span className="font-semibold">Shop Name:</span> {formData.shopName}</p>
                <p><span className="font-semibold">Location:</span> {formData.shopAddress}, {formData.city}</p>
                <p><span className="font-semibold">Shop Phone:</span> {formData.shopPhone}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 text-xs space-y-1.5">
              <p className="font-bold text-forest-900 dark:text-sage-300">Verification File</p>
              <p><span className="font-semibold">PDF Document:</span> {pdfFile?.name}</p>
              {logoFile && <p><span className="font-semibold">Shop Logo:</span> {logoFile.name}</p>}
              {formData.supportingNotes && <p><span className="font-semibold">Notes:</span> {formData.supportingNotes}</p>}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-charcoal-200 dark:border-night-700">
              <Button type="button" variant="outline" size="md" icon={ArrowLeft} onClick={() => setStep(1)}>Edit Details</Button>
              <Button type="button" variant="primary" size="md" isLoading={submitting} onClick={handleFinalSubmit}>Submit Application</Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
