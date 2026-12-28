import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Clock,
  Droplet,
  ExternalLink,
  Eye,
  FileText,
  MapPin,
  Maximize2,
  MessageCircle,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { lbcApi } from '@/src/services/api';
import {
  BLOOD_GROUPS,
  formatDate,
  getTelHref,
  getWhatsAppUrl,
  isSafeHttpUrl,
  isSafeImageUrl,
  PRIMARY_PHONE,
  SECONDARY_PHONE,
} from '@/src/lib/utils';
import type { BloodRequest } from '@/src/types/lbc';

function isPdfPaper(url?: string | null): boolean {
  return Boolean(url && (/\.pdf(\?|#|$)/i.test(url) || /^data:application\/pdf/i.test(url)));
}

function canShowPublicPaper(req: BloodRequest): boolean {
  return Boolean(
    req.show_requisition_publicly !== false &&
      req.requisition_photo_url &&
      isSafeHttpUrl(req.requisition_photo_url)
  );
}

export function SosHelpPage() {
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGroup, setSelectedGroup] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'verified' | 'pending'>('all');
  const [selectedRequest, setSelectedRequest] = useState<BloodRequest | null>(null);
  const [paperPopupRequest, setPaperPopupRequest] = useState<BloodRequest | null>(null);
  const [paperPopupImgFailed, setPaperPopupImgFailed] = useState(false);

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

  const filtered = requests.filter((r) => {
    if (selectedGroup && r.required_blood_group !== selectedGroup) return false;
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    return true;
  });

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
              <span>Live Emergency Blood Requests</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight">
              SOS Help Center
            </h1>
            <p className="text-sm sm:text-base text-red-50/95 leading-relaxed">
              Active blood requests submitted to LBC Nepal appear below with full patient coordination details and uploaded requisition or prescription forms. Click any request to view full details, or call the requester or LBC Nepal Helpline directly.
            </p>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
            <div className="rounded-xl bg-black/20 border border-white/20 px-4 py-2.5 lg:text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-red-100">
                LBC Nepal Primary Helpline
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
                Call LBC Nepal Desk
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
      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {([
              { id: 'all', label: `All Active (${requests.length})` },
              { id: 'verified', label: `Verified (${requests.filter((r) => r.status === 'verified').length})` },
              { id: 'pending', label: `Pending Review (${requests.filter((r) => r.status === 'pending').length})` },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-[#1F242D] border-[#1F242D] text-white'
                    : 'bg-gray-50 border-gray-200 text-gray-700 hover:border-gray-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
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

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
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
                  ? `No active ${selectedGroup} blood requests right now`
                  : statusFilter !== 'all'
                    ? `No ${statusFilter} blood requests right now`
                    : 'No active blood requests right now'}
              </h2>
              <p className="text-sm text-gray-600 max-w-md mx-auto">
                Submitted blood requests appear here with their full details and uploaded prescription or requisition form. If you need blood urgently, submit a request or call our primary helpline.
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
              <div
                role="button"
                tabIndex={0}
                onClick={() => setSelectedRequest(req)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedRequest(req);
                  }
                }}
                aria-label={`View full details and uploaded report for ${req.patient_name}`}
                className="cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D62828]"
              >
                <div className="bg-red-50/80 border-b border-red-100 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {req.status === 'verified' ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                        <ShieldCheck className="h-3 w-3" />
                        Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                        <Clock className="h-3 w-3" />
                        Pending Review
                      </span>
                    )}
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

                <div className="px-6 pt-5 pb-4 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <h2 className="font-display text-xl font-bold text-[#1F242D] group-hover:text-[#A4161A] transition-colors">
                        {req.patient_name}
                      </h2>
                      <p className="text-sm font-semibold text-[#A4161A]">
                        {req.units_needed} unit{req.units_needed > 1 ? 's' : ''} needed
                        {req.blood_component ? ` · ${req.blood_component}` : ''}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-[#A4161A] group-hover:bg-[#D62828] group-hover:text-white group-hover:border-[#D62828] transition-colors">
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </span>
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
                    <p className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-700 leading-relaxed line-clamp-2">
                      {req.additional_info}
                    </p>
                  )}

                  {canShowPublicPaper(req) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPaperPopupImgFailed(false);
                        setPaperPopupRequest(req);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-[#026AA7] hover:bg-sky-100 hover:border-sky-300 transition-colors cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>View Prescription / Request Form</span>
                      <Maximize2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              <CardContent className="pt-0 pb-5 space-y-3">
                {req.contact_details && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                        Requester Contact
                      </span>
                      <span className="font-mono-num text-sm font-extrabold text-[#1F242D]">
                        {req.contact_details}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={getTelHref(req.contact_details)}
                        className="inline-flex flex-1 min-w-[120px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition-colors"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        Call Requester
                      </a>
                      <a
                        href={getWhatsAppUrl(
                          req.contact_details,
                          `Hello, I saw the blood request for ${req.patient_name} (${req.required_blood_group}) at ${req.hospital_name} on LBC Nepal. I would like to help.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 min-w-[120px] items-center justify-center gap-1.5 rounded-lg border border-emerald-600 bg-white px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50 transition-colors"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-gray-200 bg-[#F8F9FA] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      LBC Nepal Helpline Contact
                    </span>
                    <span className="font-mono-num text-base font-extrabold text-[#1F242D]">
                      {PRIMARY_PHONE}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={getTelHref(PRIMARY_PHONE)}
                      className="inline-flex flex-1 min-w-[130px] items-center justify-center gap-2 rounded-lg bg-[#D62828] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#A4161A] transition-colors"
                    >
                      <PhoneCall className="h-4 w-4" />
                      Call LBC Nepal
                    </a>
                    <a
                      href={getWhatsAppUrl(
                        PRIMARY_PHONE,
                        `Hello LBC Nepal, I saw the blood request for ${req.patient_name} (${req.required_blood_group}${req.blood_component ? ` · ${req.blood_component}` : ''}) at ${req.hospital_name}. I would like to help.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 min-w-[130px] items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition-colors"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp LBC Nepal
                    </a>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Full Verified Blood Request Details & Uploaded Report Pop-up */}
      <Dialog
        open={Boolean(selectedRequest)}
        onOpenChange={(open) => {
          if (!open) setSelectedRequest(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedRequest && (() => {
            const reportUrl = canShowPublicPaper(selectedRequest)
              ? selectedRequest.requisition_photo_url || ''
              : '';
            const isPdf = isPdfPaper(reportUrl);
            return (
              <div className="space-y-5">
                <DialogHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3 pr-6">
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedRequest.status === 'verified' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Verified by Admin
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                          <Clock className="h-3.5 w-3.5" />
                          Pending Review
                        </span>
                      )}
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${urgencyBadge(
                          selectedRequest.urgency
                        )}`}
                      >
                        {selectedRequest.urgency}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-3 py-1 font-mono-num text-xl font-extrabold text-[#D62828]">
                      <Droplet className="h-5 w-5 fill-[#D62828]" />
                      {selectedRequest.required_blood_group}
                    </span>
                  </div>
                  <DialogTitle className="font-display text-2xl font-bold text-[#1F242D] pt-2">
                    {selectedRequest.patient_name}
                  </DialogTitle>
                  <DialogDescription className="text-sm font-semibold text-[#A4161A]">
                    {selectedRequest.units_needed} unit{selectedRequest.units_needed > 1 ? 's' : ''} needed
                    {selectedRequest.blood_component ? ` · ${selectedRequest.blood_component}` : ''}
                  </DialogDescription>
                </DialogHeader>

                {/* Structured Medical Request Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-gray-200 bg-[#F8F9FA] p-4 text-sm">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                      Hospital / Medical Center
                    </p>
                    <p className="font-semibold text-[#1F242D] mt-0.5 flex items-start gap-1.5">
                      <Building2 className="h-4 w-4 text-[#D62828] shrink-0 mt-0.5" />
                      <span>{selectedRequest.hospital_name}</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                      Location
                    </p>
                    <p className="font-medium text-[#1F242D] mt-0.5 flex items-start gap-1.5">
                      <MapPin className="h-4 w-4 text-[#D62828] shrink-0 mt-0.5" />
                      <span>{selectedRequest.location}</span>
                    </p>
                  </div>
                  {selectedRequest.department && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                        Department / Ward
                      </p>
                      <p className="font-medium text-[#1F242D] mt-0.5">{selectedRequest.department}</p>
                    </div>
                  )}
                  {selectedRequest.bed_number && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                        Bed Number
                      </p>
                      <p className="font-medium text-[#1F242D] mt-0.5">{selectedRequest.bed_number}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                      Required Date
                    </p>
                    <p className="font-semibold text-[#1F242D] mt-0.5 flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-[#D62828] shrink-0" />
                      <span>{formatDate(selectedRequest.required_date)}</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                      Posted On
                    </p>
                    <p className="font-medium text-[#1F242D] mt-0.5 flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-gray-500 shrink-0" />
                      <span>{formatDate(selectedRequest.created_at)}</span>
                    </p>
                  </div>
                  {selectedRequest.contact_details && (
                    <div className="sm:col-span-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                        Requester Contact Number
                      </p>
                      <p className="font-mono-num font-bold text-[#1F242D] mt-0.5 flex items-center gap-2">
                        <PhoneCall className="h-4 w-4 text-emerald-700 shrink-0" />
                        <a href={getTelHref(selectedRequest.contact_details)} className="text-emerald-800 hover:underline">
                          {selectedRequest.contact_details}
                        </a>
                      </p>
                    </div>
                  )}
                </div>

                {/* Additional Information */}
                {selectedRequest.additional_info && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-gray-600">
                      Additional Details &amp; Notes
                    </p>
                    <p className="rounded-xl border border-gray-200 bg-white p-3.5 text-sm text-gray-800 leading-relaxed whitespace-pre-line">
                      {selectedRequest.additional_info}
                    </p>
                  </div>
                )}

                {/* Uploaded Hospital Request Form / Medical Report (only when approved by admin) */}
                {reportUrl && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wide text-gray-600 flex items-center gap-1.5">
                        <FileText className="h-4 w-4 text-[#026AA7]" />
                        Uploaded Prescription / Requisition Form
                      </p>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setPaperPopupImgFailed(false);
                            setPaperPopupRequest(selectedRequest);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#D62828] hover:underline cursor-pointer"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                          Open Pop-up
                        </button>
                        <a
                          href={reportUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#026AA7] hover:underline"
                        >
                          Open Full Size
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>

                    {isPdf ? (
                      <div className="rounded-xl border border-sky-200 bg-sky-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <FileText className="h-8 w-8 text-[#026AA7] shrink-0" />
                          <div>
                            <p className="text-sm font-bold text-[#1F242D]">Hospital Report (PDF)</p>
                            <p className="text-xs text-gray-600">Open the uploaded document in a pop-up or new tab to inspect clearly.</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2 shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setPaperPopupImgFailed(false);
                              setPaperPopupRequest(selectedRequest);
                            }}
                          >
                            <Maximize2 className="h-3.5 w-3.5" />
                            View Pop-up
                          </Button>
                          <a
                            href={reportUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#026AA7] px-4 py-2 text-xs font-bold text-white hover:bg-[#025587]"
                          >
                            New Tab
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>
                    ) : isSafeImageUrl(reportUrl) ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPaperPopupImgFailed(false);
                          setPaperPopupRequest(selectedRequest);
                        }}
                        className="group relative block w-full overflow-hidden rounded-xl border border-gray-200 bg-gray-50 hover:border-[#026AA7]/60 transition-colors cursor-zoom-in"
                      >
                        <img
                          src={reportUrl}
                          alt={`Uploaded hospital report for ${selectedRequest.patient_name}`}
                          referrerPolicy="no-referrer"
                          className="max-h-[420px] w-full object-contain bg-white"
                        />
                        <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white opacity-90 group-hover:opacity-100">
                          <Maximize2 className="h-3 w-3" />
                          Click to open pop-up
                        </span>
                      </button>
                    ) : (
                      <a
                        href={reportUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#026AA7] hover:underline"
                      >
                        View Attached Document
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                )}

                {/* Direct Coordination (Requester + LBC Nepal Helpline) */}
                <div className="rounded-xl border border-red-200 bg-red-50/60 p-4 space-y-3">
                  {selectedRequest.contact_details && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-red-200/70">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                          Contact Requester Directly
                        </p>
                        <p className="font-mono-num text-sm font-extrabold text-[#1F242D]">
                          {selectedRequest.contact_details}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={getTelHref(selectedRequest.contact_details)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                        >
                          <PhoneCall className="h-3.5 w-3.5" />
                          Call Requester
                        </a>
                        <a
                          href={getWhatsAppUrl(
                            selectedRequest.contact_details,
                            `Hello, I viewed the blood request for ${selectedRequest.patient_name} (${selectedRequest.required_blood_group}) at ${selectedRequest.hospital_name}. I would like to help.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-white px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      </div>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-[#7F1D1D]">
                        Coordinate Donation via LBC Nepal Helpline
                      </p>
                      <p className="text-[11px] text-gray-600">
                        Reach LBC Nepal 24/7 for verification or blood donation coordination.
                      </p>
                    </div>
                    <span className="font-mono-num text-base font-extrabold text-[#1F242D]">
                      {PRIMARY_PHONE}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={getTelHref(PRIMARY_PHONE)}
                      className="inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-lg bg-[#D62828] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#A4161A] transition-colors"
                    >
                      <PhoneCall className="h-4 w-4" />
                      Call LBC Nepal
                    </a>
                    <a
                      href={getWhatsAppUrl(
                        PRIMARY_PHONE,
                        `Hello LBC Nepal, I viewed the blood request details for ${selectedRequest.patient_name} (${selectedRequest.required_blood_group}${selectedRequest.blood_component ? ` · ${selectedRequest.blood_component}` : ''}) at ${selectedRequest.hospital_name}. I would like to help.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition-colors"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp LBC Nepal
                    </a>
                  </div>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Dedicated Pop-up Window for Admin-Approved Prescription / Requisition Form */}
      <Dialog
        open={Boolean(paperPopupRequest)}
        onOpenChange={(open) => {
          if (!open) {
            setPaperPopupRequest(null);
            setPaperPopupImgFailed(false);
          }
        }}
      >
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
          {paperPopupRequest && (() => {
            const url = paperPopupRequest.requisition_photo_url || '';
            const isPdf = isPdfPaper(url);
            return (
              <div className="space-y-4">
                <DialogHeader>
                  <div className="flex flex-wrap items-center gap-2 pr-6">
                    {paperPopupRequest.status === 'verified' ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                        <ShieldCheck className="h-3 w-3" />
                        Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                        <Clock className="h-3 w-3" />
                        Pending Review
                      </span>
                    )}
                    <span className="font-mono-num rounded-md bg-red-50 border border-red-200 px-2 py-0.5 text-xs font-extrabold text-[#D62828]">
                      {paperPopupRequest.required_blood_group}
                    </span>
                  </div>
                  <DialogTitle className="font-display text-xl text-[#1F242D]">
                    Prescription / Requisition Form — {paperPopupRequest.patient_name}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-gray-600">
                    {paperPopupRequest.hospital_name}
                    {paperPopupRequest.location ? ` · ${paperPopupRequest.location}` : ''}
                  </DialogDescription>
                </DialogHeader>

                {isPdf ? (
                  <iframe
                    src={url}
                    title={`Prescription PDF for ${paperPopupRequest.patient_name}`}
                    className="h-[72vh] w-full rounded-xl border border-gray-200 bg-gray-50"
                  />
                ) : paperPopupImgFailed ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center space-y-3">
                    <p className="text-sm font-semibold text-[#A4161A]">
                      This form image could not load in the preview window.
                    </p>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#026AA7] px-4 py-2 text-xs font-bold text-white hover:bg-[#025587]"
                    >
                      Open Form in New Tab
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ) : (
                  <div className="rounded-xl border border-gray-200 bg-gray-900/5 p-2">
                    <img
                      src={url}
                      alt={`Prescription / requisition form for ${paperPopupRequest.patient_name}`}
                      referrerPolicy="no-referrer"
                      onError={() => setPaperPopupImgFailed(true)}
                      className="max-h-[72vh] w-full object-contain mx-auto rounded-lg bg-white"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {url && (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-bold text-[#026AA7] hover:bg-gray-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Full Size
                    </a>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setPaperPopupRequest(null);
                      setPaperPopupImgFailed(false);
                    }}
                  >
                    Close
                  </Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
