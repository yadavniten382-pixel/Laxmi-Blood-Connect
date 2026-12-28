import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Phone, PhoneCall, Mail, MapPin, ShieldCheck, Search, AlertCircle, CalendarClock, ChevronDown, Upload, X, CheckCircle2, MessageCircle, Camera, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { StatusTag } from '@/src/components/common/StatusTag';
import { useAuth } from '@/src/context/AuthContext';
import { lbcApi, uploadFileToStorage } from '@/src/services/api';
import { BLOOD_COMPONENTS, BLOOD_GROUPS, formatDate, getDonorEligibilityInfo, getTelHref, getWhatsAppUrl, HOSPITAL_DEPARTMENTS, MEDICAL_ELIGIBILITY_NOTE, PRIMARY_PHONE, SECONDARY_PHONE } from '@/src/lib/utils';
import { bloodRequestSchema } from '@/src/lib/validation';
import type { BloodRequestSummary, Donor } from '@/src/types/lbc';

export function DonorDirectoryPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [donors, setDonors] = useState<Donor[]>([]);
  const [requestSummary, setRequestSummary] = useState<BloodRequestSummary>({
    pending: 0,
    verified: 0,
    open_pending: 0,
    fulfilled: 0,
    cancelled: 0,
    total_handled: 0,
  });
  const [loading, setLoading] = useState(true);
  const [selectedDonor, setSelectedDonor] = useState<Donor | null>(null);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [slipPhotoUrl, setSlipPhotoUrl] = useState('');
  const [slipPreviewUrl, setSlipPreviewUrl] = useState('');
  const [slipIsPdf, setSlipIsPdf] = useState(false);
  const [slipFileName, setSlipFileName] = useState('');
  const [uploadingSlip, setUploadingSlip] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [departmentOpen, setDepartmentOpen] = useState(false);
  const [submittedConfirmation, setSubmittedConfirmation] = useState<{
    patientName: string;
    bloodGroup: string;
    bloodComponent?: string;
    hospitalName: string;
  } | null>(null);

  const [filters, setFilters] = useState({
    blood_group: searchParams.get('blood_group') || '',
    province_id: '',
    district_id: '',
    municipality_id: '',
    availability: '',
    q: searchParams.get('q') || '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [donRes, reqRes] = await Promise.all([
        lbcApi.getDonors(filters),
        lbcApi.getPublicBloodRequests(),
      ]);
      setDonors(donRes.donors);
      if (reqRes.summary) setRequestSummary(reqRes.summary);
      const targetId = searchParams.get('donor');
      if (targetId) {
        const match = donRes.donors.find((d) => d.id === targetId);
        if (match) {
          setSelectedDonor(match);
          setRequestModalOpen(true);
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load donor directory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.blood_group, filters.province_id, filters.district_id, filters.municipality_id, filters.availability]);

  const keywordNeedle = filters.q.trim().toLowerCase();
  const visibleDonors = keywordNeedle
    ? donors.filter((d) => {
        const terms = keywordNeedle.split(/\s+/).filter(Boolean);
        const haystack = [
          d.full_name,
          d.blood_group,
          d.age ? `${d.age}` : '',
          d.municipality_name,
          d.district_name,
          d.province_name,
          d.address,
          d.permanent_address,
          d.temporary_municipality_name,
          d.temporary_district_name,
          d.temporary_province_name,
          d.temporary_address,
          d.phone,
          d.email,
          d.description,
          d.availability,
          d.availability?.replace(/_/g, ' '),
          d.last_donation_date,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return terms.every((term) => haystack.includes(term));
      })
    : donors;

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(bloodRequestSchema),
    defaultValues: {
      patient_name: '',
      required_blood_group: 'O+' as const,
      blood_component: '',
      hospital_name: '',
      department: '',
      bed_number: '',
      location: '',
      required_date: new Date().toISOString().slice(0, 10),
      contact_details: '',
      urgency: 'urgent' as const,
      units_needed: 1,
      additional_info: '',
      requisition_photo_url: '',
    },
  });

  const selectedDepartment = watch('department') || '';

  const openRequestForDonor = (donor: Donor | null) => {
    setSelectedDonor(donor);
    setSubmittedConfirmation(null);
    if (user?.phone) setValue('contact_details', user.phone);
    if (donor) {
      setValue('required_blood_group', donor.blood_group);
      setValue('target_donor_id', donor.id);
    }
    setRequestModalOpen(true);
  };

  // Automatically open the Blood Request Form whenever the user clicks any "Request Blood" button (/donors#request-blood or ?request=1)
  useEffect(() => {
    const wantsForm =
      location.hash === '#request-blood' ||
      searchParams.get('request') === '1' ||
      searchParams.get('new') === '1';
    if (wantsForm && !requestModalOpen) {
      openRequestForDonor(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.hash, searchParams]);

  const stopCameraStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const closeCameraModal = () => {
    stopCameraStream();
    setCameraOpen(false);
    setCameraError('');
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
      if (slipPreviewUrl) URL.revokeObjectURL(slipPreviewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uploadSlipFile = async (file: File) => {
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const isImg = file.type.startsWith('image/');
    if (!isPdf && !isImg) {
      toast.error('Please take a photo or upload a JPG, PNG, WebP image or PDF file.');
      return;
    }
    setUploadingSlip(true);
    try {
      const url = await uploadFileToStorage('beneficiary-documents', file);
      if (slipPreviewUrl) URL.revokeObjectURL(slipPreviewUrl);
      const localPreview = isImg ? URL.createObjectURL(file) : '';
      setSlipPreviewUrl(localPreview);
      setSlipIsPdf(isPdf);
      setSlipPhotoUrl(url);
      setSlipFileName(file.name || (isPdf ? 'Prescription.pdf' : 'Prescription.jpg'));
      setValue('requisition_photo_url', url, { shouldValidate: true });
      toast.success('Blood request form / prescription uploaded');
    } catch (err: any) {
      toast.error(err?.message || 'Could not upload photo. Photo is required — please try again.');
    } finally {
      setUploadingSlip(false);
    }
  };

  const handleSlipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await uploadSlipFile(file);
  };

  const handleOpenCamera = async () => {
    const isMobileDevice =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    // Mobile browsers have the most reliable native rear-camera capture via capture="environment"
    if (isMobileDevice || !navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }
    setCameraError('');
    setCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      stopCameraStream();
      setCameraOpen(false);
      // Graceful fallback to file/camera picker if browser/iframe blocks live webcam
      cameraInputRef.current?.click();
    }
  };

  const handleCaptureFromCamera = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Camera preview is not ready yet. Please wait a moment and try again.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('Could not capture photo on this device.');
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88)
    );
    if (!blob) {
      setCameraError('Could not process captured photo. Please try again.');
      return;
    }
    const capturedFile = new File([blob], `prescription-${Date.now()}.jpg`, { type: 'image/jpeg' });
    closeCameraModal();
    await uploadSlipFile(capturedFile);
  };

  const clearSlipUpload = () => {
    if (slipPreviewUrl) URL.revokeObjectURL(slipPreviewUrl);
    setSlipPreviewUrl('');
    setSlipIsPdf(false);
    setSlipPhotoUrl('');
    setSlipFileName('');
    setValue('requisition_photo_url', '', { shouldValidate: true });
  };

  const closeRequestModal = () => {
    closeCameraModal();
    setRequestModalOpen(false);
    setDepartmentOpen(false);
    setSubmittedConfirmation(null);
    if (location.hash === '#request-blood') {
      navigate(location.pathname + location.search, { replace: true });
    }
  };

  const onSubmitBloodRequest = async (values: any) => {
    if (!slipPhotoUrl) {
      setValue('requisition_photo_url', '', { shouldValidate: true });
      toast.error('Please take or upload a photo of the hospital blood request form or prescription.');
      return;
    }
    try {
      await lbcApi.submitBloodRequest({
        ...values,
        blood_component: values.blood_component || undefined,
        department: values.department || undefined,
        bed_number: values.bed_number || undefined,
        requisition_photo_url: slipPhotoUrl,
        target_donor_id: selectedDonor?.id || undefined,
      });
      toast.success('Blood request submitted! Our assistant will contact you within 30 minutes.');
      setSubmittedConfirmation({
        patientName: values.patient_name || 'Patient',
        bloodGroup: values.required_blood_group || '',
        bloodComponent: values.blood_component || undefined,
        hospitalName: values.hospital_name || '',
      });
      setDepartmentOpen(false);
      reset();
      clearSlipUpload();
      await loadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit blood request');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-10">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#252525]">
            Verified Blood Donor Directory
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Search approved voluntary donors by blood group, availability, and location across Nepal.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => openRequestForDonor(null)}>Submit Blood Request</Button>
          <Button asChild variant="outline">
            <Link to="/donor-register">Register as Donor</Link>
          </Button>
        </div>
      </div>

      {/* Medical Disclaimer */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-3 text-xs text-amber-950 leading-relaxed">
        <AlertCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
        <p>{MEDICAL_ELIGIBILITY_NOTE}</p>
      </div>

      {/* Quick Blood Group Selector for Emergency Call */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">
          Need Blood? Select Blood Group to Call Matching Donors Directly
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilters((f) => ({ ...f, blood_group: '' }))}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
              filters.blood_group === ''
                ? 'bg-[#A4161A] border-[#A4161A] text-white'
                : 'bg-white border-gray-200 text-gray-700 hover:border-[#A4161A] hover:text-[#A4161A]'
            }`}
          >
            All Groups
          </button>
          {BLOOD_GROUPS.map((bg) => (
            <button
              key={bg}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, blood_group: bg }))}
              className={`rounded-lg px-3.5 py-1.5 font-mono-num text-xs font-extrabold border transition-colors cursor-pointer ${
                filters.blood_group === bg
                  ? 'bg-[#A4161A] border-[#A4161A] text-white'
                  : 'bg-white border-gray-200 text-[#D62828] hover:border-[#A4161A]'
              }`}
            >
              {bg}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">
                Keyword Search (Any Detail)
              </label>
              <div className="relative">
                <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
                <Input
                  className="pl-9 pr-8"
                  placeholder="Name, blood group, permanent or temporary address, phone..."
                  value={filters.q}
                  onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
                  onKeyDown={(e) => e.key === 'Enter' && loadData()}
                />
                {filters.q && (
                  <button
                    type="button"
                    aria-label="Clear search keyword"
                    onClick={() => setFilters((f) => ({ ...f, q: '' }))}
                    className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-700 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Blood Group</label>
              <SelectField
                value={filters.blood_group}
                onChange={(e) => setFilters((f) => ({ ...f, blood_group: e.target.value }))}
              >
                <option value="">All Blood Groups</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </SelectField>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Availability</label>
              <SelectField
                value={filters.availability}
                onChange={(e) => setFilters((f) => ({ ...f, availability: e.target.value }))}
              >
                <option value="">Any Status</option>
                <option value="available">Available</option>
                <option value="recently_donated">Recently Donated</option>
                <option value="unavailable">Unavailable</option>
              </SelectField>
            </div>

            <div className="flex items-end gap-2">
              <Button type="button" onClick={loadData} className="flex-1">
                Apply Search
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setFilters({
                    blood_group: '',
                    province_id: '',
                    district_id: '',
                    municipality_id: '',
                    availability: '',
                    q: '',
                  })
                }
              >
                Reset
              </Button>
            </div>
          </div>

          <LocationSelector
            allowAll
            provinceId={filters.province_id}
            districtId={filters.district_id}
            municipalityId={filters.municipality_id}
            onChange={(next) =>
              setFilters((f) => ({
                ...f,
                province_id: next.provinceId,
                district_id: next.districtId,
                municipality_id: next.municipalityId,
              }))
            }
          />
        </CardContent>
      </Card>

      {/* Donor Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-52 rounded-xl bg-gray-200 animate-pulse" />
          ))}
        </div>
      ) : visibleDonors.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-base font-semibold text-[#252525]">No matching approved donors found</p>
            <p className="text-sm text-gray-600">
              Submit an urgent blood request so our emergency desk can coordinate regional blood banks.
            </p>
            <Button onClick={() => openRequestForDonor(null)}>Submit Blood Request</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleDonors.map((donor) => {
            const eligibility = getDonorEligibilityInfo(donor.last_donation_date, donor.availability);
            return (
              <Card key={donor.id}>
                <CardContent className="pt-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {donor.profile_image ? (
                        <img
                          src={donor.profile_image}
                          alt={donor.full_name}
                          referrerPolicy="no-referrer"
                          className="h-12 w-12 rounded-full object-cover border border-gray-200"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center font-bold text-[#252525]">
                          {donor.full_name.slice(0, 1)}
                        </div>
                      )}
                      <div>
                        <h2 className="font-semibold text-[#252525] flex items-center gap-1.5">
                          <span>{donor.full_name}</span>
                          {donor.is_verified && <ShieldCheck className="h-4 w-4 text-emerald-600" aria-label="Verified donor" />}
                        </h2>
                        <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span>
                            {donor.municipality_name || donor.address}
                            {donor.district_name ? `, ${donor.district_name}` : ''}
                            {donor.province_name ? `, ${donor.province_name}` : ''}
                          </span>
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-num text-xl font-extrabold text-[#D62828]">
                      {donor.blood_group}
                    </span>
                  </div>

                  {!donor.temporary_same_as_permanent &&
                    (donor.temporary_address || donor.temporary_municipality_name || donor.temporary_district_name) && (
                      <p className="text-xs text-gray-600 bg-gray-50 rounded-lg px-2.5 py-1.5 border border-gray-100">
                        <span className="font-semibold text-gray-700">Current / Temp:</span>{' '}
                        {[
                          donor.temporary_address,
                          donor.temporary_municipality_name,
                          donor.temporary_district_name,
                          donor.temporary_province_name,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    )}

                  {donor.description && (
                    <p className="text-sm text-gray-600 line-clamp-2">{donor.description}</p>
                  )}

                  <div className="text-xs text-gray-500 space-y-1.5">
                    <p>Last donation: <span className="font-medium text-gray-700">{formatDate(donor.last_donation_date)}</span></p>
                    {eligibility.inRecoveryWindow && eligibility.nextEligibleDateFormatted && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-amber-900 flex items-start gap-1.5">
                        <CalendarClock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700" />
                        <span>
                          Available to donate again on <strong>{eligibility.nextEligibleDateFormatted}</strong> ({eligibility.daysRemaining} day{eligibility.daysRemaining === 1 ? '' : 's'} remaining in 3-month recovery period).
                        </span>
                      </div>
                    )}
                    {donor.phone ? (
                      <p className="flex items-center gap-1.5 text-gray-900 font-semibold font-mono-num">
                        <Phone className="h-3.5 w-3.5 text-[#D62828]" />
                        <span>{donor.phone}</span>
                      </p>
                    ) : (
                      <p className="text-gray-400">Mobile number not listed</p>
                    )}
                    {donor.email && (
                      <p className="flex items-center gap-1.5 text-gray-700">
                        <Mail className="h-3.5 w-3.5" />
                        <span>{donor.email}</span>
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                    <StatusTag status={eligibility.effectiveAvailability} />
                    <div className="flex items-center gap-2">
                      {donor.phone && (
                        <Button asChild size="sm">
                          <a href={`tel:${donor.phone.replace(/[^\d+]/g, '')}`}>
                            <PhoneCall className="h-3.5 w-3.5" />
                            Call {donor.blood_group}
                          </a>
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => openRequestForDonor(donor)}>
                        Request
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Active Verified Blood Requests */}
      <section id="request-blood" className="scroll-mt-28 pt-10 border-t border-gray-200 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#252525]">
              Blood Request Tracker
            </h2>
            <p className="text-base text-gray-600 mt-1">
              Live request totals controlled by administrators. Fulfilled requests move automatically from Pending to Fulfilled.
            </p>
          </div>
          <Button variant="secondary" onClick={() => openRequestForDonor(null)}>
            New Blood Request
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm font-medium text-gray-600">Pending Requests</p>
            <p className="font-mono-num text-3xl font-extrabold text-[#D62828] mt-1">
              {requestSummary.open_pending}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Waiting for blood fulfillment</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm font-medium text-gray-600">Fulfilled Requests</p>
            <p className="font-mono-num text-3xl font-extrabold text-emerald-700 mt-1">
              {requestSummary.fulfilled}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Requests solved till now</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm font-medium text-gray-600">Total Requests Handled</p>
            <p className="font-mono-num text-3xl font-extrabold text-[#252525] mt-1">
              {requestSummary.total_handled}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">All pending &amp; fulfilled</p>
          </div>
        </div>

        <p className="text-xs text-gray-500 flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          Individual patient and blood request details are kept private and visible only to verified LBC Nepal administrators.
        </p>
      </section>

      {/* Blood Request Modal (Open to Everyone — No Account Required) */}
      <Dialog
        open={requestModalOpen}
        onOpenChange={(open) => {
          if (open) {
            setRequestModalOpen(true);
          } else {
            closeRequestModal();
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {submittedConfirmation ? (
            <div className="py-4 space-y-5 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div className="space-y-2">
                <DialogTitle className="text-xl font-bold text-[#252525]">
                  Blood Request Submitted Successfully
                </DialogTitle>
                <DialogDescription className="text-sm text-gray-600 leading-relaxed max-w-md mx-auto">
                  Thank you. Your blood request for{' '}
                  <strong className="text-[#252525]">
                    {submittedConfirmation.patientName} ({submittedConfirmation.bloodGroup}
                    {submittedConfirmation.bloodComponent ? ` · ${submittedConfirmation.bloodComponent}` : ''})
                  </strong>{' '}
                  has been sent privately to our coordination team.{' '}
                  <strong className="text-[#252525]">Our assistant will contact you within 30 minutes.</strong>
                </DialogDescription>
              </div>

              <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 space-y-3">
                <p className="text-sm font-semibold text-[#A4161A]">
                  If this is urgent, please call us directly right now:
                </p>
                <div>
                  <p className="font-mono-num text-lg font-extrabold text-[#252525]">
                    {PRIMARY_PHONE}
                  </p>
                  <p className="font-mono-num text-xs text-gray-600 mt-0.5">
                    Secondary: {SECONDARY_PHONE}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button asChild size="lg" className="gap-2">
                    <a href={getTelHref(PRIMARY_PHONE)}>
                      <PhoneCall className="h-4 w-4" />
                      Call Now
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="lg" className="gap-2 border-emerald-600 text-emerald-700 hover:bg-emerald-50">
                    <a
                      href={getWhatsAppUrl(
                        PRIMARY_PHONE,
                        `Urgent Blood Request: Need ${submittedConfirmation.bloodGroup}${submittedConfirmation.bloodComponent ? ` (${submittedConfirmation.bloodComponent})` : ''} blood for ${submittedConfirmation.patientName}${submittedConfirmation.hospitalName ? ` at ${submittedConfirmation.hospitalName}` : ''}. Please help urgently.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp Now
                    </a>
                  </Button>
                </div>
              </div>

              <div className="pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeRequestModal}
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Submit a Blood Request</DialogTitle>
                <DialogDescription>
                  {selectedDonor
                    ? `Coordinating request referencing donor ${selectedDonor.full_name} (${selectedDonor.blood_group}). No account is required.`
                    : 'No account required — anyone can submit an emergency blood request. Our team will verify and mobilize donors.'}
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSubmit(onSubmitBloodRequest)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Patient Name *</label>
                <Input placeholder="Patient's full name" {...register('patient_name')} />
                {errors.patient_name && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.patient_name.message)}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Blood Group Required *</label>
                <SelectField {...register('required_blood_group')}>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </SelectField>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">
                Components <span className="text-gray-400 font-normal">(Optional)</span>
              </label>
              <SelectField {...register('blood_component')}>
                <option value="">Select blood component (optional)</option>
                {BLOOD_COMPONENTS.map((comp) => (
                  <option key={comp} value={comp}>
                    {comp}
                  </option>
                ))}
              </SelectField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Address / Location *</label>
                <Input placeholder="City / District / Ward" {...register('location')} />
                {errors.location && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.location.message)}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Contact Number *</label>
                <Input placeholder="+977-98..." {...register('contact_details')} />
                {errors.contact_details && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.contact_details.message)}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-700">Admitted Hospital *</label>
                <Input placeholder="e.g., Patan Hospital, Bir Hospital" {...register('hospital_name')} />
                {errors.hospital_name && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.hospital_name.message)}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Bed Number (Optional)</label>
                <Input placeholder="e.g., ICU-4, B-12" {...register('bed_number')} />
              </div>
            </div>

            {/* Optional Collapsible Hospital Department Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-gray-700">
                  Hospital Department <span className="text-gray-400 font-normal">(Optional)</span>
                </label>
                {selectedDepartment && (
                  <button
                    type="button"
                    onClick={() => {
                      setValue('department', '');
                      setDepartmentOpen(false);
                    }}
                    className="text-[11px] font-medium text-[#D62828] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <button
                type="button"
                aria-expanded={departmentOpen}
                onClick={() => setDepartmentOpen((prev) => !prev)}
                className="flex h-10 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-sm text-left transition-colors hover:border-gray-400 focus:border-[#D62828] focus:outline-none focus:ring-2 focus:ring-[#D62828]/15 cursor-pointer"
              >
                <span className={selectedDepartment ? 'font-medium text-[#252525]' : 'text-gray-400'}>
                  {selectedDepartment || 'Select hospital department (optional)'}
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-gray-500 transition-transform ${departmentOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {departmentOpen && (
                <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-gray-200 bg-gray-50 p-2">
                  {HOSPITAL_DEPARTMENTS.map((dept) => {
                    const active = selectedDepartment === dept;
                    return (
                      <button
                        key={dept}
                        type="button"
                        onClick={() => {
                          setValue('department', active ? '' : dept);
                          setDepartmentOpen(false);
                        }}
                        className={`rounded-md px-2.5 py-2 text-left text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#D62828] border-[#D62828] text-white'
                            : 'bg-white border-gray-200 text-gray-700 hover:border-[#D62828]/50 hover:text-[#D62828]'
                        }`}
                      >
                        {dept}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Required Date *</label>
                <Input type="date" {...register('required_date')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Urgency *</label>
                <SelectField {...register('urgency')}>
                  <option value="critical">Critical</option>
                  <option value="urgent">Urgent</option>
                  <option value="standard">Standard</option>
                </SelectField>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Units Needed *</label>
                <Input type="number" min={1} max={20} {...register('units_needed')} />
              </div>
            </div>

            {/* Mandatory Hospital Blood Request Form / Prescription Photo (Camera + Upload) */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-gray-800">
                Hospital Blood Request Form / Prescription Photo <span className="text-[#D62828]">*</span>
              </label>

              {/* Hidden file inputs for native rear camera capture and gallery/file upload */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                disabled={uploadingSlip}
                onChange={handleSlipUpload}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                disabled={uploadingSlip}
                onChange={handleSlipUpload}
              />

              {slipPhotoUrl ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-2.5">
                  <div className="flex items-center gap-3">
                    {slipPreviewUrl && !slipIsPdf ? (
                      <img
                        src={slipPreviewUrl}
                        alt="Uploaded prescription preview"
                        className="h-16 w-16 rounded-lg border border-emerald-200 bg-white object-cover shrink-0"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 shrink-0">
                        <FileText className="h-6 w-6" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-emerald-900 truncate">
                        Attached: {slipFileName || 'Blood request form'}
                      </p>
                      <p className="text-[11px] text-emerald-800">
                        Ready for coordinator verification
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingSlip}
                      onClick={() => void handleOpenCamera()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100/60 cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Retake Photo
                    </button>
                    <button
                      type="button"
                      disabled={uploadingSlip}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100/60 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Change File
                    </button>
                    <button
                      type="button"
                      onClick={clearSlipUpload}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-[#A4161A] hover:bg-red-50 cursor-pointer ml-auto"
                    >
                      <X className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              ) : cameraOpen ? (
                <div className="rounded-xl border border-[#D62828]/30 bg-black/95 p-3 space-y-3">
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-black">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className="h-full w-full object-cover"
                    />
                  </div>
                  {cameraError && (
                    <p className="text-xs text-red-200 text-center">{cameraError}</p>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      onClick={() => void handleCaptureFromCamera()}
                      disabled={uploadingSlip}
                      className="gap-1.5"
                    >
                      <Camera className="h-4 w-4" />
                      Capture Photo
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={closeCameraModal}
                      className="bg-white text-gray-800"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={uploadingSlip}
                    onClick={() => void handleOpenCamera()}
                    className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#D62828]/45 bg-[#FDF2F2] px-4 py-4 text-center text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] hover:border-[#D62828] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Camera className="h-5 w-5" />
                    <span>{uploadingSlip ? 'Uploading...' : 'Take Photo (Camera)'}</span>
                    <span className="text-[11px] font-normal text-[#7F1D1D]/80">
                      Open camera &amp; click slip photo
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={uploadingSlip}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 px-4 py-4 text-center text-xs font-semibold text-gray-800 hover:bg-gray-100 hover:border-gray-400 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Upload className="h-5 w-5 text-[#D62828]" />
                    <span>{uploadingSlip ? 'Uploading...' : 'Upload Photo / PDF'}</span>
                    <span className="text-[11px] font-normal text-gray-500">
                      JPG, PNG, WebP or PDF
                    </span>
                  </button>
                </div>
              )}

              {errors.requisition_photo_url && !slipPhotoUrl && (
                <p className="text-xs font-medium text-[#A4161A]">
                  {String(errors.requisition_photo_url.message)}
                </p>
              )}
              <p className="text-[11px] text-gray-500">
                Required — kept strictly private for LBC Nepal coordinator verification.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Additional Notes (Optional)</label>
              <Textarea placeholder="Cross-match details, doctor notes, or extra instructions..." {...register('additional_info')} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={closeRequestModal}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || uploadingSlip}>
                {isSubmitting ? 'Submitting...' : 'Submit Blood Request'}
              </Button>
            </div>
          </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
