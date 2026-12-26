import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2, MessageSquareHeart, Star } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Input, SelectField, Textarea } from '@/src/components/ui/input';
import { CommunityVoiceSection } from '@/src/components/common/CommunityVoiceSection';
import { useLanguage } from '@/src/context/LanguageContext';
import { lbcApi } from '@/src/services/api';
import { feedbackSchema } from '@/src/lib/validation';

export function FeedbackPage() {
  const { lang, t } = useLanguage();
  const [submitted, setSubmitted] = useState(false);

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

      {/* Shared Community Voice Section (also shown on the main public portal homepage) */}
      <CommunityVoiceSection shareBasePath="/feedback" />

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
