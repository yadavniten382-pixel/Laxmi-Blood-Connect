import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Laptop,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';
import { cn } from '@/src/lib/utils';

interface PWAInstallButtonProps {
  variant?: 'header' | 'drawer' | 'footer';
  className?: string;
}

export function PWAInstallButton({ variant = 'header', className }: PWAInstallButtonProps) {
  const { isInstalled, platform, canPromptNative, promptInstall } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canPromptNative) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setGuideOpen(true);
      }
      return;
    }
    setGuideOpen(true);
  };

  const buttonClasses =
    variant === 'header'
      ? 'inline-flex items-center gap-1.5 rounded-lg border border-[#A4161A]/30 bg-red-50/90 px-2.5 py-1.5 text-xs font-bold text-[#A4161A] hover:bg-[#A4161A] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : variant === 'footer'
        ? 'inline-flex items-center gap-1.5 rounded-lg border border-white/50 bg-white/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-white hover:text-[#A4161A] transition-colors cursor-pointer'
        : 'inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#A4161A]/30 bg-red-50 px-3 py-2.5 text-sm font-bold text-[#A4161A] hover:bg-[#A4161A] hover:text-white transition-colors cursor-pointer';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install LBC Nepal app"
        className={cn(buttonClasses, className)}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{variant === 'header' ? 'Install App' : 'Install LBC Nepal App'}</span>
      </button>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <img
                src="/pwa-192x192.png?v=2"
                alt="LBC Nepal app icon"
                className="h-12 w-12 rounded-xl border border-gray-200 bg-white p-0.5 object-contain shrink-0"
              />
              <div>
                <DialogTitle className="text-lg">Install LBC Nepal App</DialogTitle>
                <DialogDescription className="text-xs">
                  Fast access to donors, SOS requests &amp; ambulances on any device.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 text-sm text-gray-700">
            {platform === 'ios' ? (
              <div className="rounded-xl border border-red-100 bg-red-50/60 p-4 space-y-3">
                <div className="flex items-center gap-2 font-bold text-[#A4161A]">
                  <Smartphone className="h-4 w-4" />
                  <span>iPhone &amp; iPad (Safari)</span>
                </div>
                <ol className="space-y-2.5 text-xs sm:text-sm text-gray-800">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A4161A] text-[11px] font-bold text-white">
                      1
                    </span>
                    <span className="flex flex-wrap items-center gap-1">
                      Tap the <strong>Share</strong> button
                      <Share className="inline h-4 w-4 text-[#026AA7]" />
                      at the bottom (or top) of Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A4161A] text-[11px] font-bold text-white">
                      2
                    </span>
                    <span className="flex flex-wrap items-center gap-1">
                      Scroll down and tap <strong>Add to Home Screen</strong>
                      <PlusSquare className="inline h-4 w-4 text-gray-700" />.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A4161A] text-[11px] font-bold text-white">
                      3
                    </span>
                    <span>
                      Tap <strong>Add</strong> in the top-right corner to install the app icon.
                    </span>
                  </li>
                </ol>
              </div>
            ) : platform === 'android' ? (
              <div className="rounded-xl border border-red-100 bg-red-50/60 p-4 space-y-3">
                <div className="flex items-center gap-2 font-bold text-[#A4161A]">
                  <Smartphone className="h-4 w-4" />
                  <span>Android Phone &amp; Tablet</span>
                </div>
                <ol className="space-y-2.5 text-xs sm:text-sm text-gray-800">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A4161A] text-[11px] font-bold text-white">
                      1
                    </span>
                    <span className="flex flex-wrap items-center gap-1">
                      Open your browser menu
                      <MoreVertical className="inline h-4 w-4 text-gray-700" />
                      in Chrome, Edge, or Samsung Internet.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A4161A] text-[11px] font-bold text-white">
                      2
                    </span>
                    <span>
                      Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A4161A] text-[11px] font-bold text-white">
                      3
                    </span>
                    <span>Confirm <strong>Install</strong> to launch it like a native app.</span>
                  </li>
                </ol>
              </div>
            ) : platform === 'desktop-safari' ? (
              <div className="rounded-xl border border-red-100 bg-red-50/60 p-4 space-y-3">
                <div className="flex items-center gap-2 font-bold text-[#A4161A]">
                  <Laptop className="h-4 w-4" />
                  <span>Mac (Safari)</span>
                </div>
                <ol className="space-y-2 text-xs sm:text-sm text-gray-800">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A4161A] text-[11px] font-bold text-white">
                      1
                    </span>
                    <span>
                      Click <strong>File</strong> in the top menu bar (or the Share button).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A4161A] text-[11px] font-bold text-white">
                      2
                    </span>
                    <span>
                      Choose <strong>Add to Dock...</strong> and click <strong>Add</strong>.
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="rounded-xl border border-red-100 bg-red-50/60 p-4 space-y-3">
                <div className="flex items-center gap-2 font-bold text-[#A4161A]">
                  <Laptop className="h-4 w-4" />
                  <span>PC, Laptop &amp; Tablet Browser</span>
                </div>
                <ol className="space-y-2 text-xs sm:text-sm text-gray-800">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A4161A] text-[11px] font-bold text-white">
                      1
                    </span>
                    <span>
                      In Chrome or Edge, click the <strong>Install</strong> icon inside the right
                      side of the address bar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#A4161A] text-[11px] font-bold text-white">
                      2
                    </span>
                    <span>
                      Or open browser menu → <strong>Apps / Save and share</strong> →{' '}
                      <strong>Install LBC Nepal</strong>.
                    </span>
                  </li>
                </ol>
              </div>
            )}

            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Works cleanly on Android, iPhone, iPad, tablets, Windows, Mac, and Linux.</span>
            </div>

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="w-full rounded-lg bg-[#A4161A] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#8A1216] transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
