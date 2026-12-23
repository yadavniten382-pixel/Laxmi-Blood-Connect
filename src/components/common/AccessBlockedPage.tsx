import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/src/components/ui/button';

interface AccessBlockedPageProps {
  title?: string;
  message?: string;
  backTo?: string;
  backLabel?: string;
}

export function AccessBlockedPage({
  title = 'Access Blocked',
  message = 'This URL is not permitted. Both Admins and Super Admins must use /admin only, and access is verified strictly by the server.',
  backTo = '/',
  backLabel = 'Return to Public Portal',
}: AccessBlockedPageProps) {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12 bg-[#F8F9FA]">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#A4161A]">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <span className="inline-block rounded-full bg-red-100 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#A4161A]">
          403 · Access Blocked
        </span>
        <h1 className="font-display text-2xl font-bold text-[#1F242D]">{title}</h1>
        <p className="text-sm text-gray-600 leading-relaxed">{message}</p>
        <div className="pt-2">
          <Button asChild size="sm">
            <Link to={backTo}>{backLabel}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
