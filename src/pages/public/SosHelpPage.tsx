import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Droplet,
  ExternalLink,
  MapPin,
  MessageCircle,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { lbcApi } from '@/src/services/api';
import {
  BLOOD_GROUPS,
  formatDate,
  getTelHref,
  getWhatsAppUrl,
  isSafeHttpUrl,
  PRIMARY_PHONE,
  SECONDARY_PHONE,
} from '@/src/lib/utils';
import type { BloodRequest } from '@/src/types/lbc';

export function SosHelpPage() {
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGroup, setSelectedGroup] = useState<string>('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await lbcApi.getVerifiedSosRequests();
      setRequests(res.requests || []);
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = selectedGroup
    ? requests.filter((r) => r.required_blood_group === selectedGroup)
    : requests;

  const urgencyBadge = (urgency?: string) => {
    switch (urgency) {
      case 'critical':
        return 'bg-red-600 text-white';
      case 'urgent':
        return 'bg-amber-500 text-white';
      default:
        return 'bg-sky-600 text-white';
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Emergency Header Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#B70D14] via-[#D62828] to-[#8F0E13] text-white p-6 sm:p-8 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-50">
              <AlertTriangle className="h-4 w-4 text-amber-300" />
              <span>Verified Emergency Blood Requests</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight">
              SOS Help Center
            </h1>
            <p className="text-sm sm:text-base text-red-50/95 leading-relaxed">
              Every patient listed below has been verified by an LBC administrator. If your blood group matches, please call or message them directly to help save a life.
            </p>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
            <div className="rounded-xl bg-black/20 border border-white/20 px-4 py-2.5 lg:text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-red-100">
                LBC Primary Helpline
              </p>
              <p className="font-mono-num text-lg font-extrabold text-white">{PRIMARY_PHONE}</p>
              <p className="font-mono-num text-[11px] text-red-100/90">
                Secondary: {SECONDARY_PHONE}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={getTelHref(PRIMARY_PHONE)}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-bold text-[#A4161A] hover:bg-red-50 transition-colors"
              >
                <PhoneCall className="h-4 w-4" />
                Call LBC Desk
              </a>
              <Button
                asChild
                variant="outline"
                className="border-white/50 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              >
                <Link to="/donors#request-blood">Request Blood</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Refresh Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedGroup('')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
              selectedGroup === ''
                ? 'bg-[#A4161A] border-[#A4161A] text-white'
                : 'bg-white border-gray-200 text-gray-700 hover:border-[#A4161A] hover:text-[#A4161A]'
            }`}
          >
            All ({requests.length})
          </button>
          {BLOOD_GROUPS.map((bg) => {
            const count = requests.filter((r) => r.required_blood_group === bg).length;
            return (
              <button
                key={bg}
                type="button"
                onClick={() => setSelectedGroup(bg)}
                className={`rounded-lg px-3 py-1.5 font-mono-num text-xs font-extrabold border transition-colors cursor-pointer ${
                  selectedGroup === bg
                    ? 'bg-[#A4161A] border-[#A4161A] text-white'
                    : count > 0
                      ? 'bg-red-50 border-red-200 text-[#D62828] hover:border-[#A4161A]'
                      : 'bg-white border-gray-200 text-gray-400 hover:border-gray-300'
                }`}
              >
                {bg}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={load}
          disabled={loading}
          className="shrink-0 self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Verified Requests Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div key={i} className="h-64 rounded-2xl bg-gray-200 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-4">
            <ShieldCheck className="h-12 w-12 text-emerald-600 mx-auto" />
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-[#252525]">
                {selectedGroup
                  ? `No verified ${selectedGroup} emergency requests right now`
                  : 'No active verified SOS requests right now'}
              </h2>
              <p className="text-sm text-gray-600 max-w-md mx-auto">
                Verified blood requests appear here as soon as an LBC administrator approves them. If you need blood urgently, submit a request or call our primary helpline.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Button asChild>
                <Link to="/donors#request-blood">Submit Blood Request</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/donor-register">Register as Donor</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((req) => (
            <Card
              key={req.id}
              className="border-2 border-red-200 shadow-sm hover:shadow-md transition-shadow overflow-hidden"
            >
              <div className="bg-red-50/80 border-b border-red-100 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                    <ShieldCheck className="h-3 w-3" />
                    Verified
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${urgencyBadge(
                      req.urgency
                    )}`}
                  >
                    {req.urgency}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 font-mono-num text-xl font-extrabold text-[#D62828]">
                  <Droplet className="h-5 w-5 fill-[#D62828]" />
                  {req.required_blood_group}
                </span>
              </div>

              <CardContent className="pt-5 space-y-4">
                <div className="space-y-1">
                  <h2 className="font-display text-xl font-bold text-[#1F242D]">
                    {req.patient_name}
                  </h2>
                  <p className="text-sm font-semibold text-[#A4161A]">
                    {req.units_needed} unit{req.units_needed > 1 ? 's' : ''} needed
                    {req.blood_component ? ` · ${req.blood_component}` : ''}
                  </p>
                </div>

                <div className="space-y-2 text-sm text-gray-700">
                  <p className="flex items-start gap-2">
                    <Building2 className="h-4 w-4 text-[#D62828] shrink-0 mt-0.5" />
                    <span>
                      <strong>{req.hospital_name}</strong>
                      {req.department ? ` · ${req.department}` : ''}
                      {req.bed_number ? ` · Bed: ${req.bed_number}` : ''}
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-[#D62828] shrink-0 mt-0.5" />
                    <span>{req.location}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-[#D62828] shrink-0" />
                    <span>
                      Required Date: <strong>{formatDate(req.required_date)}</strong>
                    </span>
                  </p>
                </div>

                {req.additional_info && (
                  <p className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-700 leading-relaxed">
                    {req.additional_info}
                  </p>
                )}

                {req.requisition_photo_url && isSafeHttpUrl(req.requisition_photo_url) && (
                  <a
                    href={req.requisition_photo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#026AA7] hover:underline"
                  >
                    View Hospital Request Form
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}

                <div className="rounded-xl border border-gray-200 bg-[#F8F9FA] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Patient / Attendant Contact
                    </span>
                    <span className="font-mono-num text-base font-extrabold text-[#1F242D]">
                      {req.contact_details}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={getTelHref(req.contact_details)}
                      className="inline-flex flex-1 min-w-[130px] items-center justify-center gap-2 rounded-lg bg-[#D62828] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#A4161A] transition-colors"
                    >
                      <PhoneCall className="h-4 w-4" />
                      Call Now
                    </a>
                    <a
                      href={getWhatsAppUrl(
                        req.contact_details,
                        `Hello, I saw your verified SOS blood request on Laxmi Blood Connect for ${req.patient_name} (${req.required_blood_group}${req.blood_component ? ` · ${req.blood_component}` : ''}) at ${req.hospital_name}. I would like to help.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 min-w-[130px] items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition-colors"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp
                    </a>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
