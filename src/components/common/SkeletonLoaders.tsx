import { cn } from '@/src/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('rounded-md bg-gray-200/80 animate-pulse', className)}
    />
  );
}

export function CardGridSkeleton({
  count = 6,
  columnsClass = 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
  withImage = false,
  withAvatar = false,
  compact = false,
}: {
  count?: number;
  columnsClass?: string;
  withImage?: boolean;
  withAvatar?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      role="status"
      aria-label="Loading items"
      className={cn('grid gap-4', columnsClass)}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-xs"
        >
          {withImage && <Skeleton className="h-44 w-full rounded-none" />}
          <div className={cn('space-y-3', compact ? 'p-4' : 'p-5')}>
            <div className="flex items-start gap-3">
              {withAvatar && <Skeleton className="h-11 w-11 rounded-xl shrink-0" />}
              <div className="flex-1 min-w-0 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
              <Skeleton className="h-6 w-14 rounded-full shrink-0" />
            </div>
            {!compact && (
              <div className="space-y-2 pt-1">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-5/6" />
              </div>
            )}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
              <Skeleton className="h-8 w-24 rounded-lg" />
              <Skeleton className="h-8 w-20 rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function SosCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading verified blood requests"
      className="grid grid-cols-1 md:grid-cols-2 gap-4"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4 shadow-xs"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Skeleton className="h-12 w-12 rounded-xl shrink-0" />
              <div className="space-y-2 flex-1">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
            <Skeleton className="h-6 w-20 rounded-full shrink-0" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Skeleton className="h-12 rounded-lg" />
            <Skeleton className="h-12 rounded-lg" />
          </div>
          <Skeleton className="h-3 w-4/5" />
          <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
            <Skeleton className="h-9 flex-1 min-w-[120px] rounded-lg" />
            <Skeleton className="h-9 w-28 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DetailPageSkeleton({ withBanner = true }: { withBanner?: boolean }) {
  return (
    <div
      role="status"
      aria-label="Loading content"
      className="mx-auto max-w-4xl px-4 py-8 space-y-6"
    >
      <Skeleton className="h-4 w-32" />
      <div className="space-y-3">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
      {withBanner && <Skeleton className="h-64 sm:h-80 w-full rounded-2xl" />}
      <div className="space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-10/12" />
        <Skeleton className="h-4 w-4/5" />
      </div>
    </div>
  );
}

export function TableRowsSkeleton({
  rows = 5,
  cols = 5,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <div role="status" aria-label="Loading records" className="divide-y divide-gray-100">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="flex items-center gap-3 px-4 py-3.5">
          {Array.from({ length: cols }).map((__, cIdx) => (
            <Skeleton
              key={cIdx}
              className={cn(
                'h-4 rounded',
                cIdx === 0 ? 'w-1/4 min-w-[110px]' : cIdx === cols - 1 ? 'w-16 ml-auto' : 'flex-1'
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function StatCardsSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading statistics"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="rounded-xl border border-gray-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-2 flex-1">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-7 w-16" />
            </div>
            <Skeleton className="h-10 w-10 rounded-lg shrink-0" />
          </div>
          <Skeleton className="h-3 w-28" />
        </div>
      ))}
    </div>
  );
}

export function ListCardsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading list" className="space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-gray-200 bg-white p-4 flex items-center gap-3"
        >
          <Skeleton className="h-12 w-12 rounded-lg shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-3/4" />
          </div>
          <Skeleton className="h-8 w-20 rounded-lg shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function ImageFrameSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading preview"
      className={cn(
        'w-full rounded-lg border border-gray-200 bg-gray-100 animate-pulse flex flex-col items-center justify-center gap-2 p-4',
        className || 'h-48'
      )}
    >
      <div className="h-8 w-8 rounded-lg bg-gray-200" />
      <div className="h-2.5 w-24 rounded bg-gray-200" />
    </div>
  );
}

export function RouteContentSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-6"
    >
      <div className="space-y-2.5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-2/5 max-w-xs" />
        <Skeleton className="h-4 w-3/4 max-w-lg" />
      </div>
      <CardGridSkeleton count={3} withImage={false} withAvatar />
    </div>
  );
}

export function DashboardShellSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading workspace"
      className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-72 max-w-[80vw]" />
        </div>
        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>
      <StatCardsSkeleton count={4} />
      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        <TableRowsSkeleton rows={5} cols={4} />
      </div>
    </div>
  );
}

export function FormSectionSkeleton({ fields = 4 }: { fields?: number }) {
  return (
    <div role="status" aria-label="Loading settings" className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
      <Skeleton className="h-5 w-44" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: fields }).map((_, idx) => (
          <div key={idx} className="space-y-1.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ))}
      </div>
      <div className="flex justify-end pt-2">
        <Skeleton className="h-9 w-32 rounded-lg" />
      </div>
    </div>
  );
}
