import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Phone, PhoneCall, Mail, MapPin, ShieldCheck, Search, AlertCircle, CalendarClock } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { StatusTag } from '@/src/components/common/StatusTag';
import { useAuth } from '@/src/context/AuthContext';
import { lbcApi } from '@/src/services/api';
import { BLOOD_GROUPS, formatDate, getDonorEligibilityInfo, MEDICAL_ELIGIBILITY_NOTE } from '@/src/lib/utils';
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
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(bloodRequestSchema),
    defaultValues: {
      patient_name: '',
      nagrita_number: '',
      required_blood_group: 'O+' as const,
      hospital_name: '',
      location: '',
      required_date: new Date().toISOString().slice(0, 10),
      contact_details: '',
      urgency: 'urgent' as const,
      units_needed: 1,
      additional_info: '',
    },
  });

  const openRequestForDonor = (donor: Donor | null) => {
    setSelectedDonor(donor);
    if (user?.nagrita_number) setValue('nagrita_number', user.nagrita_number);
    if (user?.phone) setValue('contact_details', user.phone);
    if (donor) {
      setValue('required_blood_group', donor.blood_group);
      setValue('target_donor_id', donor.id);
    }
    setRequestModalOpen(true);
  };

  const onSubmitBloodRequest = async (values: any) => {
    try {
      await lbcApi.submitBloodRequest({
        ...values,
        target_donor_id: selectedDonor?.id || undefined,
      });
      toast.success('Blood request submitted for coordinator verification.');
      reset();
      setRequestModalOpen(false);
      loadData();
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
            <p className="text-xs text-gray-500 mt-0.5">Total pending &amp; fulfilled</p>
          </div>
        </div>

        {requests.length === 0 ? (
          <p className="text-sm text-gray-500">No active verified requests at this moment.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {requests.map((req) => (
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
        )}
      </section>

      {/* Blood Request Modal */}
      <Dialog open={requestModalOpen} onOpenChange={setRequestModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit a Blood Requirement</DialogTitle>
            <DialogDescription>
              {selectedDonor
                ? `Coordinating request referencing donor ${selectedDonor.full_name} (${selectedDonor.blood_group}). Our desk verifies and shares safely.`
                : 'Submit patient and hospital details. An LBC coordinator will verify and mobilize matching donors.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmitBloodRequest)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Patient / Requester Name *</label>
                <Input placeholder="Full name" {...register('patient_name')} />
                {errors.patient_name && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.patient_name.message)}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Required Blood Group *</label>
                <SelectField {...register('required_blood_group')}>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </SelectField>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">
                Nagrita Number (Citizenship Number) *
              </label>
              <Input placeholder="e.g., 19-01-75-12345" {...register('nagrita_number')} />
              <p className="mt-1 text-[11px] text-gray-500">
                Required for verification. Kept strictly private and never shown publicly.
              </p>
              {errors.nagrita_number && (
                <p className="mt-1 text-xs text-[#A4161A]">{String(errors.nagrita_number.message)}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Hospital Name *</label>
                <Input placeholder="e.g., Patan Hospital" {...register('hospital_name')} />
                {errors.hospital_name && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.hospital_name.message)}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Location / Ward *</label>
                <Input placeholder="City / District" {...register('location')} />
                {errors.location && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.location.message)}</p>}
              </div>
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

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Contact Phone / Details *</label>
              <Input placeholder="+977-98..." {...register('contact_details')} />
              {errors.contact_details && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.contact_details.message)}</p>}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Additional Medical Notes</label>
              <Textarea placeholder="Component type (whole blood / platelets), ward, or requisition reference..." {...register('additional_info')} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setRequestModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Submitting...' : 'Submit Blood Request'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
