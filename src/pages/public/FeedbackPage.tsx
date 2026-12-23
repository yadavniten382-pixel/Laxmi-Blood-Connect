import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2, ExternalLink, MessageSquareHeart, Quote, Star } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { useLanguage } from '@/src/context/LanguageContext';
import { lbcApi } from '@/src/services/api';
import { feedbackSchema } from '@/src/lib/validation';
import { getInitials, isSafeHttpUrl, isSafeImageUrl } from '@/src/lib/utils';
import type { CommunityVoiceItem } from '@/src/types/lbc';

export function FeedbackPage() {
  const { lang, t } = useLanguage();
  const [submitted, setSubmitted] = useState(false);
  const [voices, setVoices] = useState<CommunityVoiceItem[]>([]);
  const [voicesLoading, setVoicesLoading] = useState(true);

  useEffect(() => {
    let active = true;
    lbcApi
      .getCommunityVoices()
      .then((res) => {
        if (active) setVoices(res.voices || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setVoicesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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

      {/* Community Voice — Curated Voices from Notable Figures, Celebrities & Leaders */}
      <section className="border-b border-gray-200 bg-gradient-to-b from-[#FAF7F5] to-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#A4161A]">
              <Quote className="h-5 w-5" aria-hidden="true" />
              <span>{lang === 'ne' ? 'समुदायको आवाज' : 'Community Voice'}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F242D] leading-tight">
              {lang === 'ne'
                ? 'प्रतिष्ठित व्यक्तित्वहरूको विश्वास र शुभेच्छा'
                : 'Voices from Community Leaders & Public Figures'}
            </h2>
            <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
              {lang === 'ne'
                ? 'लक्ष्मी ब्लड कनेक्ट्सको मानवीय सेवाबारे कलाकार, चिकित्सक, समाजसेवी र सार्वजनिक व्यक्तित्वहरूले व्यक्त गर्नुभएका सकारात्मक विचारहरू।'
                : 'Positive words and encouragement shared by celebrities, medical professionals, civic leaders, and public figures about Laxmi Blood Connects.'}
            </p>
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
                {lang === 'ne' ? 'समुदायको आवाज चाँडै थपिँदैछ' : 'Community Voices Coming Soon'}
              </p>
              <p className="text-sm text-gray-600 max-w-md mx-auto">
                {lang === 'ne'
                  ? 'प्रशासक प्यानलबाट प्रकाशित गरिएका सार्वजनिक व्यक्तित्व र शुभेच्छुकहरूका सकारात्मक सन्देशहरू यहाँ देखिनेछन्।'
                  : 'Positive remarks and endorsements published by our team from public figures, celebrities, and community leaders will be featured here.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {voices.map((voice) => (
                <article
                  key={voice.id}
                  className={`flex flex-col justify-between rounded-2xl border p-6 shadow-xs transition-shadow hover:shadow-md ${
                    voice.featured
                      ? 'border-[#D62828]/35 bg-gradient-to-b from-red-50/55 via-white to-white ring-1 ring-[#D62828]/10'
                      : 'border-gray-200 bg-white'
                  }`}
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
                    <p className="text-sm sm:text-[15px] text-[#1F242D] leading-relaxed whitespace-pre-line">
                      &ldquo;{voice.quote}&rdquo;
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-gray-100 flex items-center gap-3">
                    {voice.photo_url && isSafeImageUrl(voice.photo_url) ? (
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
                    )}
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
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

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
