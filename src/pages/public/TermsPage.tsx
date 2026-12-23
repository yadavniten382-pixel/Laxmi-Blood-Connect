import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Mail,
  MessageSquareHeart,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { useLanguage } from '@/src/context/LanguageContext';
import { lbcApi } from '@/src/services/api';
import { formatDate, getTelHref, isSafePdfUrl, PRIMARY_PHONE, SECONDARY_PHONE } from '@/src/lib/utils';
import { DEFAULT_TERMS_CLAUSES, DEFAULT_TERMS_CONTACT } from '@/src/lib/defaultTerms';
import type { SiteSettings, TermsSettings } from '@/src/types/lbc';

export function TermsPage() {
  const { lang, t } = useLanguage();
  const [terms, setTerms] = useState<TermsSettings | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPreview, setShowPreview] = useState(true);

  useEffect(() => {
    Promise.all([
      lbcApi.getTermsSettings().catch(() => null),
      lbcApi.getHomepageData().catch(() => null),
    ])
      .then(([termsRes, homeRes]) => {
        if (termsRes?.terms) setTerms(termsRes.terms);
        if (homeRes?.site_settings) setSiteSettings(homeRes.site_settings);
      })
      .finally(() => setLoading(false));
  }, []);

  const safePdfUrl = terms?.pdf_url && isSafePdfUrl(terms.pdf_url) ? terms.pdf_url.trim() : '';
  const contactPhone = PRIMARY_PHONE;
  const contactEmail = siteSettings?.contact?.email || 'contact@laxmibloodconnect.org';
  const clauses = Array.isArray(terms?.clauses) ? terms!.clauses! : DEFAULT_TERMS_CLAUSES;

  const contactHeading =
    lang === 'ne'
      ? terms?.contact_heading_ne || DEFAULT_TERMS_CONTACT.neHeading
      : terms?.contact_heading || DEFAULT_TERMS_CONTACT.enHeading;
  const contactDescription =
    lang === 'ne'
      ? terms?.contact_description_ne || DEFAULT_TERMS_CONTACT.neDescription
      : terms?.contact_description || DEFAULT_TERMS_CONTACT.enDescription;

  return (
    <div className="min-h-[75vh]">
      {/* Page Header */}
      <section className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-4">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-[#D62828]">
            <ShieldCheck className="h-5 w-5" />
            <span>{t('terms.eyebrow')}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#1F242D] leading-tight">
            {lang === 'ne' ? t('terms.title') : terms?.title || t('terms.title')}
          </h1>
          <p className="text-base sm:text-lg text-gray-600 max-w-3xl leading-relaxed whitespace-pre-line">
            {lang === 'ne' ? t('terms.subtitle') : terms?.summary || t('terms.subtitle')}
          </p>
          {(terms?.effective_date || terms?.updated_at) && (
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-sm text-gray-500">
              {terms?.effective_date && (
                <span>
                  <strong className="text-gray-700">{t('terms.effectiveDate')}</strong>{' '}
                  {formatDate(terms.effective_date)}
                </span>
              )}
              {terms?.updated_at && (
                <span>
                  <strong className="text-gray-700">{t('terms.lastUpdated')}</strong>{' '}
                  {formatDate(terms.updated_at)}
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
        {/* Official Admin-Uploaded Laws & Regulations PDF Card */}
        <section className="rounded-2xl border border-red-200 bg-white shadow-sm overflow-hidden">
          <div className="p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-gray-100 bg-gradient-to-r from-red-50/80 to-white">
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 rounded-2xl bg-[#D62828] text-white flex items-center justify-center shrink-0 shadow-sm">
                <FileText className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1F242D]">
                  {terms?.pdf_title || t('terms.pdfHeading')}
                </h2>
                <p className="text-sm sm:text-base text-gray-600">
                  {t('terms.pdfSub')}
                  {terms?.pdf_file_name ? ` (${terms.pdf_file_name})` : ''}
                </p>
              </div>
            </div>

            {safePdfUrl && (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Button asChild size="default">
                  <a href={safePdfUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" />
                    {t('terms.openPdf')}
                  </a>
                </Button>
                <Button asChild variant="outline" size="default">
                  <a href={safePdfUrl} download={terms?.pdf_file_name || 'lbc-terms-and-regulations.pdf'}>
                    <Download className="h-4 w-4" />
                    {t('terms.downloadPdf')}
                  </a>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="default"
                  onClick={() => setShowPreview((v) => !v)}
                >
                  {showPreview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {t('terms.togglePreview')}
                </Button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="p-8 text-sm text-gray-500">{t('common.loading')}</div>
          ) : safePdfUrl ? (
            showPreview && (
              <div className="bg-gray-100 p-3 sm:p-5">
                <div className="rounded-xl overflow-hidden border border-gray-200 bg-white shadow-inner">
                  <iframe
                    src={safePdfUrl}
                    title={terms?.pdf_title || 'Official Terms & Regulations PDF'}
                    className="w-full h-[520px] sm:h-[680px]"
                  />
                </div>
                <p className="mt-3 text-center text-xs sm:text-sm text-gray-500">
                  {lang === 'ne'
                    ? 'यदि PDF पूर्वावलोकन खुलेन भने माथिको "PDF खोल्नुहोस्" वा "PDF डाउनलोड" बटन प्रयोग गर्नुहोस्।'
                    : 'If the PDF preview does not load in your browser, use the "Open PDF" or "Download PDF" button above.'}
                </p>
              </div>
            )
          ) : (
            <div className="p-6 sm:p-8 flex items-start gap-3.5 text-gray-600">
              <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-sm sm:text-base leading-relaxed">{t('terms.noPdfNote')}</p>
            </div>
          )}
        </section>

        {/* Optional Admin Note */}
        {terms?.custom_notes && (
          <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 sm:p-7 space-y-2">
            <h3 className="font-display text-lg font-bold text-amber-900">{t('terms.adminNote')}</h3>
            <p className="text-base text-amber-950/90 whitespace-pre-line leading-relaxed">
              {terms.custom_notes}
            </p>
          </section>
        )}

        {/* Structured Terms & Conditions Clauses (Admin-Editable) */}
        {clauses.length > 0 && (
          <section className="space-y-5">
            {clauses.map((clause) => {
              const title = lang === 'ne' ? clause.neTitle || clause.enTitle : clause.enTitle || clause.neTitle;
              const body = lang === 'ne'
                ? (clause.neBody?.length ? clause.neBody : clause.enBody)
                : (clause.enBody?.length ? clause.enBody : clause.neBody);
              return (
                <article
                  key={clause.id}
                  className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 space-y-3"
                >
                  <h2 className="font-display text-xl sm:text-[22px] font-bold text-[#1F242D]">
                    {title}
                  </h2>
                  <div className="space-y-3 text-base text-gray-700 leading-relaxed">
                    {(body || []).map((paragraph, idx) => (
                      <p key={idx} className="whitespace-pre-line">
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* Questions & Feedback Callout (Admin-Editable) */}
        <section className="rounded-2xl bg-[#A4161A] text-white p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-2xl font-bold">{contactHeading}</h2>
            <p className="text-base text-red-50 leading-relaxed whitespace-pre-line">
              {contactDescription}
            </p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-sm text-red-100">
              <a href={getTelHref(contactPhone)} className="inline-flex items-center gap-1.5 hover:text-white">
                <Phone className="h-4 w-4" />
                {contactPhone}
              </a>
              <span className="inline-flex items-center gap-1 text-red-100/90">
                Secondary: {SECONDARY_PHONE}
              </span>
              <a href={`mailto:${contactEmail}`} className="inline-flex items-center gap-1.5 hover:text-white break-all">
                <Mail className="h-4 w-4" />
                {contactEmail}
              </a>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Button asChild size="lg" className="bg-white text-[#A4161A] hover:bg-red-50">
              <Link to="/feedback">
                <MessageSquareHeart className="h-4 w-4" />
                {t('footer.feedbackBtn')}
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
