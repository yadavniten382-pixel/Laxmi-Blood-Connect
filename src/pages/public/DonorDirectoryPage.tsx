import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Phone, PhoneCall, Mail, MapPin, ShieldCheck, Search, AlertCircle, CalendarClock, ChevronDown, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { StatusTag } from '@/src/components/common/StatusTag';
import { useAuth } from '@/src/context/AuthContext';
import { lbcApi, uploadFileToStorage } from '@/src/services/api';
import { BLOOD_GROUPS, formatDate, getDonorEligibilityInfo, HOSPITAL_DEPARTMENTS, MEDICAL_ELIGIBILITY_NOTE } from '@/src/lib/utils';
import { bloodRequestSchema } from '@/src/lib/validation';
import type { BloodRequest, BloodRequestSummary, Donor } from '@/src/types/lbc';

export function DonorDirectoryPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [donors, setDonors] = useState<Donor[]>([]);
  const [requests, setRequests] = useState<BloodRequest[]>([]);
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
  const [slipFileName, setSlipFileName] = useState('');
  const [uploadingSlip, setUploadingSlip] = useState(false);
  const [departmentOpen, setDepartmentOpen] = useState(false);
  const [requestTab, setRequestTab] = useState<'all' | 'pending' | 'fulfilled'>('all');

  const [filters, setFilters] = useState({
    blood_group: '',
    province_id: '',
    district_id: '',
    municipality_id: '',
    availability: '',
    q: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [donRes, reqRes] = await Promise.all([
        lbcApi.getDonors(filters),
        lbcApi.getPublicBloodRequests(),
      ]);
      setDonors(donRes.donors);
      setRequests(reqRes.requests);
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
    if (user?.phone) setValue('contact_details', user.phone);
    if (donor) {
      setValue('required_blood_group', donor.blood_group);
      setValue('target_donor_id', donor.id);
    }
    setRequestModalOpen(true);
  };

  const handleSlipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSlip(true);
    try {
      const url = await uploadFileToStorage('beneficiary-documents', file);
      setSlipPhotoUrl(url);
      setSlipFileName(file.name);
      setValue('requisition_photo_url', url);
      toast.success('Hospital blood request form uploaded');
    } catch (err: any) {
      toast.error(err.message || 'Could not upload photo. You can still submit the request without it.');
    } finally {
      setUploadingSlip(false);
    }
  };

  const clearSlipUpload = () => {
    setSlipPhotoUrl('');
    setSlipFileName('');
    setValue('requisition_photo_url', '');
  };

  const onSubmitBloodRequest = async (values: any) => {
    try {
      await lbcApi.submitBloodRequest({
        ...values,
        department: values.department || undefined,
        bed_number: values.bed_number || undefined,
        requisition_photo_url: slipPhotoUrl || undefined,
        target_donor_id: selectedDonor?.id || undefined,
      });
      toast.success('Blood request submitted! It is now shown under Pending Requests.');
      setRequestTab('pending');
      setDepartmentOpen(false);
      reset();
      clearSlipUpload();
      setRequestModalOpen(false);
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
              <label className="mb-1 block text-xs font-medium text-gray-700">Search Name or Locality</label>
              <div className="relative">
                <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
                <Input
                  className="pl-9"
                  placeholder="Name, ward, or area..."
                  value={filters.q}
                  onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
                  onKeyDown={(e) => e.key === 'Enter' && loadData()}
                />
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
      ) : donors.length === 0 ? (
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
          {donors.map((donor) => {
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
                          </span>
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-num text-xl font-extrabold text-[#D62828]">
                      {donor.blood_group}
                    </span>
                  </div>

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
          <button
            type="button"
            onClick={() => setRequestTab('pending')}
            className={`text-left rounded-xl border p-5 transition-all cursor-pointer ${
              requestTab === 'pending'
                ? 'border-[#D62828] bg-red-50/50 ring-2 ring-[#D62828]/20'
                : 'border-gray-200 bg-white hover:border-[#D62828]/50'
            }`}
          >
            <p className="text-sm font-medium text-gray-600">Pending Requests</p>
            <p className="font-mono-num text-3xl font-extrabold text-[#D62828] mt-1">
              {requestSummary.open_pending}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Waiting for blood fulfillment</p>
          </button>
          <button
            type="button"
            onClick={() => setRequestTab('fulfilled')}
            className={`text-left rounded-xl border p-5 transition-all cursor-pointer ${
              requestTab === 'fulfilled'
                ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-600/20'
                : 'border-gray-200 bg-white hover:border-emerald-600/50'
            }`}
          >
            <p className="text-sm font-medium text-gray-600">Fulfilled Requests</p>
            <p className="font-mono-num text-3xl font-extrabold text-emerald-700 mt-1">
              {requestSummary.fulfilled}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Requests solved till now</p>
          </button>
          <button
            type="button"
            onClick={() => setRequestTab('all')}
            className={`text-left rounded-xl border p-5 transition-all cursor-pointer ${
              requestTab === 'all'
                ? 'border-[#252525] bg-gray-50 ring-2 ring-gray-900/10'
                : 'border-gray-200 bg-white hover:border-gray-400'
            }`}
          >
            <p className="text-sm font-medium text-gray-600">Total Requests Handled</p>
            <p className="font-mono-num text-3xl font-extrabold text-[#252525] mt-1">
              {requestSummary.total_handled}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">All pending &amp; fulfilled</p>
          </button>
        </div>

        {(() => {
          const visibleRequests =
            requestTab === 'pending'
              ? requests.filter((r) => r.status === 'pending' || r.status === 'verified')
              : requestTab === 'fulfilled'
                ? requests.filter((r) => r.status === 'fulfilled')
                : requests;
          return visibleRequests.length === 0 ? (
            <p className="text-sm text-gray-500">
              {requestTab === 'pending'
                ? 'No pending blood requests at this moment.'
                : requestTab === 'fulfilled'
                  ? 'No fulfilled blood requests yet.'
                  : 'No blood requests submitted yet.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleRequests.map((req) => (
              <Card key={req.id}>
                <CardContent className="pt-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <StatusTag status={req.urgency} />
                    <span className="font-mono-num text-lg font-extrabold text-[#D62828]">
                      {req.required_blood_group} ({req.units_needed} unit{req.units_needed > 1 ? 's' : ''})
                    </span>
                  </div>
                  <h3 className="font-semibold text-[#252525]">
                    {req.patient_name} — {req.hospital_name}
                  </h3>
                  {(req.department || req.bed_number) && (
                    <p className="text-xs font-medium text-gray-700">
                      {req.department ? `Dept: ${req.department}` : ''}
                      {req.department && req.bed_number ? ' · ' : ''}
                      {req.bed_number ? `Bed: ${req.bed_number}` : ''}
                    </p>
                  )}
                  <p className="text-xs text-gray-600">
                    {req.location} · Needed by {formatDate(req.required_date)}
                  </p>
                  {req.additional_info && <p className="text-sm text-gray-600">{req.additional_info}</p>}
                  <div className="pt-2 flex items-center justify-between border-t border-gray-100 text-xs">
                    <span className="font-medium text-gray-800">Contact: {req.contact_details}</span>
                    <StatusTag status={req.status} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          );
        })()}
      </section>

      {/* Blood Request Modal (Open to Everyone — No Account Required) */}
      <Dialog
        open={requestModalOpen}
        onOpenChange={(open) => {
          setRequestModalOpen(open);
          if (!open) setDepartmentOpen(false);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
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

            {/* Optional Hospital Blood Request Form / Prescription Photo Upload */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-gray-700">
                Hospital Blood Request Form / Prescription Photo <span className="text-gray-400 font-normal">(Optional)</span>
              </label>
              {slipPhotoUrl ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
                  <span className="truncate font-medium">Uploaded: {slipFileName || 'Blood request form'}</span>
                  <button
                    type="button"
                    onClick={clearSlipUpload}
                    className="inline-flex items-center gap-1 text-[#A4161A] font-semibold hover:underline cursor-pointer shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              ) : (
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 py-3 text-xs text-gray-600 hover:bg-gray-100 transition-colors">
                  <Upload className="h-4 w-4 text-[#D62828] shrink-0" />
                  <span>
                    {uploadingSlip
                      ? 'Uploading photo...'
                      : 'Upload photo of hospital blood request form or doctor prescription (JPG, PNG, PDF)'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    disabled={uploadingSlip}
                    onChange={handleSlipUpload}
                  />
                </label>
              )}
              <p className="text-[11px] text-gray-500">
                Optional — kept strictly private for coordinator verification and never shown publicly.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Additional Notes (Optional)</label>
              <Textarea placeholder="Component type (whole blood / platelets / plasma), cross-match details, or extra instructions..." {...register('additional_info')} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setRequestModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || uploadingSlip}>
                {isSubmitting ? 'Submitting...' : 'Submit Blood Request'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
