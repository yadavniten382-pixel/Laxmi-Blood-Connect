import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { activateNepaliTranslation, restoreEnglishOriginal } from '@/src/services/domTranslator';

export type Language = 'en' | 'ne';

const STORAGE_KEY = 'lbc_lang';

export const DEFAULT_TRANSLATIONS: Record<string, { en: string; ne: string }> = {
  // Brand & Common
  'brand.name': { en: 'Laxmi Blood Connects', ne: 'लक्ष्मी ब्लड कनेक्ट्स' },
  'brand.short': { en: 'LBC Nepal', ne: 'एलबीसी नेपाल' },
  'common.contactLabel': { en: 'Contact:', ne: 'ठेगाना:' },
  'common.callUs': { en: 'Call Us:', ne: 'सम्पर्क:' },
  'common.visitors': { en: 'Visitors:', ne: 'आगन्तुक:' },
  'common.call': { en: 'Call', ne: 'कल गर्नुहोस्' },
  'common.callNow': { en: 'Call Now', ne: 'अहिले कल गर्नुहोस्' },
  'common.whatsapp': { en: 'WhatsApp', ne: 'ह्वाट्सएप' },
  'common.openSection': { en: 'Open Section', ne: 'हेर्नुहोस्' },
  'common.loading': { en: 'Loading...', ne: 'लोड हुँदैछ...' },
  'common.backHome': { en: 'Back to Home', ne: 'गृहपृष्ठमा फर्कनुहोस्' },

  // Navigation
  'nav.home': { en: 'Home', ne: 'गृहपृष्ठ' },
  'nav.about': { en: 'About', ne: 'हाम्रो बारेमा' },
  'nav.findBlood': { en: 'Find Blood', ne: 'रगत खोज्नुहोस्' },
  'nav.campaigns': { en: 'Campaigns', ne: 'अभियानहरू' },
  'nav.fundraiser': { en: 'Fundraiser', ne: 'सहयोग कोष' },
  'nav.contact': { en: 'Contact', ne: 'सम्पर्क' },
  'nav.services': { en: 'Services', ne: 'सेवाहरू' },
  'nav.gallery': { en: 'Photo Gallery', ne: 'फोटो ग्यालरी' },
  'nav.hospitals': { en: 'Hospitals & Blood Banks', ne: 'अस्पताल र ब्लड बैंक' },
  'nav.ambulances': { en: 'Emergency Ambulances', ne: 'आपतकालीन एम्बुलेन्स' },
  'nav.blogs': { en: 'Health Blog & Guides', ne: 'स्वास्थ्य ब्लग र जानकारी' },
  'nav.team': { en: 'Partners & Contact', ne: 'साझेदार र सम्पर्क' },
  'nav.terms': { en: 'Terms & Conditions', ne: 'नियम तथा शर्तहरू' },
  'nav.feedback': { en: 'Feedback', ne: 'प्रतिक्रिया' },
  'nav.donateBlood': { en: 'Donate Blood', ne: 'रक्तदान गर्नुहोस्' },
  'nav.requestBlood': { en: 'Request Blood', ne: 'रगत अनुरोध' },
  'nav.signIn': { en: 'Sign In', ne: 'लगइन' },
  'nav.signOut': { en: 'Sign Out', ne: 'लगआउट' },
  'nav.createAccount': { en: 'Create Account', ne: 'खाता खोल्नुहोस्' },
  'nav.myAccount': { en: 'My Account', ne: 'मेरो खाता' },
  'nav.developerConsole': { en: 'Developer Console', ne: 'एडमिन प्यानल' },

  // Homepage Hero & Status
  'hero.defaultHeadline': {
    en: 'Every Drop Connects a Life Across Nepal.',
    ne: 'हरेक थोपा रगतले नेपालभर जीवन जोड्छ।',
  },
  'hero.defaultSubheadline': {
    en: 'Laxmi Blood Connect unites voluntary blood donors, emergency blood requests, hospitals, ambulances, and community relief in one clear, easy-to-use platform.',
    ne: 'लक्ष्मी ब्लड कनेक्टले स्वयम्सेवी रक्तदाता, आपतकालीन रगत अनुरोध, अस्पताल, एम्बुलेन्स र मानवीय सहयोगलाई एउटै सरल र भरपर्दो मञ्चमा जोड्छ।',
  },
  'hero.findBloodCta': { en: 'Find Blood Now', ne: 'अहिले रगत खोज्नुहोस्' },
  'hero.becomeDonorCta': { en: 'Become a Donor', ne: 'रक्तदाता बन्नुहोस्' },
  'status.title': { en: 'Live Blood Request Status', ne: 'प्रत्यक्ष रगत अनुरोध स्थिति' },
  'status.subtitle': {
    en: 'Updated directly as requests are received and fulfilled by our coordination team.',
    ne: 'हाम्रो समन्वय टोलीद्वारा अनुरोध प्राप्त र पूरा हुँदा प्रत्यक्ष अद्यावधिक गरिन्छ।',
  },
  'status.submitOrTrack': { en: 'Submit or Track Request', ne: 'अनुरोध पठाउनुहोस् वा हेर्नुहोस्' },
  'status.pending': { en: 'Pending Requests', ne: 'बाँकी अनुरोधहरू' },
  'status.pendingNote': { en: 'Open cases waiting for blood', ne: 'रगतको प्रतीक्षामा रहेका केसहरू' },
  'status.fulfilled': { en: 'Fulfilled Requests', ne: 'पूरा भएका अनुरोधहरू' },
  'status.fulfilledNote': { en: 'Cases solved by our team', ne: 'हाम्रो टोलीले समाधान गरेका केसहरू' },
  'status.total': { en: 'Total Requests Tracked', ne: 'कुल ट्र्याक गरिएका अनुरोध' },
  'status.totalNote': { en: 'Both solved and open cases', ne: 'समाधान भएका र बाँकी दुवै' },
  'status.donors': { en: 'Approved Voluntary Donors', ne: 'प्रमाणित स्वयम्सेवी रक्तदाता' },
  'status.donorsNote': { en: 'Verified donors ready to help', ne: 'सहयोग गर्न तयार प्रमाणित रक्तदाता' },
  'status.campaigns': { en: 'Total Campaigns Done', ne: 'सम्पन्न कुल अभियानहरू' },
  'status.mobilized': { en: 'Total Donors Mobilized', ne: 'परिचालित कुल रक्तदाता' },
  'status.mobilizedNote': { en: 'Multiple donors mobilized per case', ne: 'प्रत्येक केसका लागि खटिएका रक्तदाता' },

  // Homepage Directory Hub
  'hub.eyebrow': { en: 'Explore Portal', ne: 'सेवा निर्देशिका' },
  'hub.title': { en: 'Everything You Need, One Click Away', ne: 'सबै सेवा, एक क्लिकको दूरीमा' },
  'hub.subtitle': {
    en: 'Choose a section below to jump straight to donors, hospitals, ambulances, photo gallery, policies, or feedback.',
    ne: 'रक्तदाता, अस्पताल, एम्बुलेन्स, फोटो ग्यालरी, नियम तथा शर्त वा प्रतिक्रियाका लागि तलको कुनै पनि विकल्प छान्नुहोस्।',
  },
  'hub.donors.title': { en: 'Find Blood Donors', ne: 'रक्तदाता खोज्नुहोस्' },
  'hub.donors.desc': {
    en: 'Filter verified donors by blood group & district, or send an emergency blood request without an account.',
    ne: 'रक्त समूह र जिल्लाअनुसार रक्तदाता खोज्नुहोस् वा खाता बिना नै आपतकालीन रगत अनुरोध पठाउनुहोस्।',
  },
  'hub.register.title': { en: 'Become a Donor', ne: 'रक्तदाता दर्ता' },
  'hub.register.desc': {
    en: 'Register as a voluntary blood donor with your age, blood group, and permanent/temporary address.',
    ne: 'आफ्नो उमेर, रक्त समूह तथा स्थायी र अस्थायी ठेगानासहित स्वयम्सेवी रक्तदाताका रूपमा दर्ता हुनुहोस्।',
  },
  'hub.hospitals.title': { en: 'Hospitals & Blood Banks', ne: 'अस्पताल र ब्लड बैंक' },
  'hub.hospitals.desc': {
    en: 'Search partner hospitals and blood banks by name or location with map directions.',
    ne: 'नाम वा स्थानअनुसार अस्पताल र ब्लड बैंक खोज्नुहोस् र नक्सामा दिशा निर्देशन हेर्नुहोस्।',
  },
  'hub.ambulances.title': { en: 'Emergency Ambulances', ne: 'आपतकालीन एम्बुलेन्स' },
  'hub.ambulances.desc': {
    en: 'Reach 24/7 ambulance services quickly via direct phone call, WhatsApp, or GPS map.',
    ne: 'सिधा फोन कल, ह्वाट्सएप वा नक्सामार्फत २४ सै घण्टा एम्बुलेन्स सेवामा सम्पर्क गर्नुहोस्।',
  },
  'hub.campaigns.title': { en: 'Blood Campaigns', ne: 'रक्तदान अभियानहरू' },
  'hub.campaigns.desc': {
    en: 'Browse upcoming, ongoing, and completed community blood donation drives.',
    ne: 'आगामी, चलिरहेका र सम्पन्न भएका सामुदायिक रक्तदान अभियानहरू हेर्नुहोस्।',
  },
  'hub.gallery.title': { en: 'Photo Gallery', ne: 'फोटो ग्यालरी' },
  'hub.gallery.desc': {
    en: 'View curated photos from our donation camps, outreach events, and volunteers.',
    ne: 'रक्तदान शिविर, सचेतना कार्यक्रम र स्वयम्सेवकका तस्वीर संग्रह हेर्नुहोस्।',
  },
  'hub.fundraising.title': { en: 'Fundraising & Relief', ne: 'आर्थिक सहयोग र राहत' },
  'hub.fundraising.desc': {
    en: 'Support LBC Nepal operations via QR transfer or apply for verified patient assistance.',
    ne: 'क्यूआरमार्फत संस्थालाई सहयोग गर्नुहोस् वा बिरामी आर्थिक सहायताका लागि आवेदन दिनुहोस्।',
  },
  'hub.blogs.title': { en: 'Health Blog & Guides', ne: 'स्वास्थ्य ब्लग र मार्गदर्शिका' },
  'hub.blogs.desc': {
    en: 'Read helpful donation guides, blood safety facts, and inspiring community stories.',
    ne: 'रक्तदान मार्गदर्शन, रगत सुरक्षा जानकारी र प्रेरणादायी सामुदायिक कथाहरू पढ्नुहोस्।',
  },
  'hub.terms.title': { en: 'Terms & Regulations', ne: 'नियम, शर्त र कानून PDF' },
  'hub.terms.desc': {
    en: 'Review our organization terms, privacy policy, and view the official uploaded PDF rules.',
    ne: 'संस्थाका नियम, गोपनीयता नीति र एडमिनद्वारा अपलोड गरिएको आधिकारिक PDF फाइल हेर्नुहोस्।',
  },
  'hub.feedback.title': { en: 'Share Feedback', ne: 'प्रतिक्रिया पठाउनुहोस्' },
  'hub.feedback.desc': {
    en: 'Rate our service or suggest ways we can improve emergency blood response.',
    ne: 'हाम्रो सेवाको मूल्याङ्कन गर्नुहोस् वा आपतकालीन रक्त समन्वय सुधारका लागि सुझाव दिनुहोस्।',
  },

  // Homepage About / Partners / Contact
  'about.defaultTitle': {
    en: 'About Laxmi Blood Connects (LBC Nepal)',
    ne: 'लक्ष्मी ब्लड कनेक्ट्स (एलबीसी नेपाल) को बारेमा',
  },
  'about.defaultSummary': {
    en: 'Founded to eliminate preventable delays in emergency blood access, LBC Nepal coordinates voluntary donor registries, hospital blood banks, and verified humanitarian medical assistance across Nepal.',
    ne: 'आपतकालीन समयमा रगतको अभावका कारण हुने ढिलाइ अन्त्य गर्न स्थापित एलबीसी नेपालले नेपालभर स्वयम्सेवी रक्तदाता, अस्पताल र मानवीय स्वास्थ्य सहायताको समन्वय गर्दछ।',
  },
  'about.missionLabel': { en: '01. Our Mission', ne: '०१. हाम्रो उद्देश्य' },
  'about.missionTitle': { en: 'Rapid & Safe Blood Access', ne: 'छिटो र सुरक्षित रगत पहुँच' },
  'about.missionText': {
    en: 'To build a transparent, zero-cost, rapid-response blood donor and medical assistance network accessible to every family.',
    ne: 'हरेक परिवारका लागि पारदर्शी, निःशुल्क र छिटो प्रतिक्रिया दिने रक्तदाता तथा स्वास्थ्य सहायता सञ्जाल निर्माण गर्नु।',
  },
  'about.visionLabel': { en: '02. Our Vision', ne: '०२. हाम्रो दृष्टिकोण' },
  'about.visionTitle': { en: 'Zero Preventable Delays', ne: 'रोक्न सकिने ढिलाइ शून्य' },
  'about.visionText': {
    en: 'A Nepal where no patient waits in crisis for safe, screened blood or urgent humanitarian support.',
    ne: 'यस्तो नेपाल जहाँ कुनै पनि बिरामीले सुरक्षित रगत वा आपतकालीन मानवीय सहयोगको लागि पर्खन नपरोस्।',
  },
  'about.feedbackBtn': { en: 'Give Feedback', ne: 'प्रतिक्रिया दिनुहोस्' },
  'about.termsBtn': { en: 'Terms & Conditions', ne: 'नियम तथा शर्तहरू' },

  'partners.title': {
    en: 'Supporting Organizations & Partners',
    ne: 'सहयोगी संस्था र साझेदारहरू',
  },
  'partners.subtitle': {
    en: 'Partner hospitals, youth organizations, and community collectives supporting our mission.',
    ne: 'हाम्रो अभियानलाई साथ दिने साझेदार अस्पताल, युवा संस्था र सामुदायिक समूहहरू।',
  },

  'team.title': {
    en: 'Our Team Members',
    ne: 'हाम्रा टिम सदस्यहरू',
  },
  'team.subtitle': {
    en: 'Dedicated volunteers, coordinators, and leaders serving communities across Nepal.',
    ne: 'नेपालभर समुदायको सेवामा समर्पित स्वयम्सेवक, संयोजक र नेतृत्वकर्ताहरू।',
  },
  'team.category.core': { en: 'Core Team', ne: 'मुख्य टिम' },
  'team.category.executive': { en: 'Executive Member', ne: 'कार्यकारी सदस्य' },
  'team.category.general': { en: 'General Team', ne: 'साधारण सदस्य' },
  'team.category.volunteer': { en: 'Volunteer', ne: 'स्वयम्सेवक' },

  'contact.emergencySupport': {
    en: 'Contact & Emergency Support',
    ne: 'सम्पर्क र आपतकालीन सहयोग',
  },
  'contact.center': { en: 'Coordination Center', ne: 'समन्वय केन्द्र' },
  'contact.emailLabel': { en: 'Verification & Inquiries', ne: 'सोधपुछ र प्रमाणीकरण' },

  // Footer
  'footer.tagline': {
    en: 'Coordinating voluntary blood donations, verified hospitals, emergency transport, and humanitarian patient relief across Nepal.',
    ne: 'नेपालभर स्वयम्सेवी रक्तदान, प्रमाणित अस्पताल, आपतकालीन एम्बुलेन्स र बिरामी राहत समन्वय गर्ने गैर-नाफामूलक संस्था।',
  },
  'footer.bloodEmergency': { en: 'Blood & Emergency', ne: 'रगत र आपतकालीन' },
  'footer.communityRelief': { en: 'Community & Relief', ne: 'समुदाय र राहत' },
  'footer.contactDesk': { en: 'Contact Desk', ne: 'सम्पर्क डेस्क' },
  'footer.searchDonors': { en: 'Search Blood Donors', ne: 'रक्तदाता खोज्नुहोस्' },
  'footer.donorReg': { en: 'Donor Registration', ne: 'रक्तदाता दर्ता' },
  'footer.hospitals': { en: 'Hospitals & Blood Banks', ne: 'अस्पताल र ब्लड बैंक' },
  'footer.ambulances': { en: 'Ambulance Directory', ne: 'एम्बुलेन्स सूची' },
  'footer.gallery': { en: 'Photo Gallery', ne: 'फोटो ग्यालरी' },
  'footer.campaigns': { en: 'Blood Donation Campaigns', ne: 'रक्तदान अभियान' },
  'footer.blogs': { en: 'Medical & Community Blogs', ne: 'स्वास्थ्य तथा सामुदायिक ब्लग' },
  'footer.donateLbc': { en: 'Donate to LBC Nepal', ne: 'संस्थालाई सहयोग गर्नुहोस्' },
  'footer.applyAssistance': { en: 'Apply for Assistance', ne: 'सहायताको लागि आवेदन' },
  'footer.feedbackBtn': { en: 'Share Feedback', ne: 'प्रतिक्रिया पठाउनुहोस्' },
  'footer.termsBtn': { en: 'Terms & Conditions', ne: 'नियम तथा शर्तहरू' },
  'footer.copyright': {
    en: 'Laxmi Blood Connects (LBC Nepal). Non-Profit Organization.',
    ne: 'लक्ष्मी ब्लड कनेक्ट्स (एलबीसी नेपाल)। गैर-नाफामूलक संस्था।',
  },

  // Feedback Page
  'feedback.eyebrow': { en: 'Community Voice', ne: 'समुदायको आवाज' },
  'feedback.title': { en: 'Share Your Feedback With LBC Nepal', ne: 'एलबीसी नेपालसँग आफ्नो प्रतिक्रिया साझा गर्नुहोस्' },
  'feedback.subtitle': {
    en: 'Help us improve blood donor response times, hospital listings, and emergency coordination.',
    ne: 'रक्तदाता समन्वय, अस्पताल सूची र आपतकालीन सेवा सुधार गर्न हामीलाई मद्दत गर्नुहोस्।',
  },
  'feedback.successTitle': { en: 'Thank you for your feedback!', ne: 'तपाईंको प्रतिक्रियाको लागि धन्यवाद!' },
  'feedback.successDesc': {
    en: 'Our team reviews every submission carefully to keep LBC Nepal fast, accurate, and trustworthy.',
    ne: 'हाम्रो टोलीले एलबीसी नेपाललाई छिटो, सही र भरपर्दो राख्न प्रत्येक प्रतिक्रियाको ध्यानपूर्वक समीक्षा गर्छ।',
  },
  'feedback.sendAnother': { en: 'Send Another', ne: 'अर्को पठाउनुहोस्' },
  'feedback.name': { en: 'Your Name *', ne: 'तपाईंको नाम *' },
  'feedback.namePlaceholder': { en: 'Full name', ne: 'पूरा नाम' },
  'feedback.email': { en: 'Email (Optional)', ne: 'इमेल (ऐच्छिक)' },
  'feedback.category': { en: 'Category', ne: 'विषय' },
  'feedback.rating': { en: 'Rating (1 to 5)', ne: 'मूल्याङ्कन (१ देखि ५)' },
  'feedback.message': { en: 'Message *', ne: 'सन्देश *' },
  'feedback.messagePlaceholder': {
    en: 'Tell us about your experience or suggest an update...',
    ne: 'आफ्नो अनुभव वा सुधारका लागि सुझाव लेख्नुहोस्...',
  },
  'feedback.submit': { en: 'Submit Feedback', ne: 'प्रतिक्रिया पठाउनुहोस्' },
  'feedback.submitting': { en: 'Submitting...', ne: 'पठाउँदै...' },

  // Terms & Conditions Page
  'terms.eyebrow': { en: 'Legal & Governance', ne: 'कानून तथा नीति' },
  'terms.title': { en: 'Terms, Conditions & Official Regulations', ne: 'नियम, शर्त तथा आधिकारिक कानूनहरू' },
  'terms.subtitle': {
    en: 'Please read our voluntary blood donation guidelines, privacy commitments, and official organization laws PDF uploaded by LBC Nepal administrators.',
    ne: 'कृपया हाम्रो स्वयम्सेवी रक्तदान मार्गदर्शिका, गोपनीयता प्रतिबद्धता र एलबीसी नेपाल एडमिनद्वारा अपलोड गरिएको आधिकारिक नियम PDF अध्ययन गर्नुहोस्।',
  },
  'terms.pdfHeading': {
    en: 'Official Laws & Regulations Document (PDF)',
    ne: 'आधिकारिक कानून तथा नियम दस्तावेज (PDF)',
  },
  'terms.pdfSub': {
    en: 'Uploaded and maintained directly by the LBC Nepal administration.',
    ne: 'एलबीसी नेपाल प्रशासनद्वारा सिधै अपलोड र अद्यावधिक गरिएको।',
  },
  'terms.openPdf': { en: 'Open PDF', ne: 'PDF खोल्नुहोस्' },
  'terms.downloadPdf': { en: 'Download PDF', ne: 'PDF डाउनलोड' },
  'terms.effectiveDate': { en: 'Effective Date:', ne: 'लागू मिति:' },
  'terms.lastUpdated': { en: 'Last Updated:', ne: 'अन्तिम अद्यावधिक:' },
  'terms.noPdfNote': {
    en: 'No external laws PDF has been uploaded yet. Once published by the administrator, it will appear here for instant viewing and download.',
    ne: 'अहिलेसम्म आधिकारिक नियमको PDF अपलोड गरिएको छैन। एडमिनले अपलोड गरेपछि यहाँबाट सिधै हेर्न र डाउनलोड गर्न सकिनेछ।',
  },
  'terms.togglePreview': { en: 'Toggle Preview', ne: 'पूर्वावलोकन देखाउनुहोस्/लुकाउनुहोस्' },
  'terms.adminNote': { en: 'Important Notice from LBC Nepal', ne: 'एलबीसी नेपालको महत्वपूर्ण सूचना' },

  // Gallery Page
  'gallery.eyebrow': { en: 'Community Moments', ne: 'समुदायका क्षणहरू' },
  'gallery.title': { en: 'Photo Gallery', ne: 'फोटो ग्यालरी' },
  'gallery.subtitle': {
    en: 'Explore photos from Laxmi Blood Connect donation drives, hospital outreach, volunteer mobilization, and awareness programs across Nepal.',
    ne: 'नेपालभर सञ्चालित रक्तदान शिविर, अस्पताल समन्वय, स्वयम्सेवक अभियान र सचेतना कार्यक्रमका तस्वीरहरू हेर्नुहोस्।',
  },
};

