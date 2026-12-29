import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Facebook,
  Mail,
  Quote,
  Send,
  Share2,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { useLanguage } from '@/src/context/LanguageContext';
import { getCachedCommunityVoicesSnapshot, lbcApi } from '@/src/services/api';
import { getInitials, isSafeHttpUrl, isSafeImageUrl } from '@/src/lib/utils';
import type { CommunityVoiceConfig, CommunityVoiceItem } from '@/src/types/lbc';

export const DEFAULT_VOICE_CONFIG: CommunityVoiceConfig = {
  show_section: true,
  eyebrow_en: 'Community Voice',
  eyebrow_ne: 'समुदायको आवाज',
  heading_en: 'What People Say About Us',
  heading_ne: 'लक्ष्मी ब्लड कनेक्ट्सबारे सकारात्मक विचारहरू',
  subheading_en: 'Positive words and encouragement shared about Laxmi Blood Connects.',
  subheading_ne: 'लक्ष्मी ब्लड कनेक्ट्सको मानवीय सेवाबारे व्यक्त गरिएका सकारात्मक विचार र शुभेच्छाहरू।',
  empty_title_en: 'Community Voices Coming Soon',
  empty_title_ne: 'समुदायको आवाज चाँडै थपिँदैछ',
  empty_desc_en: 'Positive messages and endorsements published by our team will be featured here.',
  empty_desc_ne: 'प्रशासक प्यानलबाट प्रकाशित गरिएका सकारात्मक सन्देशहरू यहाँ देखिनेछन्।',
  layout_style: 'grid',
  columns: 3,
  card_theme: 'classic',
  show_share_buttons: true,
  show_photos: true,
};

function WhatsAppShareIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.01c-.24.68-1.42 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.91-1.25-4.81-4.18-4.96-4.38-.15-.2-1.18-1.57-1.18-3s.75-2.13 1.02-2.42c.27-.29.59-.36.79-.36.2 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.83 2.02.9 2.17.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.36 1.46.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.66-.15.27.1 1.71.81 2 .95.29.15.49.22.56.34.07.12.07.7-.17 1.38z" />
    </svg>
  );
}

function buildVoiceSharePayload(voice: CommunityVoiceItem, shareBasePath: string) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lbcnepal.org.np';
  const shareUrl = `${origin}${shareBasePath}#voice-${encodeURIComponent(voice.id)}`;
  const attribution = [voice.role_title, voice.organization].filter(Boolean).join(' · ');
  const fullText = [
    `"${voice.quote}"`,
    '',
    `— ${voice.name}${attribution ? ` (${attribution})` : ''}`,
    `Laxmi Blood Connects · Community Voice`,
    shareUrl,
  ].join('\n');
  const shareTitle = `${voice.name} on Laxmi Blood Connects`;
  return { shareUrl, fullText, shareTitle };
}

