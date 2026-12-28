export interface TermsClause {
  id: string;
  enTitle: string;
  neTitle: string;
  enBody: string[];
  neBody: string[];
}

export const DEFAULT_TERMS_CLAUSES: TermsClause[] = [
  {
    id: 'purpose',
    enTitle: '1. Purpose & Non-Profit Humanitarian Nature',
    neTitle: '१. उद्देश्य तथा गैर-नाफामूलक मानवीय प्रकृति',
    enBody: [
      'Laxmi Blood Connects (LBC Nepal) is a voluntary, non-profit community platform built to coordinate safe blood donations, connect patients in need with voluntary donors, share verified hospital/ambulance information, and support humanitarian relief efforts across Nepal.',
      'LBC Nepal does not buy, sell, or trade blood or blood components. Buying or selling human blood is strictly prohibited.',
    ],
    neBody: [
      'लक्ष्मी ब्लड कनेक्ट्स (एलबीसी नेपाल) सुरक्षित रक्तदान समन्वय गर्न, बिरामीलाई स्वयम्सेवी रक्तदातासँग जोड्न, प्रमाणित अस्पताल र एम्बुलेन्स जानकारी प्रदान गर्न तथा मानवीय राहतमा सहयोग पुर्‍याउन स्थापित गैर-नाफामूलक सामुदायिक मञ्च हो।',
      'एलबीसी नेपालले रगत वा रगतका तत्वहरू खरिद, बिक्री वा व्यापार गर्दैन। मानव रगतको खरिद-बिक्री पूर्ण रूपमा निषेधित छ।',
    ],
  },
  {
    id: 'donor-eligibility',
    enTitle: '2. Voluntary Donor Eligibility & Medical Screening',
    neTitle: '२. स्वयम्सेवी रक्तदाता योग्यता तथा स्वास्थ्य परीक्षण',
    enBody: [
      'Voluntary blood donors must generally be between 18 and 65 years of age, healthy, and free from transmissible infections or disqualifying medical conditions.',
      'Final medical eligibility, hemoglobin testing, blood pressure checks, blood grouping, and cross-matching must always be performed by qualified medical personnel at a licensed hospital or blood bank prior to donation or transfusion.',
      'Donors are expected to observe a minimum recovery period (typically 3 months / 90 days) between whole-blood donations and keep their profile details honest and up to date.',
    ],
    neBody: [
      'स्वयम्सेवी रक्तदाता सामान्यतया १८ देखि ६५ वर्ष उमेर समूहको, स्वस्थ र संक्रामक रोगमुक्त हुनुपर्छ।',
      'रक्तदान वा रगत चढाउनुअघि अन्तिम स्वास्थ्य परीक्षण, हेमोग्लोबिन जाँच, रक्तचाप जाँच, रक्त समूह परीक्षण र क्रस-म्याचिङ सधैं मान्यता प्राप्त अस्पताल वा ब्लड बैंकका योग्य स्वास्थ्यकर्मीद्वारा गरिनुपर्छ।',
      'रक्तदाताले एकपटक रक्तदान गरेपछि कम्तीमा ३ महिना (९० दिन) को आराम अवधि पालना गर्नुपर्छ र आफ्नो विवरण सही तथा अद्यावधिक राख्नुपर्छ।',
    ],
  },
  {
    id: 'blood-requests',
    enTitle: '3. Emergency Blood Requests & Coordination Scope',
    neTitle: '३. आपतकालीन रगत अनुरोध तथा समन्वय दायरा',
    enBody: [
      'Anyone facing an emergency medical need may submit a blood request on LBC Nepal without creating an account. Submitting false, fraudulent, or prank blood requests is strictly prohibited and may lead to blocking or legal reporting.',
      'Optional details such as hospital department, bed number, and uploaded hospital blood requisition/prescription photos help our team verify urgent cases faster and reduce miscommunication.',
      'While our team makes best efforts to respond quickly, LBC Nepal cannot guarantee immediate blood availability for every blood group or location. Families should simultaneously coordinate with the admitted hospital blood bank.',
    ],
    neBody: [
      'आपतकालीन अवस्थामा जो कोहीले खाता नबनाईकनै एलबीसी नेपालमा रगतको अनुरोध पठाउन सक्नुहुन्छ। झुटो वा भ्रामक रगत अनुरोध पठाउन पूर्ण रूपमा निषेधित छ।',
      'अस्पतालको विभाग, बेड नम्बर र अस्पतालले दिएको रगत माग फारम (प्रेसक्रिप्सन) को फोटो ऐच्छिक भए पनि यसले हाम्रो टोलीलाई छिटो प्रमाणीकरण र समन्वय गर्न मद्दत गर्दछ।',
      'हाम्रो टोलीले छिटो भन्दा छिटो सहयोग गर्ने प्रयास गर्दछ, तर हरेक रक्त समूह वा स्थानमा तुरुन्तै रगत उपलब्ध हुने ग्यारेन्टी गर्न सकिँदैन। बिरामीको परिवारले अस्पतालको ब्लड बैंकसँग पनि समानान्तर समन्वय गर्नुपर्छ।',
    ],
  },
  {
    id: 'privacy',
    enTitle: '4. Privacy, Consent & Protection of Personal Data',
    neTitle: '४. गोपनीयता, सहमति तथा व्यक्तिगत विवरण सुरक्षा',
    enBody: [
      'Donor contact details (phone number or email) are displayed publicly only when the donor has given explicit consent during registration.',
      'Sensitive documents uploaded to LBC Nepal—such as hospital requisition prescriptions, medical reports, payment receipts, and beneficiary verification documents—are stored securely and restricted strictly to authorized LBC Nepal administrators.',
      'Visitors must never scrape, misuse, sell, or harass donors or patients using contact details obtained through LBC Nepal.',
    ],
    neBody: [
      'रक्तदाताको फोन नम्बर वा इमेल रक्तदाताले दर्ताको समयमा स्पष्ट सहमति दिएको खण्डमा मात्र सार्वजनिक रूपमा देखाइन्छ।',
      'अपलोड गरिएका संवेदनशील कागजातहरू—जस्तै अस्पतालको रगत माग फारम, मेडिकल रिपोर्ट, भुक्तानी रसिद र सहायता आवेदन कागजात—सुरक्षित राखिन्छन् र अधिकृत एलबीसी नेपाल एडमिन बाहेक अरूलाई देखाइँदैन।',
      'एलबीसी नेपालबाट प्राप्त सम्पर्क विवरणको दुरुपयोग गर्ने, अनावश्यक दुःख दिने वा व्यापारिक प्रयोजनमा प्रयोग गर्ने कार्य पूर्ण रूपमा निषेधित छ।',
    ],
  },
  {
    id: 'fundraising',
    enTitle: '5. Fundraising, Donations & Financial Transparency',
    neTitle: '५. आर्थिक सहयोग, चन्दा तथा वित्तीय पारदर्शिता',
    enBody: [
      'Monetary contributions to LBC Nepal or verified beneficiary cases are strictly voluntary. Donors should send funds only using the official bank/QR details published on the Fundraising page.',
      'All submitted payment receipts undergo administrator verification before appearing in public donation totals. LBC Nepal is not responsible for transfers sent to unofficial third-party accounts.',
    ],
    neBody: [
      'एलबीसी नेपाल वा प्रमाणित बिरामी सहायता कोषमा गरिने आर्थिक सहयोग पूर्ण रूपमा स्वैच्छिक हो। कृपया सहयोग पृष्ठमा प्रकाशित आधिकारिक बैंक वा क्यूआर विवरणमार्फत मात्र सहयोग पठाउनुहोस्।',
      'पठाइएका सबै भुक्तानी रसिदहरू सार्वजनिक तथ्याङ्कमा समावेश हुनुअघि एडमिनद्वारा प्रमाणीकरण गरिन्छन्। अनधिकृत खातामा पठाइएको रकमको जिम्मेवारी एलबीसी नेपालले लिनेछैन।',
    ],
  },
  {
    id: 'beneficiaries',
    enTitle: '6. Patient Financial Assistance (Beneficiaries)',
    neTitle: '६. बिरामी आर्थिक सहायता (लाभग्राही) नियमहरू',
    enBody: [
      'Applicants requesting financial relief must provide truthful medical descriptions and supporting hospital documents for verification.',
      'Approval of any beneficiary application depends on document verification, humanitarian urgency, and available community funds. LBC Nepal reserves the right to decline incomplete or unverified claims.',
    ],
    neBody: [
      'आर्थिक सहायताका लागि आवेदन दिने बिरामी वा परिवारले सत्य मेडिकल विवरण र प्रमाणीकरणका लागि अस्पतालका आधिकारिक कागजात पेश गर्नुपर्छ।',
      'सहायता स्वीकृति कागजातको सत्यता, मानवीय आवश्यकता र उपलब्ध कोषमा निर्भर रहन्छ। अपूर्ण वा अप्रमाणित आवेदन अस्वीकार गर्ने अधिकार एलबीसी नेपालमा सुरक्षित रहनेछ।',
    ],
  },
  {
    id: 'conduct',
    enTitle: '7. Acceptable Use & Prohibited Conduct',
    neTitle: '७. उचित प्रयोग तथा निषेधित गतिविधिहरू',
    enBody: [
      'Users agree not to impersonate LBC Nepal staff, post defamatory or misleading health claims, upload malicious files, attempt unauthorized access to administrative areas, or interfere with platform availability.',
      'Violation of these rules may result in removal of content, account suspension, or reporting to relevant authorities under applicable laws of Nepal.',
    ],
    neBody: [
      'प्रयोगकर्ताहरूले एलबीसी नेपाल कर्मचारीको नक्कल नगर्न, भ्रामक स्वास्थ्य जानकारी नराख्न, हानिकारक फाइल अपलोड नगर्न र प्रणालीमा अनधिकृत पहुँचको प्रयास नगर्न सहमति जनाउँछन्।',
      'यी नियमहरूको उल्लङ्घन भएमा सामग्री हटाइने, खाता निलम्बन गरिने वा नेपालको प्रचलित कानूनअनुसार सम्बन्धित निकायमा जानकारी गराइनेछ।',
    ],
  },
  {
    id: 'liability',
    enTitle: '8. Limitation of Liability & Medical Responsibility',
    neTitle: '८. दायित्वको सीमा तथा चिकित्सकीय जिम्मेवारी',
    enBody: [
      'LBC Nepal acts solely as a humanitarian information and coordination bridge. Medical advice, blood collection, laboratory screening, transfusion procedures, and ambulance operation are carried out solely by independent hospitals, blood banks, medical professionals, and transport providers.',
      'To the fullest extent permitted by law, LBC Nepal, its volunteers, and its organizers shall not be liable for any clinical outcome, delay, or dispute arising between third parties.',
    ],
    neBody: [
      'एलबीसी नेपाल केवल मानवीय सूचना र समन्वय सेतुको रूपमा काम गर्दछ। चिकित्सकीय सल्लाह, रक्त संकलन, परीक्षण, रगत चढाउने प्रक्रिया र एम्बुलेन्स सञ्चालन सम्बन्धित अस्पताल, ब्लड बैंक र सेवा प्रदायकको जिम्मेवारी हो।',
      'कानूनले अनुमति दिएसम्म, तेस्रो पक्षबीच उत्पन्न हुने कुनै पनि चिकित्सकीय परिणाम, ढिलाइ वा विवादप्रति एलबीसी नेपाल तथा स्वयम्सेवकहरू उत्तरदायी हुनेछैनन्।',
    ],
  },
  {
    id: 'updates',
    enTitle: '9. Policy Updates & Governing Law',
    neTitle: '९. नीति अद्यावधिक तथा लागू कानून',
    enBody: [
      'These Terms & Conditions are governed by the applicable laws of Nepal. LBC Nepal administrators may update these terms and upload revised official PDF regulations from time to time.',
      'Continued use of Laxmi Blood Connects after updates are posted signifies acceptance of the revised Terms, Conditions, and official PDF regulations.',
    ],
    neBody: [
      'यी नियम तथा शर्तहरू नेपालको प्रचलित कानूनबमोजिम लागू हुनेछन्। एलबीसी नेपाल प्रशासनले समय-समयमा यी नियमहरू परिमार्जन गर्न र नयाँ आधिकारिक PDF दस्तावेज अपलोड गर्न सक्नेछ।',
      'नयाँ नियम प्रकाशित भएपछि पनि प्लेटफर्मको निरन्तर प्रयोग गर्नुभएको खण्डमा परिमार्जित नियमहरू स्वीकार गरिएको मानिनेछ।',
    ],
  },
];

export const DEFAULT_TERMS_CONTACT = {
  enHeading: 'Questions About Our Terms or Policies?',
  neHeading: 'नियम वा गोपनीयता सम्बन्धी प्रश्न छ?',
  enDescription: 'Reach out directly to our coordination desk or share feedback anytime.',
  neDescription:
    'कुनै पनि जानकारी वा सुझावका लागि हाम्रो समन्वय डेस्कमा सम्पर्क गर्नुहोस् वा प्रतिक्रिया पठाउनुहोस्।',
};
