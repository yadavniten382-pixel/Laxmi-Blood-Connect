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
import { useLocations } from '@/src/hooks/useLocations';
import { lbcApi, uploadFileToStorage } from '@/src/services/api';
import { BLOOD_GROUPS, calculateAgeFromDob, MEDICAL_ELIGIBILITY_NOTE } from '@/src/lib/utils';
import { donorRegistrationSchema } from '@/src/lib/validation';

export function DonorRegisterPage() {
  const { user } = useAuth();
  const { provinces, districts, municipalities } = useLocations();
  const [submitted, setSubmitted] = useState(false);
  const [profileImageUrl, setProfileImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);
  const [addressEditedByUser, setAddressEditedByUser] = useState(false);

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
      age: '' as any,
      blood_group: 'O+' as const,
      phone: '',
      email: '',
      province_id: '',
      district_id: '',
      municipality_id: '',
      ward_id: '',
      address: '',
      temporary_same_as_permanent: true,
      temporary_province_id: '',
      temporary_district_id: '',
      temporary_municipality_id: '',
      temporary_ward_id: '',
      temporary_address: '',
      last_donation_date: '',
      description: '',
      public_display_consent: true,
      show_phone_publicly: true,
      show_email_publicly: false,
    },
  });

  useEffect(() => {
    if (!user || autoFilled) return;
    const permProv = user.permanent_province_id || user.province_id || '';
    const permDist = user.permanent_district_id || user.district_id || '';
    const permMun = user.permanent_municipality_id || user.municipality_id || '';
    const permWard = user.permanent_ward_id || user.ward_id || '';
    const permAddr = user.permanent_address || user.address || '';
    const tempSame = user.temporary_same_as_permanent !== false;
    const computedAge = calculateAgeFromDob(user.date_of_birth);
    const lastDonation = user.last_donation_date || '';

    if (user.full_name) setValue('full_name', user.full_name);
    if (computedAge && computedAge >= 18 && computedAge <= 65) setValue('age', computedAge);
    if (user.blood_group) setValue('blood_group', user.blood_group as any);
    if (user.phone) setValue('phone', user.phone);
    if (user.email) setValue('email', user.email);
    if (permProv) setValue('province_id', permProv);
    if (permDist) setValue('district_id', permDist);
    if (permMun) setValue('municipality_id', permMun);
    if (permWard) setValue('ward_id', permWard);
    if (permAddr) {
      setValue('address', permAddr);
      setAddressEditedByUser(true);
    }

    setValue('temporary_same_as_permanent', tempSame);
    if (!tempSame) {
      if (user.temporary_province_id) setValue('temporary_province_id', user.temporary_province_id);
      if (user.temporary_district_id) setValue('temporary_district_id', user.temporary_district_id);
      if (user.temporary_municipality_id) setValue('temporary_municipality_id', user.temporary_municipality_id);
      if (user.temporary_ward_id) setValue('temporary_ward_id', user.temporary_ward_id);
      if (user.temporary_address) setValue('temporary_address', user.temporary_address);
    }

    if (lastDonation) setValue('last_donation_date', lastDonation);
    if (user.avatar_url && !profileImageUrl) setProfileImageUrl(user.avatar_url);
    setAutoFilled(true);
  }, [user, autoFilled, setValue, profileImageUrl]);

  const tempSameAsPerm = watch('temporary_same_as_permanent');
  const permProvId = watch('province_id');
  const permDistId = watch('district_id');
  const permMunId = watch('municipality_id');
  const permWardId = watch('ward_id');

  useEffect(() => {
    if (addressEditedByUser) return;
    const provName = provinces.find((p) => p.id === permProvId)?.name;
    const distName = districts.find((d) => d.id === permDistId)?.name;
    const munName = municipalities.find((m) => m.id === permMunId)?.name;
    const wardMatch = permWardId?.match(/-(\d+)$/);
    const wardLabel = wardMatch ? `Ward ${wardMatch[1]}` : '';
    const autoAddr = [wardLabel, munName, distName, provName].filter(Boolean).join(', ');
    if (autoAddr) {
      setValue('address', autoAddr, { shouldValidate: true });
    }
  }, [permProvId, permDistId, permMunId, permWardId, provinces, districts, municipalities, addressEditedByUser, setValue]);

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

  const formatFullAddress = (
    street: string,
    provId?: string,
    distId?: string,
    munId?: string,
    wardId?: string
  ) => {
    const provName = provinces.find((p) => p.id === provId)?.name;
    const distName = districts.find((d) => d.id === distId)?.name;
    const munName = municipalities.find((m) => m.id === munId)?.name;
    const wardMatch = wardId?.match(/-(\d+)$/);
    const wardLabel = wardMatch ? `Ward ${wardMatch[1]}` : '';
    const extra = [wardLabel, munName, distName, provName].filter(Boolean).join(', ');
    const base = String(street || '').trim();
    if (!extra) return base;
    if (!base) return extra;
    if (base.toLowerCase().includes(String(munName || '').toLowerCase()) && munName) return base;
    return `${base} (${extra})`;
  };

  const onSubmit = async (values: any) => {
    try {
      const tempSame = Boolean(values.temporary_same_as_permanent);
      const formattedPermAddress = formatFullAddress(
        values.address,
        values.province_id,
        values.district_id,
        values.municipality_id,
        values.ward_id
      );
      const formattedTempAddress = tempSame
        ? formattedPermAddress
        : formatFullAddress(
            values.temporary_address,
            values.temporary_province_id,
            values.temporary_district_id,
            values.temporary_municipality_id,
            values.temporary_ward_id
          );

      const res = await lbcApi.submitDonorApplication({
        ...values,
        age: Number(values.age),
        address: formattedPermAddress,
        last_donation_date: values.last_donation_date || undefined,
        availability: 'available',
        temporary_same_as_permanent: tempSame,
        temporary_province_id: tempSame ? values.province_id : values.temporary_province_id,
        temporary_district_id: tempSame ? values.district_id : values.temporary_district_id,
        temporary_municipality_id: tempSame ? values.municipality_id : values.temporary_municipality_id,
        temporary_ward_id: tempSame ? values.ward_id : values.temporary_ward_id,
        temporary_address: formattedTempAddress,
        profile_image: profileImageUrl,
      });
      const autoPublished = res.application?.status === 'approved' || Boolean(values.public_display_consent);
      setSubmitted(true);
      toast.success(
        autoPublished
          ? 'Your donor profile is now live in the public Donor Directory!'
          : 'Donor application submitted for administrator approval!'
      );
    } catch (err: any) {
      toast.error(err.message || 'Submission failed');
    }
  };

  const consented = Boolean(watch('public_display_consent'));

  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <Card>
          <CardContent className="pt-8 pb-8 text-center space-y-4">
            <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
            <h1 className="font-display text-2xl font-bold text-[#252525]">
              {consented ? 'Donor Profile Published' : 'Donor Application Submitted'}
            </h1>
            <p className="text-sm text-gray-600 max-w-md mx-auto">
              {consented ? (
                <>
                  Thank you for consenting to share your donor profile publicly. Your details are <strong>now visible in the public Donor Directory</strong>. Administrators may add a verified badge after review.
                </>
              ) : (
                <>
                  Your registration is saved as <strong>pending administrator approval</strong>. Because public display consent was not ticked, your details will not appear publicly until approved by an administrator.
                </>
              )}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              {user && (
                <Button asChild>
                  <Link to="/dashboard">View My Dashboard</Link>
                </Button>
              )}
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
              <strong>Auto-filled from your account:</strong> Your name, contact number, blood group, addresses, and last donation date have been fetched from your profile.
            </span>
          </div>
          <Link to="/dashboard" className="font-semibold underline whitespace-nowrap shrink-0">
            Update Account Profile
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-gray-700">
          <span>Already have a public account? Sign in to auto-fill your saved details automatically.</span>
          <Link to="/login" className="font-semibold text-[#D62828] hover:underline whitespace-nowrap shrink-0">
            Sign In &rarr;
          </Link>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Donor Information &amp; Privacy Preferences</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Full Name *</label>
                <Input placeholder="Full name" {...register('full_name')} />
                {errors.full_name && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.full_name.message)}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Age (Years) *</label>
                <Input type="number" min={18} max={65} placeholder="e.g., 24 (18–65)" {...register('age')} />
                {errors.age && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.age.message)}</p>}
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
                <label className="mb-1 block text-xs font-medium text-gray-700">Last Donation Date (Optional)</label>
                <Input type="date" {...register('last_donation_date')} />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-700">Profile Photo (Optional)</label>
                <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 text-xs text-gray-600 hover:bg-gray-50">
                  <Upload className="h-4 w-4 text-[#D62828]" />
                  <span>{uploading ? 'Uploading...' : profileImageUrl ? 'Photo Uploaded' : 'Upload JPG/PNG Photo'}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handlePhotoUpload} />
                </label>
              </div>
            </div>

            {/* Permanent Address */}
            <div className="space-y-3 pt-4 border-t border-gray-100">
              <p className="text-sm font-semibold text-[#252525]">Permanent Address *</p>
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
                <p className="text-xs text-[#A4161A]">Please select Permanent Province, District, and Municipality.</p>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Permanent Street / Tole Address <span className="text-gray-400 font-normal">(Optional — auto-filled)</span>
                </label>
                <Input
                  placeholder="Auto-filled from your selected Province, District, Municipality & Ward"
                  {...register('address', {
                    onChange: (e) => {
                      const val = String(e.target.value || '').trim();
                      setAddressEditedByUser(val.length > 0);
                    },
                  })}
                />
                <p className="mt-1 text-[11px] text-gray-500">
                  Automatically fills from the location selected above. You can optionally add a specific tole or landmark.
                </p>
                {errors.address && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.address.message)}</p>}
              </div>
            </div>

            {/* Temporary Address */}
            <div className="space-y-3 pt-4 border-t border-gray-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#252525]">Temporary Address</p>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#D62828]"
                    {...register('temporary_same_as_permanent')}
                  />
                  Same as Permanent Address
                </label>
              </div>

              {!tempSameAsPerm && (
                <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
                  <LocationSelector
                    includeWard
                    provinceId={watch('temporary_province_id') || ''}
                    districtId={watch('temporary_district_id') || ''}
                    municipalityId={watch('temporary_municipality_id') || ''}
                    wardId={watch('temporary_ward_id') || ''}
                    onChange={(next) => {
                      setValue('temporary_province_id', next.provinceId, { shouldValidate: true });
                      setValue('temporary_district_id', next.districtId, { shouldValidate: true });
                      setValue('temporary_municipality_id', next.municipalityId, { shouldValidate: true });
                      setValue('temporary_ward_id', next.wardId || '');
                    }}
                  />
                  {(errors.temporary_province_id || errors.temporary_district_id || errors.temporary_municipality_id) && (
                    <p className="text-xs text-[#A4161A]">Please select Temporary Province, District, and Municipality.</p>
                  )}
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">Temporary Street / Tole Address *</label>
                    <Input placeholder="Current living area, tole, or landmark" {...register('temporary_address')} />
                    {errors.temporary_address && (
                      <p className="mt-1 text-xs text-[#A4161A]">{String(errors.temporary_address.message)}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Donor Note / Bio (Optional)</label>
              <Textarea placeholder="Preferred hospital proximity or convenient hours..." {...register('description')} />
            </div>

            <div className="rounded-xl border border-gray-200 bg-[#F8F9FA] p-4 space-y-2.5 text-sm">
              <p className="font-semibold text-[#252525] text-xs">Privacy &amp; Public Directory Controls</p>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input type="checkbox" className="mt-1 accent-[#D62828]" {...register('public_display_consent')} />
                <span className="text-xs text-gray-700">
                  I consent to display my name, photo, blood group, and municipality immediately in the public LBC Nepal donor directory. (If left unchecked, administrator approval is required before appearing publicly.)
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