export type TextOverridesMap = Record<string, { en?: string; ne?: string }>;

const TEXT_OVERRIDES_STORAGE_KEY = 'lbc_text_overrides_v1';

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (key: string, fallback?: string) => string;
  textOverrides: TextOverridesMap;
  applyTextOverrides: (overrides: TextOverridesMap) => void;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'ne') return saved;
    } catch {
      // Ignore storage access issues
    }
    return 'en';
  });

  const [textOverrides, setTextOverrides] = useState<TextOverridesMap>(() => {
    try {
      const raw = window.localStorage.getItem(TEXT_OVERRIDES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as TextOverridesMap;
        }
      }
    } catch {
      // Ignore storage access issues
    }
    return {};
  });

  const applyTextOverrides = useCallback((next: TextOverridesMap) => {
    const safeNext = next && typeof next === 'object' && !Array.isArray(next) ? next : {};
    setTextOverrides(safeNext);
    try {
      window.localStorage.setItem(TEXT_OVERRIDES_STORAGE_KEY, JSON.stringify(safeNext));
    } catch {
      // Ignore storage access issues
    }
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<TextOverridesMap>;
      if (custom.detail && typeof custom.detail === 'object') {
        applyTextOverrides(custom.detail);
      }
    };
    window.addEventListener('lbc:text-overrides-updated', handler);
    return () => window.removeEventListener('lbc:text-overrides-updated', handler);
  }, [applyTextOverrides]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage access issues
    }
    if (lang === 'ne') {
      // Let React commit translated t() values first, then translate the entire DOM
      const timer = window.setTimeout(() => activateNepaliTranslation(), 30);
      return () => window.clearTimeout(timer);
    }
    restoreEnglishOriginal();
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'en' ? 'ne' : 'en'));
  }, []);

  const t = useCallback(
    (key: string, fallback?: string) => {
      const override = textOverrides[key];
      const overrideVal = override ? (override[lang] || (lang === 'ne' ? undefined : override.en)) : undefined;
      if (overrideVal && String(overrideVal).trim()) {
        return String(overrideVal);
      }
      const entry = DEFAULT_TRANSLATIONS[key];
      if (!entry) return fallback || key;
      return entry[lang] || entry.en || fallback || key;
    },
    [lang, textOverrides]
  );

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, t, textOverrides, applyTextOverrides }),
    [lang, setLang, toggleLang, t, textOverrides, applyTextOverrides]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
