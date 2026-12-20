import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Sparkles, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { useAuth } from '@/src/context/AuthContext';
import { lbcApi, uploadFileToStorage } from '@/src/services/api';
import { BLOOD_GROUPS, getDonorEligibilityInfo, MEDICAL_ELIGIBILITY_NOTE } from '@/src/lib/utils';
import { donorRegistrationSchema } from '@/src/lib/validation';

export function DonorRegisterPage() {
  const { user } = useAuth();
  const [submitted, setSubmitted] = useState(false);
  const [profileImageUrl, setProfileImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(donorRegistrationSchema),
    defaultValues: {
      full_name: '',
      date_of_birth: '',
      nagrita_number: '',
      blood_group: 'O+' as const,
      phone: '',
      email: '',
      province_id: '',
      district_id: '',
      municipality_id: '',
      ward_id: '',
      address: '',
      last_donation_date: '',
      availability: 'available' as const,
      description: '',
      public_display_consent: true,
      show_phone_publicly: true,
      show_email_publicly: false,
    },
  });

  useEffect(() => {
    if (!user || autoFilled) return;
    const useTemp = !user.temporary_same_as_permanent && Boolean(user.temporary_province_id);
    const provId = useTemp ? user.temporary_province_id || '' : user.permanent_province_id || user.province_id || '';
    const distId = useTemp ? user.temporary_district_id || '' : user.permanent_district_id || user.district_id || '';
    const munId = useTemp ? user.temporary_municipality_id || '' : user.permanent_municipality_id || user.municipality_id || '';
    const wardId = useTemp ? user.temporary_ward_id || '' : user.permanent_ward_id || user.ward_id || '';
    const addr = useTemp ? user.temporary_address || user.address || '' : user.permanent_address || user.address || '';
    const lastDonation = user.has_donated_before ? user.last_donation_date || '' : user.last_donation_date || '';
    const elig = getDonorEligibilityInfo(lastDonation, user.availability || 'available');

    if (user.full_name) setValue('full_name', user.full_name);
    if (user.date_of_birth) setValue('date_of_birth', user.date_of_birth);
    if (user.nagrita_number) setValue('nagrita_number', user.nagrita_number);
    if (user.blood_group) setValue('blood_group', user.blood_group as any);
    if (user.phone) setValue('phone', user.phone);
    if (user.email) setValue('email', user.email);
    if (provId) setValue('province_id', provId);
    if (distId) setValue('district_id', distId);
    if (munId) setValue('municipality_id', munId);
    if (wardId) setValue('ward_id', wardId);
    if (addr) setValue('address', addr);
    if (lastDonation) setValue('last_donation_date', lastDonation);
    setValue('availability', elig.inRecoveryWindow ? 'recently_donated' : 'available');
    if (user.avatar_url && !profileImageUrl) setProfileImageUrl(user.avatar_url);
    setAutoFilled(true);
  }, [user, autoFilled, setValue, profileImageUrl]);

  const watchedLastDonation = watch('last_donation_date');
  const donationEligibility = getDonorEligibilityInfo(watchedLastDonation, watch('availability'));

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadFileToStorage('donor-images', file);
      setProfileImageUrl(url);
      toast.success('Profile photo uploaded');
    } catch (err: any) {
      toast.error(err.message || 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (values: any) => {
    try {
      await lbcApi.submitDonorApplication({
        ...values,
        profile_image: profileImageUrl,
      });
      setSubmitted(true);
      toast.success('Donor application submitted for verification!');
    } catch (err: any) {
      toast.error(err.message || 'Submission failed');
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <Card>
          <CardContent className="pt-8 pb-8 text-center space-y-4">
            <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
            <h1 className="font-display text-2xl font-bold text-[#252525]">
              Donor Application Submitted
            </h1>
            <p className="text-sm text-gray-600 max-w-md mx-auto">
              Your registration is now <strong>pending administrator verification</strong>. Once approved, profiles with public display consent appear in the Donor Directory. You can track your status from your personal dashboard.
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <Button asChild>
                <Link to="/dashboard">View My Dashboard</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/donors">Browse Donor Directory</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10 space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#252525]">
          Voluntary Blood Donor Registration
        </h1>
        <p className="text-sm text-gray-600 mt-1">
          Complete the form below to apply for inclusion in the verified Laxmi Blood Connect registry.
        </p>
      </div>

      {user ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900">
          <div className="flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              <strong>Auto-filled from your account:</strong> Your name, contact number, blood group, address, and last donation date have been fetched from your signed-in profile. Just review and submit!
            </span>
          </div>
          <Link to="/dashboard" className="font-semibold underline whitespace-nowrap shrink-0">
            Update Account Profile
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-gray-700">
          <span>Already have a public account? Sign in to auto-fill all your saved details automatically.</span>
          <Link to="/login" className="font-semibold text-[#D62828] hover:underline whitespace-nowrap shrink-0">
            Sign In &rarr;
          </Link>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Donor Information & Privacy Preferences</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Full Name *</label>
                <Input placeholder="Full legal name" {...register('full_name')} />
                {errors.full_name && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.full_name.message)}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Date of Birth *</label>
                <Input type="date" {...register('date_of_birth')} />
                {errors.date_of_birth && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.date_of_birth.message)}</p>}
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Nagrita Number (Citizenship Number) *
                </label>
                <Input placeholder="e.g., 19-01-75-12345" {...register('nagrita_number')} />
                <p className="mt-1 text-[11px] text-gray-500">
                  Required for identity verification. Kept strictly private — visible only to you and verified LBC administrators.
                </p>
                {errors.nagrita_number && (
                  <p className="mt-1 text-xs text-[#A4161A]">{String(errors.nagrita_number.message)}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Blood Group *</label>
                <SelectField {...register('blood_group')}>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </SelectField>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Availability *</label>
                <SelectField {...register('availability')}>
                  <option value="available">Available to Donate</option>
                  <option value="recently_donated">Recently Donated</option>
                  <option value="unavailable">Temporarily Unavailable</option>
                </SelectField>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Phone Number *</label>
                <Input placeholder="+977-98..." {...register('phone')} />
                {errors.phone && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.phone.message)}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Email (Optional)</label>
                <Input type="email" placeholder="you@example.com" {...register('email')} />
                {errors.email && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.email.message)}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Last Donation Date</label>
                <Input
                  type="date"
                  {...register('last_donation_date', {
                    onChange: (e) => {
                      const info = getDonorEligibilityInfo(e.target.value, watch('availability'));
                      if (info.inRecoveryWindow) {
                        setValue('availability', 'recently_donated');
                      } else if (e.target.value && watch('availability') === 'recently_donated') {
                        setValue('availability', 'available');
                      }
                    },
                  })}
                />
                {donationEligibility.inRecoveryWindow && donationEligibility.nextEligibleDateFormatted && (
                  <p className="mt-1 text-xs text-amber-700">
                    3-month recovery active: eligible to donate again on <strong>{donationEligibility.nextEligibleDateFormatted}</strong>.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Profile Image</label>
                <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-600 hover:bg-gray-50">
                  <Upload className="h-4 w-4 text-[#D62828]" />
                  <span>{uploading ? 'Uploading...' : profileImageUrl ? 'Photo Uploaded' : 'Upload JPG/PNG Photo'}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handlePhotoUpload} />
                </label>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-gray-100">
              <p className="text-xs font-semibold text-gray-700">Location Hierarchy *</p>
              <LocationSelector
                includeWard
                provinceId={watch('province_id')}
                districtId={watch('district_id')}
                municipalityId={watch('municipality_id')}
                wardId={watch('ward_id')}
                onChange={(next) => {
                  setValue('province_id', next.provinceId, { shouldValidate: true });
                  setValue('district_id', next.districtId, { shouldValidate: true });
                  setValue('municipality_id', next.municipalityId, { shouldValidate: true });
                  setValue('ward_id', next.wardId || '');
                }}
              />
              {(errors.province_id || errors.district_id || errors.municipality_id) && (
                <p className="text-xs text-[#A4161A]">Please select Province, District, and Municipality.</p>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Street / Tole Address *</label>
                <Input placeholder="e.g., Baluwatar Chok, Ward 4" {...register('address')} />
                {errors.address && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.address.message)}</p>}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Donor Note / Bio</label>
              <Textarea placeholder="Preferred hospital proximity or availability hours..." {...register('description')} />
            </div>

            <div className="rounded-xl border border-gray-200 bg-[#F8F9FA] p-4 space-y-2.5 text-sm">
              <p className="font-semibold text-[#252525] text-xs">Privacy & Public Directory Controls</p>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input type="checkbox" className="mt-1 accent-[#D62828]" {...register('public_display_consent')} />
                <span className="text-xs text-gray-700">
                  I consent to display my name, photo, blood group, municipality, and availability in the public LBC donor directory after admin approval.
                </span>
              </label>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input type="checkbox" className="mt-1 accent-[#D62828]" {...register('show_phone_publicly')} />
                <span className="text-xs text-gray-700">
                  Provide my mobile number publicly on my verified donor card so patients needing my blood group can call me directly.
                </span>
              </label>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input type="checkbox" className="mt-1 accent-[#D62828]" {...register('show_email_publicly')} />
                <span className="text-xs text-gray-700">
                  Display my email address publicly on my donor card.
                </span>
              </label>
            </div>

            <p className="text-xs text-gray-500">{MEDICAL_ELIGIBILITY_NOTE}</p>

            <div className="flex justify-end">
              <Button type="submit" size="lg" disabled={isSubmitting || uploading}>
                {isSubmitting ? 'Submitting Application...' : 'Submit Donor Application'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
