import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Droplet, Eye, EyeOff, KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, SelectField } from '@/src/components/ui/input';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { useAuth } from '@/src/context/AuthContext';
import { useLocations } from '@/src/hooks/useLocations';
import { BLOOD_GROUPS, getDonorEligibilityInfo } from '@/src/lib/utils';
import { loginSchema, registerSchema } from '@/src/lib/validation';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';

function getSafeNextPath(raw: string | null): string | null {
  const value = String(raw || '').trim();
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return null;
  }
  return value;
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get('next'));
  const registerHref = nextPath ? `/register?next=${encodeURIComponent(nextPath)}` : '/register';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: any) => {
    try {
      await login(values.email, values.password);
      toast.success('Signed in successfully');
      navigate(nextPath || '/dashboard', { replace: true });
    } catch (err: any) {
      toast.error(err.message || 'Sign in failed');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 space-y-6">
      <Card>
        <CardHeader>
          <div className="mb-2">
            <img
              src="/assets/lbc-logo-full.png?v=2"
              alt="Laxmi Blood Connects"
              className="h-9 w-auto object-contain"
            />
          </div>
          <CardTitle className="font-display text-2xl">Public User Sign In</CardTitle>
          <p className="text-sm text-gray-600">
            Sign in to view your saved profile, manage blood donation history, and auto-fill donor applications.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Email Address</label>
              <Input type="email" placeholder="you@example.com" {...register('email')} />
              {errors.email && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.email.message)}</p>}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Password</label>
              <Input type="password" placeholder="Enter your password" {...register('password')} />
              {errors.password && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.password.message)}</p>}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <div className="flex items-center justify-between text-xs text-gray-600 pt-3 border-t border-gray-100">
            <Link to={registerHref} className="font-semibold text-[#D62828] hover:underline">
              Create Public Account
            </Link>
            <Link to="/forgot-password" className="hover:underline">
              Password Recovery
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get('next'));
  const loginHref = nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login';
  const { provinces, districts, municipalities, getWardsForMunicipality } = useLocations();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const composePermanentAddress = (
    provinceId: string,
    districtId: string,
    municipalityId: string,
    wardId?: string
  ) => {
    const wardName = wardId
      ? getWardsForMunicipality(municipalityId).find((w) => w.id === wardId)?.name
      : '';
    const munName = municipalities.find((m) => m.id === municipalityId)?.name || '';
    const distName = districts.find((d) => d.id === districtId)?.name || '';
    const provName = provinces.find((p) => p.id === provinceId)?.name || '';
    return [wardName, munName, distName, provName].filter(Boolean).join(', ');
  };

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      date_of_birth: '',
      age: '',
      nagrita_number: '',
      blood_group: 'O+' as const,
      permanent_province_id: '',
      permanent_district_id: '',
      permanent_municipality_id: '',
      permanent_ward_id: '',
      permanent_address: '',
      temporary_same_as_permanent: true,
      temporary_province_id: '',
      temporary_district_id: '',
      temporary_municipality_id: '',
      temporary_ward_id: '',
      temporary_address: '',
      address: '',
      has_donated_before: false,
      last_donation_date: '',
      password: '',
      confirm_password: '',
    },
  });

  const tempSameAsPerm = watch('temporary_same_as_permanent');
  const hasDonatedBefore = watch('has_donated_before');
  const lastDonationDate = watch('last_donation_date');
  const eligibility = getDonorEligibilityInfo(
    hasDonatedBefore ? lastDonationDate : undefined,
    'available'
  );

  const onSubmit = async (values: any) => {
    const autoPermanentAddress =
      composePermanentAddress(
        values.permanent_province_id,
        values.permanent_district_id,
        values.permanent_municipality_id,
        values.permanent_ward_id
      ) || values.permanent_address || '';

    try {
      await registerUser({
        full_name: values.full_name,
        email: values.email,
        phone: values.phone,
        age: Number(values.age),
        nagrita_number: values.nagrita_number || '',
        blood_group: values.blood_group,
        permanent_province_id: values.permanent_province_id,
        permanent_district_id: values.permanent_district_id,
        permanent_municipality_id: values.permanent_municipality_id,
        permanent_ward_id: values.permanent_ward_id,
        permanent_address: autoPermanentAddress,
        temporary_same_as_permanent: Boolean(values.temporary_same_as_permanent),
        temporary_province_id: values.temporary_same_as_permanent
          ? values.permanent_province_id
          : values.temporary_province_id,
        temporary_district_id: values.temporary_same_as_permanent
          ? values.permanent_district_id
          : values.temporary_district_id,
        temporary_municipality_id: values.temporary_same_as_permanent
          ? values.permanent_municipality_id
          : values.temporary_municipality_id,
        temporary_ward_id: values.temporary_same_as_permanent
          ? values.permanent_ward_id
          : values.temporary_ward_id,
        temporary_address: values.temporary_same_as_permanent
          ? autoPermanentAddress
          : values.temporary_address,
        address: values.address || autoPermanentAddress,
        has_donated_before: Boolean(values.has_donated_before),
        last_donation_date: values.has_donated_before ? values.last_donation_date || '' : '',
        password: values.password,
      });
      toast.success('Account created! Your details are saved for quick blood donation.');
      navigate(nextPath || '/dashboard', { replace: true });
    } catch (err: any) {
      toast.error(err.message || 'Registration failed');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-10">
      <Card>
        <CardHeader>
          <div className="mb-2">
            <img
              src="/assets/lbc-logo-full.png?v=2"
              alt="Laxmi Blood Connects"
              className="h-9 w-auto object-contain"
            />
          </div>
          <CardTitle className="font-display text-2xl sm:text-3xl">
            Create Your Public Account
          </CardTitle>
          <p className="text-sm text-gray-600">
            Save your full contact, permanent &amp; temporary address (all 7 provinces, 77 districts &amp; 753 municipalities of Nepal), blood group, and donation history once. When you choose Donate Blood later, your form fills automatically.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
            {/* 1. Personal & Contact Details */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wide text-[#A4161A] border-b border-gray-200 pb-1.5">
                1. Personal &amp; Contact Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="sm:col-span-2 lg:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-gray-700">Full Name *</label>
                  <Input placeholder="Enter your full legal name" {...register('full_name')} />
                  {errors.full_name && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.full_name.message)}</p>}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Blood Group *</label>
                  <SelectField {...register('blood_group')}>
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </SelectField>
                  {errors.blood_group && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.blood_group.message)}</p>}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Email Address *</label>
                  <Input type="email" placeholder="you@example.com" {...register('email')} />
                  {errors.email && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.email.message)}</p>}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Phone Number *</label>
                  <Input placeholder="+977-98..." {...register('phone')} />
                  {errors.phone && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.phone.message)}</p>}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Age *</label>
                  <Input
                    type="number"
                    min={1}
                    max={120}
                    step={1}
                    placeholder="Enter your age"
                    {...register('age')}
                  />
                  {errors.age && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.age.message)}</p>}
                </div>

                <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-gray-200 bg-[#F8F9FA] p-4">
                  <label className="mb-1.5 block text-sm font-semibold text-gray-800">
                    Nagrita Number (Citizenship Number) <span className="font-normal text-gray-500">(Optional)</span>
                  </label>
                  <Input
                    placeholder="e.g., 19-01-75-01234"
                    {...register('nagrita_number')}
                  />
                  <p className="mt-1.5 text-xs text-gray-600">
                    Used privately by Laxmi Blood Connect administrators for identity verification. Never displayed publicly.
                  </p>
                  {errors.nagrita_number && (
                    <p className="mt-1 text-xs text-[#A4161A]">{String(errors.nagrita_number.message)}</p>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Permanent Address */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wide text-[#A4161A] border-b border-gray-200 pb-1.5">
                2. Permanent Address (Nepal)
              </h3>
              <LocationSelector
                includeWard
                provinceId={watch('permanent_province_id')}
                districtId={watch('permanent_district_id')}
                municipalityId={watch('permanent_municipality_id')}
                wardId={watch('permanent_ward_id')}
                onChange={(next) => {
                  setValue('permanent_province_id', next.provinceId, { shouldValidate: true });
                  setValue('permanent_district_id', next.districtId, { shouldValidate: true });
                  setValue('permanent_municipality_id', next.municipalityId, { shouldValidate: true });
                  setValue('permanent_ward_id', next.wardId || '', { shouldValidate: true });
                  setValue(
                    'permanent_address',
                    composePermanentAddress(
                      next.provinceId,
                      next.districtId,
                      next.municipalityId,
                      next.wardId
                    )
                  );
                }}
              />
              {(errors.permanent_province_id ||
                errors.permanent_district_id ||
                errors.permanent_municipality_id ||
                errors.permanent_ward_id) && (
                <p className="text-xs text-[#A4161A]">
                  Please select Permanent Province, District, Local Municipality, and Ward.
                </p>
              )}
            </div>

            {/* 3. Temporary Address */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-1.5">
                <h3 className="text-sm font-bold uppercase tracking-wide text-[#A4161A]">
                  3. Temporary / Current Address
                </h3>
                <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#D62828]"
                    {...register('temporary_same_as_permanent')}
                  />
                  Same as permanent address
                </label>
              </div>

              {!tempSameAsPerm && (
                <div className="space-y-4 rounded-xl border border-gray-200 bg-[#F8F9FA] p-4">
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
                  {(errors.temporary_province_id ||
                    errors.temporary_district_id ||
                    errors.temporary_municipality_id) && (
                    <p className="text-xs text-[#A4161A]">
                      Please select Temporary Province, District, and Local Municipality.
                    </p>
                  )}
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">
                      Temporary Street / Tole Address *
                    </label>
                    <Input placeholder="e.g., Current hostel, ward, or landmark" {...register('temporary_address')} />
                    {errors.temporary_address && (
                      <p className="mt-1 text-xs text-[#A4161A]">{String(errors.temporary_address.message)}</p>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  General Address / Nearby Landmark (Optional)
                </label>
                <Input placeholder="Optional landmark or extra directions" {...register('address')} />
              </div>
            </div>

            {/* 4. Blood Donation History */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wide text-[#A4161A] border-b border-gray-200 pb-1.5 flex items-center gap-1.5">
                <Droplet className="h-4 w-4" />
                4. Recent Blood Donation History
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-gray-200 bg-[#F8F9FA] p-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-gray-700">Have you donated blood before?</p>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="radio"
                        checked={!hasDonatedBefore}
                        onChange={() => {
                          setValue('has_donated_before', false, { shouldValidate: true });
                          setValue('last_donation_date', '');
                        }}
                        className="accent-[#D62828]"
                      />
                      No, I haven&apos;t donated yet
                    </label>
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="radio"
                        checked={hasDonatedBefore}
                        onChange={() => setValue('has_donated_before', true, { shouldValidate: true })}
                        className="accent-[#D62828]"
                      />
                      Yes, I have donated
                    </label>
                  </div>
                </div>

                {hasDonatedBefore && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">
                      Last Blood Donation Date <span className="font-normal text-gray-500">(Optional)</span>
                    </label>
                    <Input type="date" {...register('last_donation_date')} />
                    {errors.last_donation_date && (
                      <p className="mt-1 text-xs text-[#A4161A]">{String(errors.last_donation_date.message)}</p>
                    )}
                    {eligibility.inRecoveryWindow && eligibility.nextEligibleDateFormatted ? (
                      <p className="mt-1 text-xs text-amber-700">
                        Recovery period active: eligible to donate again on <strong>{eligibility.nextEligibleDateFormatted}</strong> (3 months from last donation).
                      </p>
                    ) : lastDonationDate ? (
                      <p className="mt-1 text-xs text-emerald-700">
                        More than 3 months have passed — eligible to donate now!
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            {/* 5. Account Password */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wide text-[#A4161A] border-b border-gray-200 pb-1.5">
                5. Account Password
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">ID Password *</label>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Minimum 8 characters"
                      className="pr-10"
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-500 hover:text-gray-800"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.password.message)}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Confirm Password *</label>
                  <div className="relative">
                    <Input
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="Re-enter your password"
                      className="pr-10"
                      {...register('confirm_password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-500 hover:text-gray-800"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.confirm_password && (
                    <p className="mt-1 text-xs text-[#A4161A]">{String(errors.confirm_password.message)}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-gray-100">
              <p className="text-xs text-gray-600">
                Already have an account?{' '}
                <Link to={loginHref} className="font-semibold text-[#D62828] hover:underline">
                  Sign In
                </Link>
              </p>
              <Button type="submit" size="lg" disabled={isSubmitting}>
                {isSubmitting ? 'Creating Account...' : 'Create Account & Save Profile'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export function DeveloperLoginPage({
  portalType = 'admin',
}: {
  portalType?: 'admin' | 'super_admin';
}) {
  const { developerLogin, adminStatus, claimInitialAdmin } = useAuth();
  const navigate = useNavigate();
  const [showAdminClaim, setShowAdminClaim] = useState(false);
  const [claimForm, setClaimForm] = useState({ full_name: '', email: '', password: '', passcode: '' });
  const [claiming, setClaiming] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const isSuperPortal = portalType === 'super_admin';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: any) => {
    setAuthError(null);
    try {
      await developerLogin(values.email, values.password, portalType);
      toast.success(
        isSuperPortal
          ? 'Signed in to Super Admin Console'
          : 'Signed in to Admin Panel'
      );
      navigate('/admin');
    } catch (err: any) {
      const msg = err.message || 'Administrator sign in failed';
      setAuthError(msg);
      toast.error(msg);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaiming(true);
    try {
      await claimInitialAdmin(claimForm);
      toast.success('Super Admin account created and signed in.');
      navigate('/admin');
    } catch (err: any) {
      toast.error(err.message || 'Failed to setup admin');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <Card className="border-gray-300 shadow-sm">
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between">
              <img
                src="/assets/lbc-logo-full.png?v=2"
                alt="Laxmi Blood Connects"
                className="h-9 w-auto object-contain"
              />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#A4161A] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                <ShieldCheck className="h-3.5 w-3.5" />
                {isSuperPortal ? 'Super Admin' : 'Admin Portal'}
              </span>
            </div>
            <div>
              <CardTitle className="font-display text-2xl text-[#252525]">
                {isSuperPortal ? 'Super Admin Sign In' : 'Admin Sign In'}
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#A4161A]"
              >
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{authError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  {isSuperPortal ? 'Super Admin Email' : 'Admin Email'}
                </label>
                <Input type="email" placeholder="admin@laxmibloodconnect.org" {...register('email')} />
                {errors.email && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.email.message)}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Password</label>
                <Input type="password" placeholder="Enter password" {...register('password')} />
                {errors.password && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.password.message)}</p>}
              </div>

              <Button type="submit" variant="secondary" className="w-full" disabled={isSubmitting}>
                {isSubmitting
                  ? 'Verifying Credentials...'
                  : isSuperPortal
                    ? 'Sign In as Super Admin'
                    : 'Sign In as Admin'}
              </Button>
            </form>

            <div className="pt-3 border-t border-gray-100 text-center">
              <Link to="/" className="text-xs text-gray-500 hover:text-[#252525] hover:underline">
                &larr; Return to Public Website
              </Link>
            </div>
          </CardContent>
        </Card>

        {isSuperPortal && !adminStatus.hasSuperAdmin && (
          <Card className="border-amber-300 bg-amber-50/50">
            <CardContent className="pt-6 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#252525]">Initial Super Admin Setup Available</h3>
                  <p className="text-xs text-gray-600">
                    No Super Admin account exists yet. Claim the primary administrator account once here to manage all site content, approvals, and records.
                  </p>
                </div>
              </div>

              {!showAdminClaim ? (
                <Button size="sm" variant="secondary" onClick={() => setShowAdminClaim(true)}>
                  Claim First Super Admin Account
                </Button>
              ) : (
                <form onSubmit={handleClaimAdmin} className="space-y-3 pt-2">
                  <Input
                    placeholder="Administrator Full Name"
                    value={claimForm.full_name}
                    onChange={(e) => setClaimForm((f) => ({ ...f, full_name: e.target.value }))}
                    required
                  />
                  <Input
                    type="email"
                    placeholder="Admin Email"
                    value={claimForm.email}
                    onChange={(e) => setClaimForm((f) => ({ ...f, email: e.target.value }))}
                    required
                  />
                  <Input
                    type="password"
                    placeholder="Choose Strong Password (8+ chars)"
                    value={claimForm.password}
                    onChange={(e) => setClaimForm((f) => ({ ...f, password: e.target.value }))}
                    required
                    minLength={8}
                  />
                  {adminStatus.envPasscodeConfigured && (
                    <Input
                      type="password"
                      placeholder="Server Admin Passcode"
                      value={claimForm.passcode}
                      onChange={(e) => setClaimForm((f) => ({ ...f, passcode: e.target.value }))}
                      required
                    />
                  )}
                  <Button type="submit" size="sm" className="w-full" disabled={claiming}>
                    {claiming ? 'Creating Super Admin...' : 'Create & Open Admin Panel'}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return;
    setSubmitting(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) {
          toast.error(error.message);
          return;
        }
      }
      setSent(true);
      toast.success('If an account exists for that email, recovery instructions have been issued.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send password recovery email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-2xl">Password Recovery</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {sent ? (
            <div className="space-y-3 text-sm text-gray-700">
              <p>
                Recovery instructions have been sent to <strong>{email.trim()}</strong>. Open the email and click the reset password link (check your spam/junk folder if you do not see it).
              </p>
              <Button asChild variant="outline" className="w-full">
                <Link to="/login">Return to Sign In</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <p className="text-sm text-gray-600">
                Enter your registered email address to receive a password recovery link.
              </p>
              <Input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? 'Sending Recovery Link...' : 'Send Recovery Link'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function ResetPasswordPage() {
  const { clearPasswordRecovery, refreshUser } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    let active = true;

    const initRecovery = async () => {
      const hashStr = window.location.hash.startsWith('#')
        ? window.location.hash.slice(1)
        : window.location.hash;
      const hashParams = new URLSearchParams(hashStr);
      const searchParams = new URLSearchParams(window.location.search);

      const urlError =
        hashParams.get('error_description') ||
        searchParams.get('error_description') ||
        hashParams.get('error') ||
        searchParams.get('error');

      if (urlError) {
        clearPasswordRecovery();
        if (active) {
          setLinkError(decodeURIComponent(urlError.replace(/\+/g, ' ')));
          setCheckingSession(false);
        }
        return;
      }

      if (!isSupabaseConfigured || !supabase) {
        if (active) {
          setLinkError('Password reset requires Supabase Auth to be configured.');
          setCheckingSession(false);
        }
        return;
      }

      const tokenHash = searchParams.get('token_hash');
      const urlType = searchParams.get('type') || hashParams.get('type');
      const pkceCode = searchParams.get('code');

      try {
        if (tokenHash && urlType === 'recovery') {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: 'recovery',
          });
          if (error) throw error;
          if (active) {
            setSessionReady(true);
            setCheckingSession(false);
          }
          return;
        }

        const { data: initialData } = await supabase.auth.getSession();
        if (initialData.session) {
          if (active) {
            setSessionReady(true);
            setCheckingSession(false);
          }
          return;
        }

        // Wait briefly for Supabase detectSessionInUrl to finish processing #access_token or ?code=
        if (pkceCode || urlType === 'recovery' || hashParams.get('access_token')) {
          let settled = false;
          const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
            if (!active || settled) return;
            if ((event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') && session) {
              settled = true;
              setSessionReady(true);
              setCheckingSession(false);
              sub.subscription.unsubscribe();
            }
          });

          window.setTimeout(async () => {
            if (!active || settled || !supabase) return;
            const { data: retryData } = await supabase.auth.getSession();
            settled = true;
            sub.subscription.unsubscribe();
            if (!active) return;
            if (retryData.session) {
              setSessionReady(true);
            } else {
              clearPasswordRecovery();
              setLinkError('This password recovery link is invalid or has expired. Please request a new one.');
            }
            setCheckingSession(false);
          }, 2000);
          return;
        }

        clearPasswordRecovery();
        if (active) {
          setLinkError('No active password recovery link was found. Please request a new reset email.');
          setCheckingSession(false);
        }
      } catch (err: any) {
        clearPasswordRecovery();
        if (active) {
          setLinkError(err?.message || 'This password recovery link is invalid or has expired.');
          setCheckingSession(false);
        }
      }
    };

    void initRecovery();
    return () => {
      active = false;
    };
  }, [clearPasswordRecovery]);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error('New password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    if (!supabase) {
      toast.error('Supabase Auth is not configured.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast.error(error.message);
        return;
      }
      clearPasswordRecovery();
      await refreshUser();
      window.history.replaceState({}, document.title, '/reset-password');
      setUpdated(true);
      toast.success('Your password has been updated successfully.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <Card>
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#FDF2F2] text-[#D62828]">
            <KeyRound className="h-5 w-5" />
          </div>
          <CardTitle className="font-display text-2xl">Reset Password</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {checkingSession ? (
            <div className="space-y-3 py-4" aria-label="Verifying recovery link">
              <div className="h-4 w-3/4 rounded bg-gray-200/80 animate-pulse" />
              <div className="h-10 w-full rounded-lg bg-gray-200/70 animate-pulse" />
              <div className="h-10 w-full rounded-lg bg-gray-200/70 animate-pulse" />
              <p className="text-xs text-gray-500 pt-1">Verifying your recovery link...</p>
            </div>
          ) : updated ? (
            <div className="space-y-4 text-sm text-gray-700">
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
                <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                <p>Your password has been reset successfully. You can now continue using your account.</p>
              </div>
              <div className="flex flex-col gap-2">
                <Button asChild className="w-full">
                  <Link to="/dashboard">Go to My Dashboard</Link>
                </Button>
                <Button asChild variant="outline" className="w-full">
                  <Link to="/login">Go to Sign In</Link>
                </Button>
              </div>
            </div>
          ) : sessionReady ? (
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <p className="text-sm text-gray-600">
                Enter a new password for your Laxmi Blood Connects account (at least 8 characters).
              </p>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">New Password</label>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Confirm New Password</label>
                <div className="relative">
                  <Input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Re-enter your new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? 'Updating Password...' : 'Save New Password'}
              </Button>
            </form>
          ) : (
            <div className="space-y-4 text-sm text-gray-700">
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-[#A4161A]">
                {linkError || 'This password recovery link is invalid or has expired.'}
              </div>
              <Button asChild className="w-full" onClick={clearPasswordRecovery}>
                <Link to="/forgot-password">Request New Recovery Link</Link>
              </Button>
              <Button asChild variant="outline" className="w-full" onClick={clearPasswordRecovery}>
                <Link to="/login">Return to Sign In</Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
