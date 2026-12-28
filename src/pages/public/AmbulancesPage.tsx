import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, LogIn, MapPin, PhoneCall, Plus, Search, ShieldCheck, User, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { LocationSelector } from '@/src/components/common/LocationSelector';
import { StatusTag } from '@/src/components/common/StatusTag';
import { useAuth } from '@/src/context/AuthContext';
import { lbcApi } from '@/src/services/api';
import { getTelHref, sanitizeDisplayPhone } from '@/src/lib/utils';
import type { AmbulanceService } from '@/src/types/lbc';

const EMPTY_SUBMISSION = {
  service_name: '',
  provider_name: '',
  authorized_person: '',
  vehicle_number: '',
  contact_number: '',
  province_id: '',
  district_id: '',
  municipality_id: '',
  address: '',
  service_details: '',
  availability_status: 'available' as 'available' | 'on_call' | 'unavailable',
};

export function AmbulancesPage() {
  const { user, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [ambulances, setAmbulances] = useState<AmbulanceService[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState({ provinceId: '', districtId: '', municipalityId: '' });

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [signInPromptOpen, setSignInPromptOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(EMPTY_SUBMISSION);

  const load = async () => {
    setLoading(true);
    try {
      const ambRes = await lbcApi.getAmbulances({
        province_id: loc.provinceId,
        district_id: loc.districtId,
        municipality_id: loc.municipalityId,
      });
      setAmbulances(ambRes.ambulances);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.provinceId, loc.districtId, loc.municipalityId]);

  // Automatically open registration form when returning from sign-in/register with ?add=1
  useEffect(() => {
    if (authLoading) return;
    if (searchParams.get('add') === '1') {
      if (user) {
        setForm((prev) => ({
          ...prev,
          authorized_person: prev.authorized_person || user.full_name || '',
          contact_number: prev.contact_number || user.phone || '',
        }));
        setAddModalOpen(true);
        const next = new URLSearchParams(searchParams);
        next.delete('add');
        setSearchParams(next, { replace: true });
      } else {
        setSignInPromptOpen(true);
      }
    }
  }, [authLoading, searchParams, setSearchParams, user]);

  const handleAddAmbulanceClick = () => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        authorized_person: prev.authorized_person || user.full_name || '',
        contact_number: prev.contact_number || user.phone || '',
      }));
      setAddModalOpen(true);
    } else {
      setSignInPromptOpen(true);
    }
  };

  const handleSubmitAmbulance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.service_name.trim() || !form.provider_name.trim() || !form.contact_number.trim()) {
      toast.error('Service name, provider organization, and contact number are required.');
      return;
    }
    if (!form.vehicle_number.trim()) {
      toast.error('Vehicle number is required.');
      return;
    }
    setSubmitting(true);
    try {
      await lbcApi.submitUserAmbulance({
        ...form,
        service_name: form.service_name.trim(),
        provider_name: form.provider_name.trim(),
        authorized_person: form.authorized_person.trim(),
        vehicle_number: form.vehicle_number.trim(),
        contact_number: form.contact_number.trim(),
        address: form.address.trim(),
        service_details: form.service_details.trim(),
      });
      toast.success('Ambulance submitted! It will appear publicly once verified and approved by an admin.');
      setForm(EMPTY_SUBMISSION);
      setAddModalOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to submit ambulance registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredAmbulances = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return ambulances;
    return ambulances.filter((a) =>
      [
        a.service_name,
        a.provider_name,
        a.authorized_person,
        a.contact_number,
        a.address,
        a.district_name,
        a.municipality_name,
        a.province_name,
        a.service_details,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle))
    );
  }, [ambulances, q]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-8">
      {/* Direct Emergency 102 & Add Ambulance Banner */}
      <div className="rounded-2xl bg-[#A4161A] text-white p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-red-200">24/7 Emergency Support</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Emergency Ambulance Directory
          </h1>
          <p className="text-base text-red-100">
            Search verified ambulance service or call 102
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            href="tel:102"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-bold text-[#A4161A] hover:bg-red-50 transition-colors shadow-xs"
          >
            <PhoneCall className="h-4 w-4" />
            Call 102
          </a>
          <button
            type="button"
            onClick={handleAddAmbulanceClick}
            className="inline-flex items-center gap-2 rounded-lg border-2 border-white/80 bg-white/10 px-4 py-2 text-sm font-bold text-white hover:bg-white hover:text-[#A4161A] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Your Ambulance
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
              <Input
                className="pl-9"
                placeholder="Search verified ambulance service or call 102"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && load()}
              />
            </div>
            <Button type="button" onClick={load}>
              <Search className="h-4 w-4" />
              Search
            </Button>
          </div>
          <LocationSelector
            allowAll
            provinceId={loc.provinceId}
            districtId={loc.districtId}
            municipalityId={loc.municipalityId}
            onChange={(next) =>
              setLoc({
                provinceId: next.provinceId,
                districtId: next.districtId,
                municipalityId: next.municipalityId,
              })
            }
          />
        </CardContent>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-xl bg-gray-200 animate-pulse" />
          ))}
        </div>
      ) : filteredAmbulances.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-base text-gray-600">
            No ambulances match your search or location filters.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAmbulances.map((amb) => {
            const safePhone = sanitizeDisplayPhone(amb.contact_number, '102');
            const fullLocationParts = [
              amb.address,
              amb.municipality_name,
              amb.district_name,
              amb.province_name,
            ].filter(Boolean);
            return (
              <Card key={amb.id} className="flex flex-col">
                <CardContent className="pt-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="font-display text-lg font-bold text-[#252525] leading-snug">
                          {amb.service_name}
                        </h2>
                        {amb.provider_name && (
                          <p className="text-xs font-medium text-gray-600 flex items-center gap-1.5 mt-1">
                            <Building2 className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                            <span>{amb.provider_name}</span>
                          </p>
                        )}
                      </div>
                      <StatusTag status={amb.availability_status} />
                    </div>

                    <div className="space-y-2 rounded-lg bg-[#F8F9FA] border border-gray-200/80 p-3 text-xs text-gray-700">
                      {amb.authorized_person && (
                        <p className="flex items-start gap-2">
                          <User className="h-3.5 w-3.5 shrink-0 text-[#D62828] mt-0.5" />
                          <span>
                            <strong className="text-gray-900">Authorized Person:</strong> {amb.authorized_person}
                          </span>
                        </p>
                      )}
                      {fullLocationParts.length > 0 && (
                        <div className="flex items-start gap-2">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D62828] mt-0.5" />
                          <div className="space-y-0.5">
                            {amb.address && (
                              <p><strong className="text-gray-900">Place / Area:</strong> {amb.address}</p>
                            )}
                            {amb.municipality_name && (
                              <p><strong className="text-gray-900">Municipality:</strong> {amb.municipality_name}</p>
                            )}
                            {amb.district_name && (
                              <p><strong className="text-gray-900">District:</strong> {amb.district_name}</p>
                            )}
                            {amb.province_name && (
                              <p><strong className="text-gray-900">Province:</strong> {amb.province_name}</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {amb.service_details && (
                      <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                        {amb.service_details}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
                    <p className="font-mono-num text-sm font-bold text-[#252525]">{safePhone}</p>
                    <a
                      href={getTelHref(safePhone)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A4161A] shrink-0"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      Call
                    </a>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Sign In Required Prompt for Add Your Ambulance */}
      <Dialog open={signInPromptOpen} onOpenChange={setSignInPromptOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <LogIn className="h-5 w-5 text-[#A4161A]" />
              First sign in to add your ambulance
            </DialogTitle>
            <DialogDescription>
              Please sign in or create a free account first. Once signed in, the ambulance registration form will open automatically for submission to the admin team.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button asChild variant="outline">
              <Link to="/register?next=%2Fambulances%3Fadd%3D1">
                <UserPlus className="h-4 w-4" />
                Create Account
              </Link>
            </Button>
            <Button asChild>
              <Link to="/login?next=%2Fambulances%3Fadd%3D1">
                <LogIn className="h-4 w-4" />
                Sign In
              </Link>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Ambulance Registration Dialog (Authenticated Users -> Admin Review Queue) */}
      <Dialog open={addModalOpen} onOpenChange={setAddModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Your Ambulance</DialogTitle>
            <DialogDescription>
              Submit your ambulance details for admin verification. It will appear in the public directory only after approval.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitAmbulance} className="space-y-4">
            <div className="rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-[#7F1D1D] flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-[#A4161A] shrink-0 mt-0.5" />
              <span>
                Your vehicle number is compulsory for verification and is kept strictly private — it is only visible inside the Admin Panel.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Ambulance Service Name *</label>
                <Input
                  required
                  placeholder="e.g., Sarlahi Red Cross Ambulance"
                  value={form.service_name}
                  onChange={(e) => setForm((f) => ({ ...f, service_name: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Provider / Organization *</label>
                <Input
                  required
                  placeholder="e.g., Hospital, NGO, or Private"
                  value={form.provider_name}
                  onChange={(e) => setForm((f) => ({ ...f, provider_name: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Authorized Person / Driver Name</label>
                <Input
                  placeholder="Driver or coordinator name"
                  value={form.authorized_person}
                  onChange={(e) => setForm((f) => ({ ...f, authorized_person: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Vehicle Number * <span className="text-[11px] font-normal text-gray-500">(Admin only)</span>
                </label>
                <Input
                  required
                  placeholder="e.g., Madhesh 02-001 Jha 1234"
                  value={form.vehicle_number}
                  onChange={(e) => setForm((f) => ({ ...f, vehicle_number: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Emergency Contact Number *</label>
                <Input
                  required
                  placeholder="+977-98..."
                  value={form.contact_number}
                  onChange={(e) => setForm((f) => ({ ...f, contact_number: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Availability Status</label>
                <SelectField
                  value={form.availability_status}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      availability_status: e.target.value as 'available' | 'on_call' | 'unavailable',
                    }))
                  }
                >
                  <option value="available">Available</option>
                  <option value="on_call">On Call</option>
                  <option value="unavailable">Unavailable</option>
                </SelectField>
              </div>
            </div>

            <LocationSelector
              provinceId={form.province_id}
              districtId={form.district_id}
              municipalityId={form.municipality_id}
              onChange={(next) =>
                setForm((f) => ({
                  ...f,
                  province_id: next.provinceId,
                  district_id: next.districtId,
                  municipality_id: next.municipalityId,
                }))
              }
            />

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Station / Area Address</label>
              <Input
                placeholder="Ward, Tole, Town, or Hospital Gate"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Service Details &amp; Equipment (Optional)</label>
              <Textarea
                rows={2}
                placeholder="e.g., Oxygen cylinder, stretcher, 24/7 dispatch, blood transport cooler..."
                value={form.service_details}
                onChange={(e) => setForm((f) => ({ ...f, service_details: e.target.value }))}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAddModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit for Admin Approval'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
