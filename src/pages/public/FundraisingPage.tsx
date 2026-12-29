import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, ChevronLeft, ChevronRight, ExternalLink, FileText, LogIn, MapPin, MessageCircle, PhoneCall, Plus, QrCode, ShieldAlert, Trash2, Upload, UserPlus, Video, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, Textarea } from '@/src/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { StatusTag } from '@/src/components/common/StatusTag';
import { AutoHorizontalSlider } from '@/src/components/common/AutoHorizontalSlider';
import { CardGridSkeleton } from '@/src/components/common/SkeletonLoaders';
import { useAuth } from '@/src/context/AuthContext';
import { lbcApi, uploadFileToStorage, uploadImageWithFallback } from '@/src/services/api';
import { formatCurrencyNPR, formatDate, getTelHref, getVideoEmbedInfo, getWhatsAppUrl, isSafeHttpUrl, PRIMARY_PHONE, SECONDARY_PHONE } from '@/src/lib/utils';
import { beneficiaryApplicationSchema, donationFormSchema } from '@/src/lib/validation';
import type { BeneficiaryApplication, BeneficiaryMediaItem, OrganizationPaymentSettings, OrganizationQrItem } from '@/src/types/lbc';

export function FundraisingPage() {
  const { user, loading: authLoading } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const resolveTabFromUrl = (hash: string, params: URLSearchParams): 'donate' | 'beneficiaries' | 'apply' => {
    const tabParam = (params.get('tab') || '').toLowerCase();
    const h = (hash || '').toLowerCase();
    if (tabParam === 'apply' || h === '#beneficiary' || h === '#apply') return 'apply';
    if (tabParam === 'beneficiaries' || tabParam === 'cases' || h === '#cases' || params.get('support')) return 'beneficiaries';
    return 'donate';
  };
  const [activeTab, setActiveTab] = useState<'donate' | 'beneficiaries' | 'apply'>(() =>
    resolveTabFromUrl(location.hash, searchParams)
  );
  const [paymentSettings, setPaymentSettings] = useState<OrganizationPaymentSettings | null>(null);
  const [qrSlideIndex, setQrSlideIndex] = useState(0);
  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryApplication[]>([]);
  const [recentDonations, setRecentDonations] = useState<Array<{ id: string; donor_name: string; amount: number; payment_date: string; message?: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [orgReceiptUrl, setOrgReceiptUrl] = useState('');
  const [benMedDocUrl, setBenMedDocUrl] = useState('');
  const [benPhotoUrl, setBenPhotoUrl] = useState('');
  const [benPrivateQrUrl, setBenPrivateQrUrl] = useState('');
  const [benAdditionalPhotos, setBenAdditionalPhotos] = useState<BeneficiaryMediaItem[]>([]);
  const [benVideoUrl, setBenVideoUrl] = useState('');
  const [uploadingExtra, setUploadingExtra] = useState(false);
  const [supportTarget, setSupportTarget] = useState<BeneficiaryApplication | null>(null);
  const [supportReceiptUrl, setSupportReceiptUrl] = useState('');
  const [selectedProfile, setSelectedProfile] = useState<BeneficiaryApplication | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await lbcApi.getFundraising();
      setPaymentSettings(res.payment_settings);
      setBeneficiaries(res.beneficiaries);
      setRecentDonations(res.verified_donations);
      const supportId = searchParams.get('support');
      if (supportId) {
        const match = res.beneficiaries.find((b) => b.id === supportId);
        if (match) {
          setActiveTab('beneficiaries');
          setSupportTarget(match);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const nextTab = resolveTabFromUrl(location.hash, searchParams);
    setActiveTab(nextTab);
    if (nextTab === 'apply') {
      const timer = window.setTimeout(() => {
        const el = document.getElementById('beneficiary');
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY - 120;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        }
      }, 40);
      return () => window.clearTimeout(timer);
    }
  }, [location.hash, searchParams]);

  // Module 1: Org Donation Form
  const orgForm = useForm({
    resolver: zodResolver(donationFormSchema),
    defaultValues: {
      donor_name: '',
      phone: '',
      email: '',
      amount: 1000,
      transaction_reference: '',
      payment_date: new Date().toISOString().slice(0, 10),
      message: '',
    },
  });

  // Module 2: Beneficiary Application Form
  const benForm = useForm({
    resolver: zodResolver(beneficiaryApplicationSchema),
    defaultValues: {
      full_name: '',
      case_title: '',
      contact_number: '',
      email: '',
      province_id: '',
      district_id: '',
      municipality_id: '',
      address: '',
      reason_for_assistance: '',
      required_amount: 25000,
      detailed_description: '',
      bank_details: '',
    },
  });

  // Support Specific Beneficiary Modal Form
  const supportForm = useForm({
    resolver: zodResolver(donationFormSchema),
    defaultValues: {
      donor_name: '',
      phone: '',
      email: '',
      amount: 1000,
      transaction_reference: '',
      payment_date: new Date().toISOString().slice(0, 10),
      message: '',
    },
  });

  const handleUpload = async (
    file: File | undefined,
    bucket: string,
    setter: (url: string) => void,
    label: string
  ) => {
    if (!file) return;
    try {
      const url = await uploadFileToStorage(bucket, file);
      setter(url);
      toast.success(`${label} uploaded`);
    } catch (err: any) {
      toast.error(err.message || `Failed to upload ${label}`);
    }
  };

  const onOrgDonationSubmit = async (values: any) => {
    if (!user) {
      toast.error('Please sign in first before submitting a donation receipt.');
      return;
    }
    if (!orgReceiptUrl) {
      toast.error('Please upload your payment transaction receipt.');
      return;
    }
    try {
      await lbcApi.submitDonation({ ...values, receipt_url: orgReceiptUrl });
      toast.success('Donation receipt submitted for manual admin verification.');
      orgForm.reset();
      setOrgReceiptUrl('');
    } catch (err: any) {
      toast.error(err.message || 'Submission failed');
    }
  };

  const handleUploadExtraPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingExtra(true);
    try {
      const uploaded: BeneficiaryMediaItem[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadImageWithFallback('beneficiary-images', file);
        uploaded.push({
          url,
          name: file.name,
          caption: '',
        });
      }
      setBenAdditionalPhotos((prev) => [...prev, ...uploaded]);
      toast.success(`${uploaded.length} additional file${uploaded.length > 1 ? 's' : ''} uploaded`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload additional photo');
    } finally {
      setUploadingExtra(false);
    }
  };

  const onBeneficiaryAppSubmit = async (values: any) => {
    if (!benMedDocUrl) {
      toast.error('Please upload a supporting hospital or medical document.');
      return;
    }
    try {
      await lbcApi.submitBeneficiaryApplication({
        ...values,
        medical_document_url: benMedDocUrl,
        applicant_photo_url: benPhotoUrl,
        private_qr_url: benPrivateQrUrl,
        additional_photos: benAdditionalPhotos,
        video_url: benVideoUrl.trim() || undefined,
      });
      toast.success('Assistance application submitted securely. Medical records remain private for admin review.');
      benForm.reset();
      setBenMedDocUrl('');
      setBenPhotoUrl('');
      setBenPrivateQrUrl('');
      setBenAdditionalPhotos([]);
      setBenVideoUrl('');
    } catch (err: any) {
      toast.error(err.message || 'Application submission failed');
    }
  };

  const onSupportBeneficiarySubmit = async (values: any) => {
    if (!supportTarget) return;
    if (!supportReceiptUrl) {
      toast.error('Please upload your payment receipt for verification.');
      return;
    }
    try {
      await lbcApi.submitBeneficiaryDonation({
        ...values,
        beneficiary_id: supportTarget.id,
        receipt_url: supportReceiptUrl,
      });
      toast.success('Support pledge submitted! Collected progress updates once verified by admin.');
      supportForm.reset();
      setSupportReceiptUrl('');
      setSupportTarget(null);
    } catch (err: any) {
      toast.error(err.message || 'Submission failed');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#252525]">
            Fundraising & Humanitarian Assistance
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Manual QR-verified donations supporting LBC Nepal operations and verified medical beneficiary cases.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-gray-200/70 rounded-lg self-start">
          {[
            { id: 'donate', label: 'Donate to LBC Nepal' },
            { id: 'beneficiaries', label: 'Beneficiary Cases' },
            { id: 'apply', label: 'Apply for Assistance' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                const id = tab.id as 'donate' | 'beneficiaries' | 'apply';
                setActiveTab(id);
                setSearchParams({ tab: id }, { replace: true });
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tab.id ? 'bg-white text-[#252525] shadow-sm' : 'text-gray-600 hover:text-[#252525]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading && activeTab !== 'apply' ? (
        <CardGridSkeleton count={2} columnsClass="grid-cols-1 md:grid-cols-2" withImage />
      ) : (
        <>
          {/* MODULE 1: DONATE TO LBC NEPAL */}
          {activeTab === 'donate' && (() => {
            const qrItems: OrganizationQrItem[] =
              Array.isArray(paymentSettings?.qr_items) && paymentSettings.qr_items.length > 0
                ? paymentSettings.qr_items
                : [
                    {
                      id: 'qr-1',
                      label: paymentSettings?.bank_name || 'Official QR',
                      qr_code_url: paymentSettings?.qr_code_url || '',
                      bank_name: paymentSettings?.bank_name || '',
                      account_name: paymentSettings?.account_name || 'Laxmi Blood Connects',
                      account_number: paymentSettings?.account_number || '',
                      payment_instructions: paymentSettings?.payment_instructions || '',
                    },
                  ];
            const safeIdx = qrSlideIndex < qrItems.length ? qrSlideIndex : 0;
            const activeQr = qrItems[safeIdx];
            const hasMultipleQr = qrItems.length > 1;
            const goPrevQr = () => setQrSlideIndex((prev) => (prev - 1 + qrItems.length) % qrItems.length);
            const goNextQr = () => setQrSlideIndex((prev) => (prev + 1) % qrItems.length);

            return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 space-y-6">
                <Card>
                  <CardHeader className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle>Official Nepal&apos;s QR Code &amp; Bank Details</CardTitle>
                      {hasMultipleQr && (
                        <span className="text-[11px] font-bold text-[#B91C1C] bg-red-50 border border-red-200 px-2 py-0.5 rounded-md shrink-0 font-mono-num">
                          {safeIdx + 1} / {qrItems.length}
                        </span>
                      )}
                    </div>
                    {activeQr?.label && (
                      <p className="text-xs font-semibold text-[#B91C1C]">{activeQr.label}</p>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="relative rounded-xl border border-gray-200 bg-[#F8F9FA] p-4 sm:p-5 flex flex-col items-center text-center space-y-3">
                      {hasMultipleQr && (
                        <>
                          <button
                            type="button"
                            onClick={goPrevQr}
                            aria-label="Previous QR code"
                            className="absolute left-2 top-1/2 -translate-y-1/2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 border border-gray-300 text-[#1F242D] shadow-md hover:bg-[#B91C1C] hover:text-white hover:border-[#B91C1C] transition-colors cursor-pointer"
                          >
                            <ChevronLeft className="h-5 w-5" />
                          </button>
                          <button
                            type="button"
                            onClick={goNextQr}
                            aria-label="Next QR code"
                            className="absolute right-2 top-1/2 -translate-y-1/2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 border border-gray-300 text-[#1F242D] shadow-md hover:bg-[#B91C1C] hover:text-white hover:border-[#B91C1C] transition-colors cursor-pointer"
                          >
                            <ChevronRight className="h-5 w-5" />
                          </button>
                        </>
                      )}

                      {activeQr?.qr_code_url ? (
                        <img
                          key={activeQr.id || safeIdx}
                          src={activeQr.qr_code_url}
                          alt={activeQr.label || "Official LBC Nepal Payment QR Code"}
                          referrerPolicy="no-referrer"
                          className="w-full max-w-[300px] sm:max-w-[340px] max-h-[460px] min-h-[260px] object-contain rounded-xl bg-white p-2.5 border border-gray-200 shadow-xs"
                        />
                      ) : (
                        <div className="w-full max-w-[280px] min-h-[260px] rounded-xl border border-dashed border-gray-300 bg-white flex flex-col items-center justify-center p-6 text-gray-500">
                          <QrCode className="h-24 w-24 text-[#252525]" />
                          <span className="text-xs font-medium mt-3">
                            Scan Banking / Wallet QR or use Bank Details below
                          </span>
                        </div>
                      )}

                      {hasMultipleQr && (
                        <div className="flex items-center justify-center gap-1.5 pt-1">
                          {qrItems.map((item, idx) => (
                            <button
                              key={item.id || idx}
                              type="button"
                              onClick={() => setQrSlideIndex(idx)}
                              aria-label={`Show QR ${idx + 1}${item.label ? `: ${item.label}` : ''}`}
                              className={`h-2 rounded-full transition-all cursor-pointer ${
                                idx === safeIdx ? 'w-6 bg-[#B91C1C]' : 'w-2 bg-gray-300 hover:bg-gray-400'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2.5 text-sm border-t border-gray-100 pt-4">
                      {activeQr?.account_name && (
                        <p><span className="text-gray-500">Account Name:</span> <strong>{activeQr.account_name}</strong></p>
                      )}
                      {activeQr?.bank_name && (
                        <p><span className="text-gray-500">Bank / Wallet:</span> <strong>{activeQr.bank_name}</strong></p>
                      )}
                      {activeQr?.account_number && (
                        <p><span className="text-gray-500">Account No:</span> <strong className="font-mono-num">{activeQr.account_number}</strong></p>
                      )}
                      {(activeQr?.payment_instructions || paymentSettings?.payment_instructions) && (
                        <p className="text-xs text-gray-600 pt-2 leading-relaxed whitespace-pre-line">
                          {activeQr?.payment_instructions || paymentSettings?.payment_instructions}
                        </p>
                      )}
                    </div>

                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 flex items-start gap-2">
                      <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>
                        Manual Verification Policy: Transfers are never marked verified automatically. An LBC Nepal finance administrator verifies every uploaded receipt.
                      </span>
                    </div>

                    <div className="rounded-lg border border-gray-200 bg-white p-3.5 space-y-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Donation Support Desk
                      </p>
                      <div>
                        <p className="font-mono-num text-sm font-bold text-[#252525]">
                          Primary: {PRIMARY_PHONE}
                        </p>
                        <p className="font-mono-num text-xs text-gray-600">
                          Secondary: {SECONDARY_PHONE}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={getTelHref(PRIMARY_PHONE)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#D62828] px-3 py-2 text-xs font-bold text-white hover:bg-[#A4161A] transition-colors"
                        >
                          <PhoneCall className="h-3.5 w-3.5" />
                          Call Now
                        </a>
                        <a
                          href={getWhatsAppUrl(PRIMARY_PHONE, 'Hello Laxmi Blood Connects, I need assistance with a donation.')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {recentDonations.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Recent Verified Supporters</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {recentDonations.map((d) => (
                        <div key={d.id} className="flex items-center justify-between text-xs border-b border-gray-100 pb-2 last:border-0">
                          <div>
                            <p className="font-semibold text-[#252525]">{d.donor_name}</p>
                            <p className="text-gray-500">{formatDate(d.payment_date)}</p>
                          </div>
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-semibold text-emerald-700">
                            Verified
                          </span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}
              </div>

              <div className="lg:col-span-7">
                <Card>
                  <CardHeader>
                    <CardTitle>Submit Transaction Receipt for Verification</CardTitle>
                    <p className="text-xs text-gray-600 mt-1">{paymentSettings?.donation_purpose}</p>
                  </CardHeader>
                  <CardContent>
                    {authLoading ? (
                      <div className="py-12 text-center text-sm text-gray-500">Checking account status...</div>
                    ) : !user ? (
                      <div className="rounded-xl border border-red-200 bg-red-50/60 p-6 sm:p-8 text-center space-y-4">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#A4161A] shadow-xs border border-red-200">
                          <LogIn className="h-6 w-6" aria-hidden="true" />
                        </div>
                        <div className="space-y-1.5 max-w-md mx-auto">
                          <h3 className="font-display text-lg font-bold text-[#1F242D]">
                            Please Sign In First
                          </h3>
                          <p className="text-sm text-gray-600 leading-relaxed">
                            You must sign in to your LBC Nepal account before submitting a donation receipt. After signing in, you can submit your receipt and track verification in your dashboard.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                          <Button asChild>
                            <Link to="/login?next=%2Ffundraising%3Ftab%3Ddonate">
                              <LogIn className="h-4 w-4" />
                              Sign In
                            </Link>
                          </Button>
                          <Button asChild variant="outline">
                            <Link to="/register?next=%2Ffundraising%3Ftab%3Ddonate">
                              <UserPlus className="h-4 w-4" />
                              Create Account
                            </Link>
                          </Button>
                        </div>
                      </div>
                    ) : (
                    <form onSubmit={orgForm.handleSubmit(onOrgDonationSubmit)} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-700">Donor Name *</label>
                          <Input placeholder="Full name" {...orgForm.register('donor_name')} />
                          {orgForm.formState.errors.donor_name && <p className="mt-1 text-xs text-[#A4161A]">{String(orgForm.formState.errors.donor_name.message)}</p>}
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-700">Phone Number *</label>
                          <Input placeholder="+977-98..." {...orgForm.register('phone')} />
                          {orgForm.formState.errors.phone && <p className="mt-1 text-xs text-[#A4161A]">{String(orgForm.formState.errors.phone.message)}</p>}
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-700">Email (Optional)</label>
                          <Input type="email" placeholder="you@example.com" {...orgForm.register('email')} />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-700">Amount (NPR) *</label>
                          <Input type="number" min={10} {...orgForm.register('amount')} />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-700">Transaction Reference ID *</label>
                          <Input placeholder="Bank / Wallet Reference Code" {...orgForm.register('transaction_reference')} />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-700">Payment Date *</label>
                          <Input type="date" {...orgForm.register('payment_date')} />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">Upload Payment Receipt (Private Bucket) *</label>
                        <label className="flex h-12 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-4 text-xs text-gray-700 hover:bg-gray-50">
                          <Upload className="h-4 w-4 text-[#D62828]" />
                          <span>{orgReceiptUrl ? 'Receipt Uploaded Securely' : 'Select Receipt Image or PDF'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            className="hidden"
                            onChange={(e) => handleUpload(e.target.files?.[0], 'donation-receipts', setOrgReceiptUrl, 'Receipt')}
                          />
                        </label>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">Message (Optional)</label>
                        <Textarea placeholder="Dedication or campaign preference..." {...orgForm.register('message')} />
                      </div>

                      <div className="flex justify-end">
                        <Button type="submit" disabled={orgForm.formState.isSubmitting}>
                          {orgForm.formState.isSubmitting ? 'Submitting...' : 'Submit Receipt for Verification'}
                        </Button>
                      </div>
                    </form>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
            );
          })()}

          {/* MODULE 2: PUBLIC BENEFICIARY CASES */}
          {activeTab === 'beneficiaries' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-gray-600">
                  Click any approved beneficiary profile to view their complete story, uploaded documents, medical reports, and QR details.
                </p>
                <Button size="sm" variant="outline" onClick={() => setActiveTab('apply')}>
                  Apply for Financial Assistance
                </Button>
              </div>

              {beneficiaries.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center text-sm text-gray-600">
                    No approved beneficiary cases are currently listed.
                  </CardContent>
                </Card>
              ) : (
                <AutoHorizontalSlider
                  ariaLabel="Approved beneficiary cases slideshow"
                  speedPxPerSec={26}
                  resumeDelayMs={2200}
                  paused={Boolean(selectedProfile || supportTarget)}
                  gapClassName="gap-5"
                  hintText="Drag or swipe left/right to view approved cases • Click any card for full details"
                >
                  {beneficiaries.map((ben) => {
                    const reqAmt = Number(ben.required_amount || 0);
                    const colAmt = Number(ben.collected_amount || 0);
                    const remAmt = Math.max(0, reqAmt - colAmt);
                    const pct =
                      ben.status === 'completed'
                        ? 100
                        : reqAmt > 0
                          ? Math.min(100, Math.round((colAmt / reqAmt) * 100))
                          : 0;
                    const isFull = pct >= 100 || ben.status === 'completed';
                    const extraCount = Array.isArray(ben.additional_photos) ? ben.additional_photos.length : 0;
                    return (
                      <Card
                        key={ben.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedProfile(ben)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedProfile(ben);
                          }
                        }}
                        className="w-[310px] sm:w-[380px] shrink-0 rounded-xl overflow-hidden cursor-pointer transition-all hover:border-[#D62828]/50 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#D62828]/40 flex flex-col"
                      >
                        <CardContent className="pt-5 pb-5 space-y-4 flex-1 flex flex-col justify-between">
                          <div className="space-y-4">
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex items-center gap-3.5 min-w-0">
                                {ben.applicant_photo_url && isSafeHttpUrl(ben.applicant_photo_url) ? (
                                  <img
                                    src={ben.applicant_photo_url}
                                    alt={ben.public_display_name || ben.full_name}
                                    draggable={false}
                                    referrerPolicy="no-referrer"
                                    className="h-14 w-14 rounded-lg object-cover border border-gray-200 shrink-0 pointer-events-none"
                                  />
                                ) : (
                                  <div className="h-14 w-14 rounded-lg bg-red-50 border border-red-100 flex items-center justify-center font-display font-bold text-[#A4161A] shrink-0">
                                    {(ben.public_display_name || ben.full_name || 'B').slice(0, 2).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="text-xs font-medium text-gray-500 truncate">
                                    {ben.public_display_name || ben.full_name} · {ben.district_name || 'Nepal'}
                                  </p>
                                  <h2 className="font-display text-lg font-bold text-[#252525] line-clamp-1">
                                    {ben.case_title}
                                  </h2>
                                  {(extraCount > 0 || ben.video_url) && (
                                    <p className="text-[11px] text-[#026AA7] font-medium mt-0.5">
                                      {extraCount > 0 ? `${extraCount} extra photo${extraCount > 1 ? 's' : ''}` : ''}
                                      {extraCount > 0 && ben.video_url ? ' · ' : ''}
                                      {ben.video_url ? 'Video available' : ''}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <StatusTag status={ben.status} />
                            </div>

                            <p className="text-sm text-gray-600 line-clamp-2">{ben.detailed_description}</p>

                            {reqAmt > 0 && (
                              <div className="rounded-lg border border-gray-200 bg-gray-50/80 p-3 space-y-2">
                                <div className="flex items-center justify-between text-xs font-mono-num">
                                  <span className={`font-bold ${isFull ? 'text-emerald-700' : 'text-[#A4161A]'}`}>
                                    {isFull ? 'Goal 100% Fulfilled' : `${pct}% Funded`}
                                  </span>
                                  <span className="text-gray-600">
                                    Goal: <strong>{formatCurrencyNPR(reqAmt)}</strong>
                                  </span>
                                </div>
                                <div className="relative h-6 w-full rounded-md bg-gray-200/90 overflow-hidden border border-gray-300/60">
                                  <div
                                    className={`h-full transition-all duration-500 ${
                                      isFull
                                        ? 'bg-emerald-600'
                                        : pct >= 60
                                          ? 'bg-gradient-to-r from-[#D62828] via-amber-500 to-emerald-500'
                                          : 'bg-gradient-to-r from-[#A4161A] to-[#D62828]'
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                  <span
                                    className={`absolute inset-0 flex items-center justify-center text-[11px] font-bold font-mono-num ${
                                      pct >= 45 ? 'text-white drop-shadow-xs' : 'text-[#1F242D]'
                                    }`}
                                  >
                                    {formatCurrencyNPR(colAmt)} / {formatCurrencyNPR(reqAmt)}
                                  </span>
                                </div>
                                <div className="flex justify-between text-[11px] font-mono-num text-gray-600">
                                  <span>Collected: <strong className="text-emerald-700">{formatCurrencyNPR(colAmt)}</strong></span>
                                  <span>Remaining: <strong className="text-[#252525]">{formatCurrencyNPR(remAmt)}</strong></span>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100">
                            <span className="text-xs font-semibold text-[#026AA7]">
                              View details &amp; QR →
                            </span>
                            <Button
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSupportTarget(ben);
                              }}
                              disabled={isFull}
                            >
                              {isFull ? 'Goal Completed' : 'Support This Case'}
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </AutoHorizontalSlider>
              )}
            </div>
          )}

          {/* MODULE 2: APPLY FOR FINANCIAL ASSISTANCE */}
          {activeTab === 'apply' && (
            <Card id="beneficiary" className="scroll-mt-28 max-w-3xl mx-auto">
              <CardHeader>
                <CardTitle>Apply for Beneficiary Financial Assistance</CardTitle>
                <p className="text-xs text-gray-600 mt-1">
                  All medical reports, contact numbers, and payout details are stored in private access-controlled buckets for administrator verification only.
                </p>
              </CardHeader>
              <CardContent>
                {authLoading ? (
                  <div className="py-12 text-center text-sm text-gray-500">Checking account status...</div>
                ) : !user ? (
                  <div className="rounded-xl border border-red-200 bg-red-50/60 p-6 sm:p-8 text-center space-y-4">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#A4161A] shadow-xs border border-red-200">
                      <LogIn className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div className="space-y-1.5 max-w-md mx-auto">
                      <h3 className="font-display text-lg font-bold text-[#1F242D]">
                        Please Sign In First
                      </h3>
                      <p className="text-sm text-gray-600 leading-relaxed">
                        You need a free Laxmi Blood Connects account before submitting a beneficiary financial assistance application. After signing in, the application form will open right here.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <Button asChild>
                        <Link to="/login?next=%2Ffundraising%3Ftab%3Dapply">
                          <LogIn className="h-4 w-4" />
                          Sign In
                        </Link>
                      </Button>
                      <Button asChild variant="outline">
                        <Link to="/register?next=%2Ffundraising%3Ftab%3Dapply">
                          <UserPlus className="h-4 w-4" />
                          Create Account
                        </Link>
                      </Button>
                    </div>
                  </div>
                ) : (
                <form onSubmit={benForm.handleSubmit(onBeneficiaryAppSubmit)} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700">Applicant Full Name *</label>
                      <Input placeholder="Full legal name" {...benForm.register('full_name')} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700">Contact Number *</label>
                      <Input placeholder="+977-98..." {...benForm.register('contact_number')} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700">Email (Optional)</label>
                      <Input type="email" placeholder="you@example.com" {...benForm.register('email')} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-700">Required Amount (NPR) *</label>
                      <Input type="number" min={500} {...benForm.register('required_amount')} />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">Case Title *</label>
                    <Input placeholder="e.g., Thalassemia Transfusion Support" {...benForm.register('case_title')} />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">Reason for Assistance *</label>
                    <Input placeholder="Medical diagnosis or emergency treatment" {...benForm.register('reason_for_assistance')} />
                  </div>

                  <LocationSelector
                    provinceId={benForm.watch('province_id')}
                    districtId={benForm.watch('district_id')}
                    municipalityId={benForm.watch('municipality_id')}
                    onChange={(next) => {
                      benForm.setValue('province_id', next.provinceId, { shouldValidate: true });
                      benForm.setValue('district_id', next.districtId, { shouldValidate: true });
                      benForm.setValue('municipality_id', next.municipalityId, { shouldValidate: true });
                    }}
                  />

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">Full Address *</label>
                    <Input placeholder="Ward, Street, City" {...benForm.register('address')} />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">Detailed Case Description *</label>
                    <Textarea placeholder="Describe patient condition, hospital, and funding breakdown..." {...benForm.register('detailed_description')} />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">Bank / Payment Details (Private Admin Review) *</label>
                    <Textarea rows={2} placeholder="Bank Name, Account Holder, Account Number..." {...benForm.register('bank_details')} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <label className="flex h-12 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-700 hover:bg-gray-50">
                      <Upload className="h-4 w-4 text-[#D62828] shrink-0" />
                      <span className="truncate">{benMedDocUrl ? 'Medical Report Uploaded' : 'Medical Report (Private) *'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="hidden"
                        onChange={(e) => handleUpload(e.target.files?.[0], 'beneficiary-documents', setBenMedDocUrl, 'Medical document')}
                      />
                    </label>

                    <label className="flex h-12 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-700 hover:bg-gray-50">
                      <Upload className="h-4 w-4 text-[#D62828] shrink-0" />
                      <span className="truncate">{benPhotoUrl ? 'Photo Uploaded' : 'Applicant Photo (Optional)'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => handleUpload(e.target.files?.[0], 'beneficiary-images', setBenPhotoUrl, 'Applicant photo')}
                      />
                    </label>

                    <label className="flex h-12 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-700 hover:bg-gray-50">
                      <Upload className="h-4 w-4 text-[#D62828] shrink-0" />
                      <span className="truncate">{benPrivateQrUrl ? 'Private QR Uploaded' : 'Private QR (Optional)'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => handleUpload(e.target.files?.[0], 'beneficiary-documents', setBenPrivateQrUrl, 'Private QR')}
                      />
                    </label>
                  </div>

                  {/* Additional Unlimited Photos / Supporting Documents */}
                  <div className="rounded-xl border border-gray-200 bg-gray-50/80 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#252525]">
                          Additional Photos &amp; Documents (Optional — Add as many as needed)
                        </p>
                        <p className="text-[11px] text-gray-500">
                          Upload hospital bills, ward photos, prescriptions, or extra proof images.
                        </p>
                      </div>
                      <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D62828]/40 bg-white px-3 text-xs font-semibold text-[#A4161A] hover:bg-red-50 transition-colors">
                        <Plus className="h-4 w-4" />
                        <span>{uploadingExtra ? 'Uploading...' : 'Add More Photos'}</span>
                        <input
                          type="file"
                          multiple
                          accept="image/*,application/pdf"
                          className="hidden"
                          disabled={uploadingExtra}
                          onChange={(e) => {
                            const files = e.target.files;
                            void handleUploadExtraPhotos(files).finally(() => {
                              e.target.value = '';
                            });
                          }}
                        />
                      </label>
                    </div>

                    {benAdditionalPhotos.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {benAdditionalPhotos.map((item, idx) => {
                          const isPdf = /\.pdf(\?|$)/i.test(item.url);
                          return (
                            <div key={`${item.url}-${idx}`} className="rounded-lg border border-gray-200 bg-white p-2 space-y-2">
                              <div className="relative h-24 rounded-md overflow-hidden bg-gray-100 flex items-center justify-center">
                                {isPdf ? (
                                  <FileText className="h-8 w-8 text-[#D62828]" />
                                ) : (
                                  <img
                                    src={item.url}
                                    alt={item.caption || item.name || `Attachment ${idx + 1}`}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover"
                                  />
                                )}
                                <button
                                  type="button"
                                  aria-label="Remove attachment"
                                  onClick={() =>
                                    setBenAdditionalPhotos((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="absolute top-1 right-1 rounded-full bg-black/65 p-1 text-white hover:bg-[#D62828] cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                              <Input
                                className="h-7 text-[11px]"
                                placeholder="Caption (optional)"
                                value={item.caption || ''}
                                onChange={(e) =>
                                  setBenAdditionalPhotos((prev) =>
                                    prev.map((p, i) => (i === idx ? { ...p, caption: e.target.value } : p))
                                  )
                                }
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">
                      Video URL (Optional — YouTube, Vimeo, Facebook, or direct video link)
                    </label>
                    <Input
                      placeholder="https://youtube.com/watch?v=... (optional)"
                      value={benVideoUrl}
                      onChange={(e) => setBenVideoUrl(e.target.value)}
                    />
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button type="submit" disabled={benForm.formState.isSubmitting || uploadingExtra}>
                      {benForm.formState.isSubmitting ? 'Submitting...' : 'Submit Application for Review'}
                    </Button>
                  </div>
                </form>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Support Beneficiary Case Modal */}
      <Dialog open={Boolean(supportTarget)} onOpenChange={(open) => !open && setSupportTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Support Beneficiary Case</DialogTitle>
            <DialogDescription>
              {supportTarget?.case_title} — Transfer via LBC Nepal QR/Bank ({paymentSettings?.account_number}) and upload your receipt below.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={supportForm.handleSubmit(onSupportBeneficiarySubmit)} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input placeholder="Your Name *" {...supportForm.register('donor_name')} />
              <Input placeholder="Phone *" {...supportForm.register('phone')} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input type="number" min={10} placeholder="Amount (NPR) *" {...supportForm.register('amount')} />
              <Input placeholder="Transaction Reference *" {...supportForm.register('transaction_reference')} />
            </div>
            <Input type="date" {...supportForm.register('payment_date')} />

            <label className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-700 hover:bg-gray-50">
              {supportReceiptUrl ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Upload className="h-4 w-4 text-[#D62828]" />}
              <span>{supportReceiptUrl ? 'Receipt Uploaded' : 'Upload Payment Receipt *'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => handleUpload(e.target.files?.[0], 'donation-receipts', setSupportReceiptUrl, 'Receipt')}
              />
            </label>

            <Textarea rows={2} placeholder="Message of support (optional)" {...supportForm.register('message')} />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSupportTarget(null)}>Cancel</Button>
              <Button type="submit">Submit Support Receipt</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Public Beneficiary Profile Pop-Up Modal */}
      <Dialog open={Boolean(selectedProfile)} onOpenChange={(open) => !open && setSelectedProfile(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedProfile && (
            <>
              <DialogHeader>
                <div className="flex items-start gap-4 pr-6">
                  {selectedProfile.applicant_photo_url && isSafeHttpUrl(selectedProfile.applicant_photo_url) ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({
                          url: selectedProfile.applicant_photo_url!,
                          title: selectedProfile.public_display_name || selectedProfile.full_name,
                        })
                      }
                      className="shrink-0 cursor-zoom-in rounded-full focus:outline-none focus:ring-2 focus:ring-[#D62828]"
                    >
                      <img
                        src={selectedProfile.applicant_photo_url}
                        alt={selectedProfile.public_display_name || selectedProfile.full_name}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 rounded-full object-cover border-2 border-gray-200 hover:opacity-90 transition-opacity"
                      />
                    </button>
                  ) : (
                    <div className="h-16 w-16 rounded-full bg-red-50 border border-red-100 flex items-center justify-center font-display text-lg font-bold text-[#A4161A] shrink-0">
                      {(selectedProfile.public_display_name || selectedProfile.full_name || 'B').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <DialogTitle className="text-left">{selectedProfile.case_title}</DialogTitle>
                      <StatusTag status={selectedProfile.status} />
                    </div>
                    <DialogDescription className="text-left">
                      {selectedProfile.public_display_name || selectedProfile.full_name}
                      {selectedProfile.district_name ? ` · ${selectedProfile.district_name}` : ''}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-5 pt-2">
                {selectedProfile.address && (
                  <p className="flex items-start gap-2 text-xs text-gray-600">
                    <MapPin className="h-4 w-4 text-[#D62828] shrink-0 mt-0.5" />
                    <span>{selectedProfile.address}</span>
                  </p>
                )}

                {(() => {
                  const reqAmt = Number(selectedProfile.required_amount || 0);
                  const colAmt = Number(selectedProfile.collected_amount || 0);
                  const remAmt = Math.max(0, reqAmt - colAmt);
                  const pct =
                    selectedProfile.status === 'completed'
                      ? 100
                      : reqAmt > 0
                        ? Math.min(100, Math.round((colAmt / reqAmt) * 100))
                        : 0;
                  const isFull = pct >= 100 || selectedProfile.status === 'completed';
                  const barRows = [
                    { label: 'Required Goal', value: reqAmt, barPct: reqAmt > 0 ? 100 : 0, color: 'bg-gray-700' },
                    { label: 'Collected So Far', value: colAmt, barPct: pct, color: isFull ? 'bg-emerald-600' : 'bg-[#D62828]' },
                    { label: 'Remaining Needed', value: remAmt, barPct: reqAmt > 0 ? Math.min(100, Math.round((remAmt / reqAmt) * 100)) : 0, color: 'bg-amber-500' },
                  ];
                  return (
                    <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
                        <span className={`font-bold ${isFull ? 'text-emerald-700' : 'text-[#A4161A]'}`}>
                          {isFull ? 'Goal 100% Fulfilled' : `${pct}% of Goal Fulfilled`}
                        </span>
                        <span className="text-gray-600">
                          {formatCurrencyNPR(colAmt)} / {formatCurrencyNPR(reqAmt)}
                        </span>
                      </div>
                      <div className="relative h-6 w-full rounded-md bg-gray-200 overflow-hidden border border-gray-300/60">
                        <div
                          className={`h-full transition-all duration-500 ${
                            isFull
                              ? 'bg-emerald-600'
                              : pct >= 60
                                ? 'bg-gradient-to-r from-[#D62828] via-amber-500 to-emerald-500'
                                : 'bg-gradient-to-r from-[#A4161A] to-[#D62828]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                        <span
                          className={`absolute inset-0 flex items-center justify-center text-[11px] font-bold font-mono-num ${
                            pct >= 45 ? 'text-white drop-shadow-xs' : 'text-[#1F242D]'
                          }`}
                        >
                          {pct}%
                        </span>
                      </div>
                      {/* Visual Bar Graph Comparison */}
                      <div className="space-y-2 pt-2 border-t border-gray-200/80">
                        {barRows.map((row) => (
                          <div key={row.label} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                            <span className="col-span-4 text-gray-600 font-medium truncate">{row.label}</span>
                            <div className="col-span-5 h-2.5 rounded-sm bg-gray-200 overflow-hidden">
                              <div className={`h-full ${row.color} transition-all duration-500`} style={{ width: `${row.barPct}%` }} />
                            </div>
                            <span className="col-span-3 text-right font-mono-num font-semibold text-[#1F242D] truncate">
                              {formatCurrencyNPR(row.value)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Video Embed / Watch Link */}
                {(() => {
                  const vid = getVideoEmbedInfo(selectedProfile.video_url);
                  if (!vid) return null;
                  return (
                    <div className="space-y-2 border-t border-gray-100 pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 flex items-center gap-1.5">
                        <Video className="h-3.5 w-3.5 text-[#D62828]" />
                        Case Video
                      </p>
                      {vid.kind === 'iframe' ? (
                        <div className="aspect-video w-full overflow-hidden rounded-xl border border-gray-200 bg-black">
                          <iframe
                            src={vid.src}
                            title={`${selectedProfile.case_title} video`}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="h-full w-full"
                          />
                        </div>
                      ) : vid.kind === 'video' ? (
                        <video
                          controls
                          src={vid.src}
                          className="w-full max-h-80 rounded-xl border border-gray-200 bg-black"
                        />
                      ) : (
                        <a
                          href={vid.src}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-lg border border-[#D62828]/30 bg-red-50/70 px-4 py-2.5 text-xs font-semibold text-[#A4161A] hover:bg-red-100/70 transition-colors"
                        >
                          <Video className="h-4 w-4" />
                          <span>Watch Case Video</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  );
                })()}

                {selectedProfile.reason_for_assistance && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Reason for Assistance
                    </p>
                    <p className="text-sm font-semibold text-[#252525]">
                      {selectedProfile.reason_for_assistance}
                    </p>
                  </div>
                )}

                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Case Details
                  </p>
                  <p className="text-sm text-gray-700 whitespace-pre-line leading-relaxed">
                    {selectedProfile.detailed_description}
                  </p>
                </div>

                {selectedProfile.bank_details && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-900">
                      Bank / Payment Details
                    </p>
                    <p className="text-xs text-amber-950 whitespace-pre-line">
                      {selectedProfile.bank_details}
                    </p>
                  </div>
                )}

                {/* Uploaded Photos, Reports, QR & All Additional Photos */}
                {(() => {
                  const mediaList: Array<{ label: string; url?: string }> = [
                    { label: 'Applicant Photo', url: selectedProfile.applicant_photo_url },
                    { label: 'Medical Report / Document', url: selectedProfile.medical_document_url },
                    { label: 'Payment QR Code', url: selectedProfile.private_qr_url },
                    ...((selectedProfile.additional_photos || []).map((p, i) => ({
                      label: p.caption?.trim() || p.name?.trim() || `Additional Photo ${i + 1}`,
                      url: p.url,
                    }))),
                  ].filter((item) => item.url && isSafeHttpUrl(item.url));

                  if (mediaList.length === 0) return null;
                  return (
                    <div className="space-y-3 border-t border-gray-100 pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Uploaded Photos, Reports &amp; QR ({mediaList.length}) — Click any image to enlarge
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {mediaList.map((item, idx) => {
                          const isPdf = /\.pdf(\?|$)/i.test(item.url!);
                          return (
                            <div
                              key={`${item.label}-${idx}`}
                              className="rounded-xl border border-gray-200 bg-white overflow-hidden flex flex-col"
                            >
                              {isPdf ? (
                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="h-36 flex flex-col items-center justify-center gap-2 bg-gray-50 text-xs font-semibold text-[#026AA7] hover:bg-gray-100"
                                >
                                  <FileText className="h-8 w-8 text-[#D62828]" />
                                  <span>Open PDF Report</span>
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setLightboxImage({ url: item.url!, title: item.label })}
                                  className="h-36 w-full bg-gray-50 overflow-hidden cursor-zoom-in focus:outline-none"
                                >
                                  <img
                                    src={item.url}
                                    alt={item.label}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover hover:scale-105 transition-transform"
                                  />
                                </button>
                              )}
                              <div className="px-2.5 py-2 flex items-center justify-between gap-2 border-t border-gray-100">
                                <span className="text-[11px] font-medium text-gray-700 truncate">
                                  {item.label}
                                </span>
                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] font-semibold text-[#026AA7] hover:underline shrink-0"
                                >
                                  Open
                                </a>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
                  <div className="text-xs text-gray-600">
                    Questions? Call LBC Nepal Helpline:{' '}
                    <a href={getTelHref(PRIMARY_PHONE)} className="font-mono-num font-bold text-[#A4161A] hover:underline">
                      {PRIMARY_PHONE}
                    </a>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => setSelectedProfile(null)}>
                      Close
                    </Button>
                    <Button
                      disabled={selectedProfile.status === 'completed'}
                      onClick={() => {
                        const target = selectedProfile;
                        setSelectedProfile(null);
                        setSupportTarget(target);
                      }}
                    >
                      {selectedProfile.status === 'completed' ? 'Goal Completed' : 'Support This Case'}
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Full-Size Image Lightbox Viewer */}
      <Dialog open={Boolean(lightboxImage)} onOpenChange={(open) => !open && setLightboxImage(null)}>
        <DialogContent className="max-w-4xl p-2 bg-black/95 border-gray-800">
          {lightboxImage && (
            <div className="relative flex flex-col items-center">
              <div className="w-full flex items-center justify-between px-3 py-2 text-white">
                <span className="text-sm font-semibold">{lightboxImage.title}</span>
                <div className="flex items-center gap-3">
                  <a
                    href={lightboxImage.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-sky-300 hover:underline"
                  >
                    Open Original
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    aria-label="Close image preview"
                    onClick={() => setLightboxImage(null)}
                    className="rounded-full p-1 text-gray-300 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <img
                src={lightboxImage.url}
                alt={lightboxImage.title}
                referrerPolicy="no-referrer"
                className="max-h-[80vh] w-auto object-contain rounded-lg"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
