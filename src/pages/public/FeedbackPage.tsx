import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Facebook,
  Mail,
  MessageSquareHeart,
  Quote,
  Send,
  Share2,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { useLanguage } from '@/src/context/LanguageContext';
import { lbcApi } from '@/src/services/api';
import { feedbackSchema } from '@/src/lib/validation';
import { getInitials, isSafeHttpUrl, isSafeImageUrl } from '@/src/lib/utils';
import type { CommunityVoiceConfig, CommunityVoiceItem } from '@/src/types/lbc';

const DEFAULT_VOICE_CONFIG: CommunityVoiceConfig = {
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

function buildVoiceSharePayload(voice: CommunityVoiceItem) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lbcnepal.org.np';
  const shareUrl = `${origin}/feedback#voice-${encodeURIComponent(voice.id)}`;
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

function VoiceShareMenu({
  voice,
  lang,
  isOpen,
  onToggle,
  onClose,
}: {
  voice: CommunityVoiceItem;
  lang: 'en' | 'ne';
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const { shareUrl, fullText, shareTitle } = buildVoiceSharePayload(voice);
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
      await navigator.share({
        title: shareTitle,
        text: fullText,
        url: shareUrl,
      });
      onClose();
    } catch {
      // User dismissed share sheet
    }
  };

  const waHref = `https://wa.me/?text=${encodeURIComponent(fullText)}`;
  const fbHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(fullText)}`;
  const tgHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(fullText)}`;
  const mailHref = `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(fullText)}`;

  return (
    <div className="relative shrink-0" ref={menuRef}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={lang === 'ne' ? `${voice.name} को सन्देश सेयर गर्नुहोस्` : `Share ${voice.name}'s voice`}
        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:border-[#A4161A]/40 hover:bg-red-50 hover:text-[#A4161A] transition-colors cursor-pointer"
      >
        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{lang === 'ne' ? 'सेयर' : 'Share'}</span>
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 bottom-full mb-2 w-52 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg z-30"
        >
          <p className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-gray-400">
            {lang === 'ne' ? 'पूरा सन्देश सेयर गर्नुहोस्' : 'Share Full Voice'}
          </p>
          {canNativeShare && (
            <button
              type="button"
              role="menuitem"
              onClick={handleNativeShare}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#1F242D] hover:bg-red-50 hover:text-[#A4161A] transition-colors cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5 text-[#A4161A]" />
              <span>{lang === 'ne' ? 'थप एपहरूमा सेयर' : 'Share via Apps'}</span>
            </button>
          )}
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            onClick={onClose}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-gray-700 hover:bg-emerald-50 hover:text-[#15803D] transition-colors"
          >
            <WhatsAppShareIcon className="h-3.5 w-3.5 text-[#16A34A]" />
            <span>WhatsApp</span>
          </a>
          <a
            href={fbHref}
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            onClick={onClose}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-gray-700 hover:bg-blue-50 hover:text-[#1877F2] transition-colors"
          >
            <Facebook className="h-3.5 w-3.5 text-[#1877F2]" />
            <span>Facebook</span>
          </a>
          <a
            href={tgHref}
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            onClick={onClose}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-gray-700 hover:bg-sky-50 hover:text-[#0284C7] transition-colors"
          >
            <Send className="h-3.5 w-3.5 text-[#0284C7]" />
            <span>Telegram</span>
          </a>
          <a
            href={mailHref}
            role="menuitem"
            onClick={onClose}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-gray-700 hover:bg-red-50 hover:text-[#A4161A] transition-colors"
          >
            <Mail className="h-3.5 w-3.5 text-[#A4161A]" />
            <span>Email</span>
          </a>
          <div className="my-1 border-t border-gray-100" />
          <button
            type="button"
            role="menuitem"
            onClick={handleCopy}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-gray-500" />
            )}
            <span>
              {copied
                ? lang === 'ne'
                  ? 'कपी भयो!'
                  : 'Copied!'
                : lang === 'ne'
                  ? 'पूरा सन्देश कपी'
                  : 'Copy Full Message'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

export function FeedbackPage() {
  const { lang, t } = useLanguage();
  const location = useLocation();
  const [submitted, setSubmitted] = useState(false);
  const [voiceConfig, setVoiceConfig] = useState<CommunityVoiceConfig>(DEFAULT_VOICE_CONFIG);
  const [voices, setVoices] = useState<CommunityVoiceItem[]>([]);
  const [voicesLoading, setVoicesLoading] = useState(true);
  const [openShareId, setOpenShareId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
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
  }, []);

  useEffect(() => {
    if (voicesLoading || !location.hash.startsWith('#voice-')) return;
    const id = decodeURIComponent(location.hash.slice('#voice-'.length));
    const el = document.getElementById(`voice-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedId(id);
      const timer = window.setTimeout(() => setHighlightedId(null), 3500);
      return () => window.clearTimeout(timer);
    }
  }, [voicesLoading, location.hash, voices.length]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(feedbackSchema),
    defaultValues: {
      name: '',
      email: '',
      category: 'General Experience',
      rating: 5,
      message: '',
    },
  });

  const currentRating = Number(watch('rating') || 5);

  const onSubmit = async (values: any) => {
    try {
      await lbcApi.submitFeedback(values);
      setSubmitted(true);
      reset();
      toast.success(
        lang === 'ne'
          ? 'धन्यवाद! तपाईंको प्रतिक्रिया सुरक्षित गरियो।'
          : 'Thank you. Your feedback has been recorded.'
      );
    } catch (err: any) {
      toast.error(err.message || 'Unable to submit feedback');
    }
  };

  const sectionBgClass =
    voiceConfig.card_theme === 'warm'
      ? 'bg-gradient-to-b from-[#FFF8F1] to-white'
      : voiceConfig.card_theme === 'crimson'
        ? 'bg-gradient-to-b from-[#FDF2F2] via-[#FFF8F8] to-white'
        : 'bg-gradient-to-b from-[#FAF7F5] to-white';

  const gridClass =
    voiceConfig.layout_style === 'list'
      ? 'grid grid-cols-1 gap-5 max-w-4xl'
      : voiceConfig.columns === 2
        ? 'grid grid-cols-1 md:grid-cols-2 gap-6'
        : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6';

  const eyebrowText = lang === 'ne' ? voiceConfig.eyebrow_ne : voiceConfig.eyebrow_en;
  const headingText = lang === 'ne' ? voiceConfig.heading_ne : voiceConfig.heading_en;
  const subheadingText = lang === 'ne' ? voiceConfig.subheading_ne : voiceConfig.subheading_en;
  const emptyTitleText = lang === 'ne' ? voiceConfig.empty_title_ne : voiceConfig.empty_title_en;
  const emptyDescText = lang === 'ne' ? voiceConfig.empty_desc_ne : voiceConfig.empty_desc_en;

  return (
    <div className="min-h-[75vh]">
      <section className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-4">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-[#D62828]">
            <MessageSquareHeart className="h-5 w-5" />
            <span>{t('feedback.eyebrow')}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F242D] leading-tight">
            {t('feedback.title')}
          </h1>
          <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
            {t('feedback.subtitle')}
          </p>
        </div>
      </section>

      {/* Community Voice — Fully Customizable from Admin Panel */}
      {voiceConfig.show_section && (
        <section className={`border-b border-gray-200 ${sectionBgClass}`}>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
            <div className="max-w-2xl space-y-2.5">
              {eyebrowText && (
                <div className="inline-flex items-center gap-2 text-sm font-bold text-[#A4161A]">
                  <Quote className="h-5 w-5" aria-hidden="true" />
                  <span>{eyebrowText}</span>
                </div>
              )}
              {headingText && (
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F242D] leading-tight">
                  {headingText}
                </h2>
              )}
              {subheadingText && (
                <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                  {subheadingText}
                </p>
              )}
            </div>

            {voicesLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-56 rounded-2xl bg-gray-100 animate-pulse" />
                ))}
              </div>
            ) : voices.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-red-200 bg-white/80 px-6 py-10 text-center space-y-2">
                <Quote className="h-8 w-8 mx-auto text-[#D62828]/45" aria-hidden="true" />
                <p className="font-display text-lg font-bold text-[#1F242D]">
                  {emptyTitleText}
                </p>
                <p className="text-sm text-gray-600 max-w-md mx-auto">
                  {emptyDescText}
                </p>
              </div>
            ) : (
              <div className={gridClass}>
                {voices.map((voice, index) => {
                  const isSpotlightLead =
                    voiceConfig.layout_style === 'spotlight' &&
                    index === 0 &&
                    voices.length > 1;
                  const cardAccent =
                    voiceConfig.card_theme === 'crimson'
                      ? 'border-[#A4161A]/30 bg-white'
                      : voiceConfig.card_theme === 'warm'
                        ? 'border-amber-200/80 bg-white'
                        : 'border-gray-200 bg-white';
                  const isHighlighted = highlightedId === voice.id;
                  return (
                    <article
                      key={voice.id}
                      id={`voice-${voice.id}`}
                      className={`flex flex-col justify-between rounded-2xl border p-6 shadow-xs transition-all hover:shadow-md scroll-mt-28 ${
                        isSpotlightLead
                          ? voiceConfig.columns === 2
                            ? 'md:col-span-2'
                            : 'md:col-span-2 lg:col-span-3'
                          : ''
                      } ${
                        voice.featured
                          ? 'border-[#D62828]/35 bg-gradient-to-b from-red-50/55 via-white to-white ring-1 ring-[#D62828]/10'
                          : cardAccent
                      } ${isHighlighted ? 'ring-2 ring-[#A4161A] shadow-md' : ''}`}
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <Quote className="h-7 w-7 text-[#D62828]/75 shrink-0" aria-hidden="true" />
                          {voice.featured && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#A4161A]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#A4161A]">
                              <Star className="h-3 w-3 fill-[#D62828] text-[#D62828]" aria-hidden="true" />
                              {lang === 'ne' ? 'प्रमुख' : 'Featured'}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-[#1F242D] leading-relaxed whitespace-pre-line ${
                            isSpotlightLead ? 'text-base sm:text-lg font-medium' : 'text-sm sm:text-[15px]'
                          }`}
                        >
                          &ldquo;{voice.quote}&rdquo;
                        </p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {voiceConfig.show_photos &&
                            (voice.photo_url && isSafeImageUrl(voice.photo_url) ? (
                              <img
                                src={voice.photo_url}
                                alt={voice.name}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-12 w-12 rounded-full object-cover object-top border-2 border-[#D62828]/30 shrink-0"
                              />
                            ) : (
                              <div className="h-12 w-12 rounded-full bg-red-50 border-2 border-[#D62828]/25 flex items-center justify-center font-display text-sm font-extrabold text-[#A4161A] shrink-0">
                                {getInitials(voice.name)}
                              </div>
                            ))}
                          <div className="min-w-0 flex-1">
                            <h3 className="font-display text-sm sm:text-base font-bold text-[#1F242D] leading-snug truncate">
                              {voice.name}
                            </h3>
                            {(voice.role_title || voice.organization) && (
                              <p className="text-xs text-gray-600 leading-snug line-clamp-2">
                                {[voice.role_title, voice.organization].filter(Boolean).join(' · ')}
                              </p>
                            )}
                            {voice.profile_url && isSafeHttpUrl(voice.profile_url) && (
                              <a
                                href={voice.profile_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#0A66C2] hover:underline"
                              >
                                {lang === 'ne' ? 'प्रोफाइल हेर्नुहोस्' : 'View Profile'}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>

                        {voiceConfig.show_share_buttons && (
                          <VoiceShareMenu
                            voice={voice}
                            lang={lang}
                            isOpen={openShareId === voice.id}
                            onToggle={() =>
                              setOpenShareId((curr) => (curr === voice.id ? null : voice.id))
                            }
                            onClose={() => setOpenShareId(null)}
                          />
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-6">
        {submitted ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 sm:p-10 text-center space-y-4">
            <div className="mx-auto h-14 w-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="font-display text-2xl font-bold text-emerald-900">
              {t('feedback.successTitle')}
            </h2>
            <p className="text-base text-emerald-800 max-w-md mx-auto leading-relaxed">
              {t('feedback.successDesc')}
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Button size="lg" onClick={() => setSubmitted(false)}>
                {t('feedback.sendAnother')}
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/">{t('common.backHome')}</Link>
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="rounded-2xl border border-gray-200 bg-white shadow-sm p-6 sm:p-9 grid grid-cols-1 sm:grid-cols-2 gap-6"
          >
            <div className="sm:col-span-2 rounded-xl border border-gray-200 bg-[#F8F9FA] px-4 py-3 text-xs sm:text-sm text-gray-600">
              {lang === 'ne'
                ? 'तलको प्रतिक्रिया फारम निजी हो — यो सिधै प्रशासकलाई मात्र जान्छ र सार्वजनिक पोर्टलमा देखाइँदैन।'
                : 'Your feedback submitted below is private — it goes directly to our admin team and is never shown publicly.'}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-800">
                {t('feedback.name')}
              </label>
              <Input
                className="h-11 text-base"
                placeholder={t('feedback.namePlaceholder')}
                {...register('name')}
              />
              {errors.name && (
                <p className="mt-1.5 text-sm text-[#A4161A]">{String(errors.name.message)}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-800">
                {t('feedback.email')}
              </label>
              <Input
                type="email"
                className="h-11 text-base"
                placeholder="you@example.com"
                {...register('email')}
              />
              {errors.email && (
                <p className="mt-1.5 text-sm text-[#A4161A]">{String(errors.email.message)}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-800">
                {t('feedback.category')}
              </label>
              <SelectField className="h-11 text-base" {...register('category')}>
                <option value="General Experience">
                  {lang === 'ne' ? 'सामान्य अनुभव' : 'General Experience'}
                </option>
                <option value="Donor Directory">
                  {lang === 'ne' ? 'रक्तदाता सूची' : 'Donor Directory'}
                </option>
                <option value="Hospital & Blood Bank Info">
                  {lang === 'ne' ? 'अस्पताल र ब्लड बैंक जानकारी' : 'Hospital & Blood Bank Info'}
                </option>
                <option value="Ambulance Service">
                  {lang === 'ne' ? 'एम्बुलेन्स सेवा' : 'Ambulance Service'}
                </option>
                <option value="Donations & Relief">
                  {lang === 'ne' ? 'सहयोग र राहत' : 'Donations & Relief'}
                </option>
              </SelectField>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-800">
                {t('feedback.rating')}
              </label>
              <div className="flex items-center gap-2 h-11">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setValue('rating', star)}
                    className="p-1 cursor-pointer transition-transform hover:scale-110"
                    aria-label={`Rate ${star} out of 5`}
                  >
                    <Star
                      className={`h-7 w-7 ${
                        star <= currentRating ? 'fill-[#D62828] text-[#D62828]' : 'text-gray-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-gray-800">
                {t('feedback.message')}
              </label>
              <Textarea
                rows={5}
                className="text-base"
                placeholder={t('feedback.messagePlaceholder')}
                {...register('message')}
              />
              {errors.message && (
                <p className="mt-1.5 text-sm text-[#A4161A]">{String(errors.message.message)}</p>
              )}
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-gray-100">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-[#D62828]"
              >
                <ArrowLeft className="h-4 w-4" />
                {t('common.backHome')}
              </Link>
              <Button type="submit" size="lg" className="px-8" disabled={isSubmitting}>
                <MessageSquareHeart className="h-4 w-4" />
                {isSubmitting ? t('feedback.submitting') : t('feedback.submit')}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
