import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Droplet, Eye, EyeOff, ShieldAlert, ShieldCheck } from 'lucide-react';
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

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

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
      navigate('/dashboard');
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
              src="/assets/lbc-logo-full.png"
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
            <Link to="/register" className="font-semibold text-[#D62828] hover:underline">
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
      navigate('/dashboard');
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
              src="/assets/lbc-logo-full.png"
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
                <Link to="/login" className="font-semibold text-[#D62828] hover:underline">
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

export function DeveloperLoginPage() {
  const { developerLogin, adminStatus, claimInitialAdmin } = useAuth();
  const navigate = useNavigate();
  const [showAdminClaim, setShowAdminClaim] = useState(false);
  const [claimForm, setClaimForm] = useState({ full_name: '', email: '', password: '', passcode: '' });
  const [claiming, setClaiming] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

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
      await developerLogin(values.email, values.password);
      toast.success('Authenticated into Developer & Admin Console');
      navigate('/lbc/developer');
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
      navigate('/lbc/developer');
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
                src="/assets/lbc-logo-full.png"
                alt="Laxmi Blood Connects"
                className="h-9 w-auto object-contain"
              />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#A4161A] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                <ShieldCheck className="h-3.5 w-3.5" />
                Developer Console
              </span>
            </div>
            <div>
              <CardTitle className="font-display text-2xl text-[#252525]">
                Admin &amp; Developer Sign In
              </CardTitle>
              <p className="text-xs text-gray-500 mt-1">
                Restricted operations portal at <code className="font-mono-num text-[#A4161A]">/lbc/developer</code>. Only accounts with the <strong>admin</strong> or <strong>super_admin</strong> role can enter.
              </p>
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
                <label className="mb-1 block text-xs font-medium text-gray-700">Administrator Email</label>
                <Input type="email" placeholder="admin@laxmibloodconnect.org" {...register('email')} />
                {errors.email && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.email.message)}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Password</label>
                <Input type="password" placeholder="Enter administrator password" {...register('password')} />
                {errors.password && <p className="mt-1 text-xs text-[#A4161A]">{String(errors.password.message)}</p>}
              </div>

              <Button type="submit" variant="secondary" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Verifying Credentials...' : 'Sign In to Developer Console'}
              </Button>
            </form>

            {isSupabaseConfigured && (
              <p className="text-[11px] text-gray-500 leading-relaxed bg-gray-50 border border-gray-200 rounded-md p-2.5">
                <strong>Using Supabase Auth?</strong> Newly created Auth users start as <code className="font-mono-num">registered_user</code>. Assign <code className="font-mono-num">super_admin</code> in <code className="font-mono-num">public.user_roles</code> using <code className="font-mono-num">006_grant_super_admin_template.sql</code> before signing in here.
              </p>
            )}

            <div className="pt-3 border-t border-gray-100 text-center">
              <Link to="/" className="text-xs text-gray-500 hover:text-[#252525] hover:underline">
                &larr; Return to Public Website
              </Link>
            </div>
          </CardContent>
        </Card>

        {!adminStatus.hasSuperAdmin && (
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
                    {claiming ? 'Creating Super Admin...' : 'Create & Open Developer Console'}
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

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
    }
    setSent(true);
    toast.success('If an account exists for that email, recovery instructions have been issued.');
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
                Recovery instructions have been queued for <strong>{email}</strong>. When running with Supabase Auth, check your inbox for the verification link.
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
              <Button type="submit" className="w-full">
                Send Recovery Link
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