function VoiceShareActionsInline({
  voice,
  lang,
  shareBasePath,
}: {
  voice: CommunityVoiceItem;
  lang: 'en' | 'ne';
  shareBasePath: string;
}) {
  const [copied, setCopied] = useState(false);
  const { shareUrl, fullText, shareTitle } = buildVoiceSharePayload(voice, shareBasePath);
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      toast.success(
        lang === 'ne' ? 'पूरा सन्देश कपी भयो!' : 'Full Community Voice copied!'
      );
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(lang === 'ne' ? 'कपी गर्न सकिएन।' : 'Unable to copy message.');
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title: shareTitle, text: fullText, url: shareUrl });
    } catch {
      // User dismissed share sheet
    }
  };

  const waHref = `https://wa.me/?text=${encodeURIComponent(fullText)}`;
  const fbHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(fullText)}`;
  const tgHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(fullText)}`;
  const mailHref = `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(fullText)}`;

  return (
    <div className="space-y-2.5">
      <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
        {lang === 'ne' ? 'पूरा सन्देश सेयर गर्नुहोस्' : 'Share Full Message'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {canNativeShare && (
          <button
            type="button"
            onClick={handleNativeShare}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#A4161A]/30 bg-red-50 px-3 py-1.5 text-xs font-semibold text-[#A4161A] hover:bg-[#A4161A] hover:text-white transition-colors cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>{lang === 'ne' ? 'थप एपहरू' : 'More Apps'}</span>
          </button>
        )}
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#15803D] hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-colors"
        >
          <WhatsAppShareIcon className="h-3.5 w-3.5" />
          <span>WhatsApp</span>
        </a>
        <a
          href={fbHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#1877F2] hover:bg-[#1877F2] hover:text-white hover:border-[#1877F2] transition-colors"
        >
          <Facebook className="h-3.5 w-3.5" />
          <span>Facebook</span>
        </a>
        <a
          href={tgHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-[#0284C7] hover:bg-[#0284C7] hover:text-white hover:border-[#0284C7] transition-colors"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Telegram</span>
        </a>
        <a
          href={mailHref}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-200 transition-colors"
        >
          <Mail className="h-3.5 w-3.5" />
          <span>Email</span>
        </a>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-gray-500" />
          )}
          <span>{copied ? (lang === 'ne' ? 'कपी भयो!' : 'Copied!') : lang === 'ne' ? 'कपी' : 'Copy'}</span>
        </button>
      </div>
    </div>
  );
}

export function CommunityVoiceSection({
  id = 'community-voice',
  shareBasePath = '/',
  className = '',
  syncKey,
}: {
  id?: string;
  shareBasePath?: string;
  className?: string;
  syncKey?: number | string;
}) {
  const { lang } = useLanguage();
  const location = useLocation();
  const railRef = useRef<HTMLDivElement>(null);
  const initialSnap = getCachedCommunityVoicesSnapshot();
  const [voiceConfig, setVoiceConfig] = useState<CommunityVoiceConfig>(
    () => initialSnap?.config || DEFAULT_VOICE_CONFIG
  );
  const [voices, setVoices] = useState<CommunityVoiceItem[]>(
    () => initialSnap?.voices || []
  );
  const [voicesLoading, setVoicesLoading] = useState(() => !initialSnap);
  const [selectedVoice, setSelectedVoice] = useState<CommunityVoiceItem | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    let active = true;
    const cached = getCachedCommunityVoicesSnapshot();
    if (cached) {
      setVoiceConfig(cached.config || DEFAULT_VOICE_CONFIG);
      setVoices(cached.voices || []);
      setVoicesLoading(false);
    }
    lbcApi
      .getCommunityVoices()
      .then((res) => {
        if (!active) return;
        setVoiceConfig(res.config || DEFAULT_VOICE_CONFIG);
        setVoices(res.voices || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setVoicesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [syncKey]);

  const updateScrollButtons = () => {
    const el = railRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateScrollButtons();
    const timer = window.setTimeout(updateScrollButtons, 150);
    window.addEventListener('resize', updateScrollButtons);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', updateScrollButtons);
    };
  }, [voices.length, voicesLoading]);

  useEffect(() => {
    if (voicesLoading || !location.hash.startsWith('#voice-')) return;
    const hashVoiceId = decodeURIComponent(location.hash.slice('#voice-'.length));
    const found = voices.find((v) => v.id === hashVoiceId);
    if (found) {
      const cardEl = document.getElementById(`voice-${found.id}`);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
      setSelectedVoice(found);
    }
  }, [voicesLoading, location.hash, voices]);

  if (!voiceConfig.show_section) return null;

  const slideBy = (direction: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const sectionBgClass =
    voiceConfig.card_theme === 'warm'
      ? 'bg-gradient-to-b from-[#FFF8F1] to-white'
      : voiceConfig.card_theme === 'crimson'
        ? 'bg-gradient-to-b from-[#FDF2F2] via-[#FFF8F8] to-white'
        : 'bg-gradient-to-b from-[#FAF7F5] to-white';

  const eyebrowText = lang === 'ne' ? voiceConfig.eyebrow_ne : voiceConfig.eyebrow_en;
  const headingText = lang === 'ne' ? voiceConfig.heading_ne : voiceConfig.heading_en;
  const subheadingText = lang === 'ne' ? voiceConfig.subheading_ne : voiceConfig.subheading_en;
  const emptyTitleText = lang === 'ne' ? voiceConfig.empty_title_ne : voiceConfig.empty_title_en;
  const emptyDescText = lang === 'ne' ? voiceConfig.empty_desc_ne : voiceConfig.empty_desc_en;

  return (
    <section
      id={id}
      className={`scroll-mt-28 border-b border-gray-200 ${sectionBgClass} ${className}`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-11 space-y-5">
        {/* Compact Header + Left/Right Slide Arrows */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="max-w-2xl space-y-1">
            {eyebrowText && (
              <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#A4161A]">
                <Quote className="h-4 w-4" aria-hidden="true" />
                <span>{eyebrowText}</span>
              </div>
            )}
            {headingText && (
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1F242D] leading-tight text-balance">
                {headingText}
              </h2>
            )}
            {subheadingText && (
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed line-clamp-2">
                {subheadingText}
              </p>
            )}
          </div>

          {voices.length > 1 && (
            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline text-xs font-medium text-gray-400">
                {lang === 'ne' ? 'दायाँ-बायाँ सार्नुहोस्' : 'Slide to view all'}
              </span>
              <button
                type="button"
                onClick={() => slideBy(-1)}
                disabled={!canScrollLeft}
                aria-label={lang === 'ne' ? 'अघिल्लो सन्देश' : 'Slide left'}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 bg-white text-[#1F242D] shadow-2xs transition-colors hover:border-[#A4161A] hover:text-[#A4161A] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => slideBy(1)}
                disabled={!canScrollRight}
                aria-label={lang === 'ne' ? 'अर्को सन्देश' : 'Slide right'}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 bg-white text-[#1F242D] shadow-2xs transition-colors hover:border-[#A4161A] hover:text-[#A4161A] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {voicesLoading ? (
          <div className="flex gap-4 overflow-hidden" role="status" aria-label="Loading community voices">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-[275px] sm:w-[310px] shrink-0 rounded-xl border border-gray-200 bg-white p-4 space-y-3"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-gray-200/80 animate-pulse shrink-0" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3.5 w-28 rounded bg-gray-200/80 animate-pulse" />
                    <div className="h-2.5 w-20 rounded bg-gray-200/60 animate-pulse" />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="h-3 w-full rounded bg-gray-200/70 animate-pulse" />
                  <div className="h-3 w-5/6 rounded bg-gray-200/70 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : voices.length === 0 ? (
          <div className="rounded-xl border border-dashed border-red-200 bg-white/80 px-5 py-6 text-center space-y-1">
            <p className="font-display text-sm sm:text-base font-bold text-[#1F242D]">
              {emptyTitleText}
            </p>
            <p className="text-xs sm:text-sm text-gray-600 max-w-md mx-auto">
              {emptyDescText}
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {/* Horizontal Manual Left-to-Right Sliding Rail */}
            <div
              ref={railRef}
              onScroll={updateScrollButtons}
              className="flex flex-nowrap overflow-x-auto snap-x snap-mandatory gap-3.5 sm:gap-4 pb-2 scroll-smooth"
              style={{ scrollbarWidth: 'thin' }}
              role="region"
              aria-label={lang === 'ne' ? 'समुदायको आवाज सूची' : 'Community Voice slider'}
            >
              {voices.map((voice) => {
                const cardAccent =
                  voiceConfig.card_theme === 'crimson'
                    ? 'border-[#A4161A]/25 bg-white'
                    : voiceConfig.card_theme === 'warm'
                      ? 'border-amber-200/80 bg-white'
                      : 'border-gray-200 bg-white';
                return (
                  <article
                    key={voice.id}
                    id={`voice-${voice.id}`}
                    className={`snap-start shrink-0 w-[268px] sm:w-[300px] lg:w-[320px] flex flex-col justify-between rounded-xl border p-4 shadow-2xs transition-all hover:shadow-sm ${
                      voice.featured
                        ? 'border-[#D62828]/40 bg-gradient-to-b from-red-50/60 to-white'
                        : cardAccent
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {voiceConfig.show_photos &&
                            (voice.photo_url && isSafeImageUrl(voice.photo_url) ? (
                              <img
                                src={voice.photo_url}
                                alt={voice.name}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-9 w-9 rounded-full object-cover object-top border border-[#D62828]/30 shrink-0"
                              />
                            ) : (
                              <div className="h-9 w-9 rounded-full bg-red-50 border border-[#D62828]/25 flex items-center justify-center font-display text-xs font-extrabold text-[#A4161A] shrink-0">
                                {getInitials(voice.name)}
                              </div>
                            ))}
                          <div className="min-w-0">
                            <h3 className="font-display text-sm font-bold text-[#1F242D] leading-tight truncate">
                              {voice.name}
                            </h3>
                            {(voice.role_title || voice.organization) && (
                              <p className="text-[11px] text-gray-500 leading-tight truncate">
                                {[voice.role_title, voice.organization].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </div>
                        </div>
                        {voice.featured && (
                          <Star
                            className="h-3.5 w-3.5 fill-[#D62828] text-[#D62828] shrink-0"
                            aria-label={lang === 'ne' ? 'प्रमुख' : 'Featured'}
                          />
                        )}
                      </div>

                      <p className="text-xs sm:text-[13px] text-[#2A303A] leading-relaxed line-clamp-3">
                        &ldquo;{voice.quote}&rdquo;
                      </p>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedVoice(voice)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#A4161A] hover:underline underline-offset-2 cursor-pointer"
                      >
                        <span>{lang === 'ne' ? 'थप हेर्नुहोस्' : 'See more'}</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      {voiceConfig.show_share_buttons && (
                        <button
                          type="button"
                          onClick={() => setSelectedVoice(voice)}
                          aria-label={
                            lang === 'ne'
                              ? `${voice.name} को सन्देश सेयर गर्नुहोस्`
                              : `Share ${voice.name}'s message`
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-[11px] font-semibold text-gray-600 hover:border-[#A4161A]/40 hover:bg-red-50 hover:text-[#A4161A] transition-colors cursor-pointer"
                        >
                          <Share2 className="h-3 w-3" aria-hidden="true" />
                          <span>{lang === 'ne' ? 'सेयर' : 'Share'}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {voices.length > 1 && (
              <p className="sm:hidden text-center text-[11px] text-gray-400">
                {lang === 'ne'
                  ? 'सबै सन्देश हेर्न दायाँ-बायाँ स्वाइप गर्नुहोस्'
                  : 'Swipe left or right to see more voices'}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Full Community Voice Detail & Direct Share Pop-up */}
      <Dialog
        open={Boolean(selectedVoice)}
        onOpenChange={(open) => {
          if (!open) setSelectedVoice(null);
        }}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          {selectedVoice && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3 pr-6">
                  {voiceConfig.show_photos &&
                    (selectedVoice.photo_url && isSafeImageUrl(selectedVoice.photo_url) ? (
                      <img
                        src={selectedVoice.photo_url}
                        alt={selectedVoice.name}
                        referrerPolicy="no-referrer"
                        className="h-14 w-14 rounded-full object-cover object-top border-2 border-[#D62828]/30 shrink-0"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-full bg-red-50 border-2 border-[#D62828]/25 flex items-center justify-center font-display text-base font-extrabold text-[#A4161A] shrink-0">
                        {getInitials(selectedVoice.name)}
                      </div>
                    ))}
                  <div className="min-w-0 text-left">
                    <DialogTitle className="text-lg font-bold text-[#1F242D] leading-snug">
                      {selectedVoice.name}
                    </DialogTitle>
                    {(selectedVoice.role_title || selectedVoice.organization) && (
                      <DialogDescription className="text-xs sm:text-sm text-gray-600 mt-0.5">
                        {[selectedVoice.role_title, selectedVoice.organization]
                          .filter(Boolean)
                          .join(' · ')}
                      </DialogDescription>
                    )}
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-5 pt-2">
                <div className="rounded-xl border border-red-100 bg-[#FAF7F5] p-4 sm:p-5 space-y-2">
                  <Quote className="h-5 w-5 text-[#A4161A]/70" aria-hidden="true" />
                  <p className="text-sm sm:text-[15px] text-[#1F242D] leading-relaxed whitespace-pre-line">
                    &ldquo;{selectedVoice.quote}&rdquo;
                  </p>
                </div>

                {selectedVoice.profile_url && isSafeHttpUrl(selectedVoice.profile_url) && (
                  <a
                    href={selectedVoice.profile_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A66C2] hover:underline"
                  >
                    <span>{lang === 'ne' ? 'प्रोफाइल हेर्नुहोस्' : 'View Profile'}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}

                {voiceConfig.show_share_buttons && (
                  <div className="border-t border-gray-100 pt-4">
                    <VoiceShareActionsInline
                      voice={selectedVoice}
                      lang={lang}
                      shareBasePath={shareBasePath}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
