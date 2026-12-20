import { CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react';

const STATUS_MAP: Record<string, { label: string; colorClass: string; kind: 'ok' | 'warn' | 'err' | 'info' }> = {
  available: { label: 'Available to Donate', colorClass: 'text-emerald-700', kind: 'ok' },
  recently_donated: { label: 'Recently Donated', colorClass: 'text-amber-700', kind: 'warn' },
  unavailable: { label: 'Currently Unavailable', colorClass: 'text-gray-600', kind: 'err' },
  approved: { label: 'Approved', colorClass: 'text-emerald-700', kind: 'ok' },
  verified: { label: 'Verified', colorClass: 'text-emerald-700', kind: 'ok' },
  fulfilled: { label: 'Fulfilled', colorClass: 'text-emerald-700', kind: 'ok' },
  completed: { label: 'Completed', colorClass: 'text-emerald-700', kind: 'ok' },
  ongoing: { label: 'Ongoing Now', colorClass: 'text-[#D62828]', kind: 'warn' },
  upcoming: { label: 'Upcoming', colorClass: 'text-slate-700', kind: 'info' },
  pending: { label: 'Pending Review', colorClass: 'text-amber-700', kind: 'warn' },
  pending_verification: { label: 'Pending Verification', colorClass: 'text-amber-700', kind: 'warn' },
  under_review: { label: 'Under Review', colorClass: 'text-amber-700', kind: 'warn' },
  rejected: { label: 'Rejected', colorClass: 'text-[#A4161A]', kind: 'err' },
  cancelled: { label: 'Cancelled', colorClass: 'text-gray-500', kind: 'err' },
  on_call: { label: 'On Call', colorClass: 'text-amber-700', kind: 'warn' },
  critical: { label: 'Critical Urgency', colorClass: 'text-[#A4161A]', kind: 'err' },
  urgent: { label: 'Urgent', colorClass: 'text-amber-700', kind: 'warn' },
  standard: { label: 'Standard', colorClass: 'text-slate-700', kind: 'info' },
  draft: { label: 'Draft', colorClass: 'text-gray-600', kind: 'info' },
};

export function StatusTag({ status, customLabel }: { status: string; customLabel?: string }) {
  const cfg = STATUS_MAP[status] || { label: status.replace(/_/g, ' '), colorClass: 'text-gray-700', kind: 'info' as const };
  const Icon =
    cfg.kind === 'ok'
      ? CheckCircle2
      : cfg.kind === 'warn'
      ? Clock
      : cfg.kind === 'err'
      ? XCircle
      : AlertTriangle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${cfg.colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{customLabel || cfg.label}</span>
    </span>
  );
}
