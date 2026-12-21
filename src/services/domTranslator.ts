// Whole-portal automatic English <-> Nepali live DOM translator.
// - Instant built-in dictionary for core LBC copy (0ms, offline-safe).
// - Batched free live translation + localStorage cache for ALL remaining English
//   text (dynamic DB items, inner portals, forms, modals, placeholders, admin panel).
// - WeakMap snapshots restore exact original English instantaneously on toggle back.

const CACHE_STORAGE_KEY = 'lbc_ne_translate_cache_v1';
const MAX_CACHE_ENTRIES = 2500;
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'PATH', 'CODE', 'PRE']);
const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'] as const;
const BATCH_SEP = '\n[[[LBC_SEP]]]\n';
const BATCH_SIZE = 16;
const MAX_CONCURRENCY = 3;

const NE_PHRASE_DICT: Record<string, string> = {
  // Common UI / Actions
  'Search': 'खोज्नुहोस्',
  'Filter': 'छान्नुहोस्',
  'Filters': 'फिल्टरहरू',
  'Reset': 'रिसेट गर्नुहोस्',
  'Clear': 'हटाउनुहोस्',
  'Clear Filters': 'फिल्टर हटाउनुहोस्',
  'Apply': 'लागू गर्नुहोस्',
  'Submit': 'पेश गर्नुहोस्',
  'Save': 'सेभ गर्नुहोस्',
  'Save Changes': 'परिवर्तन सेभ गर्नुहोस्',
  'Saving...': 'सेभ हुँदैछ...',
  'Cancel': 'रद्द गर्नुहोस्',
  'Close': 'बन्द गर्नुहोस्',
  'Edit': 'सम्पादन',
  'Delete': 'मेटाउनुहोस्',
  'Remove': 'हटाउनुहोस्',
  'Add': 'थप्नुहोस्',
  'Create': 'सिर्जना गर्नुहोस्',
  'Update': 'अद्यावधिक गर्नुहोस्',
  'View': 'हेर्नुहोस्',
  'Details': 'विवरण',
  'Back': 'पछाडि',
  'Next': 'अर्को',
  'Previous': 'अघिल्लो',
  'Loading...': 'लोड हुँदैछ...',
  'Submitting...': 'पेश हुँदैछ...',
  'Yes': 'हो',
  'No': 'होइन',
  'All': 'सबै',
  'Optional': 'ऐच्छिक',
  'Required': 'अनिवार्य',
  'Active': 'सक्रिय',
  'Inactive': 'निष्क्रिय',
  'Suspended': 'निलम्बित',
  'Pending': 'बाँकी',
  'Verified': 'प्रमाणित',
  'Approved': 'स्वीकृत',
  'Rejected': 'अस्वीकृत',
  'Fulfilled': 'पूरा भयो',
  'Completed': 'सम्पन्न',
  'Ongoing': 'चलिरहेको',
  'Upcoming': 'आगामी',
  'Cancelled': 'रद्द गरिएको',
  'Available': 'उपलब्ध',
  'Unavailable': 'अनुपलब्ध',
  'Recently Donated': 'भर्खरै रक्तदान गरेको',
  'Critical': 'अति गम्भीर',
  'Urgent': 'अत्यावश्यक',
  'Standard': 'सामान्य',
  'Actions': 'कार्यहरू',
  'Status': 'स्थिति',
  'Date': 'मिति',
  'Time': 'समय',
  'Name': 'नाम',
  'Email': 'इमेल',
  'Email Address': 'इमेल ठेगाना',
  'Phone': 'फोन',
  'Phone Number': 'फोन नम्बर',
  'Mobile Number': 'मोबाइल नम्बर',
  'Address': 'ठेगाना',
  'Location': 'स्थान',
  'Description': 'विवरण',
  'Message': 'सन्देश',
  'Category': 'वर्ग',
  'Type': 'प्रकार',
  'Role': 'भूमिका',
  'Joined': 'जोडिएको मिति',
  'Age': 'उमेर',
  'Password': 'पासवर्ड',
  'Confirm Password': 'पासवर्ड पुष्टि गर्नुहोस्',
  'Sign In': 'साइन इन',
  'Signing in...': 'साइन इन हुँदैछ...',
  'Sign Out': 'साइन आउट',
  'Create Account': 'खाता खोल्नुहोस्',
  'Creating Account...': 'खाता खोलिँदैछ...',
  'Password Recovery': 'पासवर्ड पुन:प्राप्ति',
  'My Account': 'मेरो खाता',
  'My Profile': 'मेरो प्रोफाइल',
  'Account Settings': 'खाता सेटिङहरू',
  'Notifications': 'सूचनाहरू',

  // Location selectors
  'Province': 'प्रदेश',
  'All Provinces': 'सबै प्रदेश',
  'Select Province': 'प्रदेश छान्नुहोस्',
  'District': 'जिल्ला',
  'All Districts': 'सबै जिल्ला',
  'Select District': 'जिल्ला छान्नुहोस्',
  'Local Municipality': 'स्थानीय तह',
  'Municipality': 'नगरपालिका / गाउँपालिका',
  'All Municipalities': 'सबै स्थानीय तह',
  'Select District First': 'पहिले जिल्ला छान्नुहोस्',
  'Ward': 'वडा',
  'All Wards': 'सबै वडा',
  'Select Ward': 'वडा छान्नुहोस्',

  // Blood / Donor / Requests
  'Blood Group': 'रक्त समूह',
  'All Blood Groups': 'सबै रक्त समूह',
  'Find Blood': 'रगत खोज्नुहोस्',
  'Find Blood Donors': 'रक्तदाता खोज्नुहोस्',
  'Become a Donor': 'रक्तदाता बन्नुहोस्',
  'Donate Blood': 'रक्तदान गर्नुहोस्',
  'Request Blood': 'रगत अनुरोध',
  'Submit Blood Request': 'रगत अनुरोध पठाउनुहोस्',
  'Patient Name': 'बिरामीको नाम',
  'Admitted Hospital': 'भर्ना भएको अस्पताल',
  'Hospital Name': 'अस्पतालको नाम',
  'Hospital Department': 'अस्पताल विभाग',
  'Bed Number': 'बेड नम्बर',
  'Units Needed': 'आवश्यक युनिट',
  'Required Date': 'आवश्यक मिति',
  'Urgency': 'अत्यावश्यकता',
  'Urgency Level': 'अत्यावश्यकता स्तर',
  'Emergency': 'आपतकालीन',
  'Contact Details': 'सम्पर्क विवरण',
  'Additional Info': 'थप जानकारी',
  'Donor Directory': 'रक्तदाता निर्देशिका',
  'No donors found': 'कुनै रक्तदाता भेटिएन',
  'Last Blood Donation Date': 'अन्तिम रक्तदान मिति',
  'Nagrita Number (Citizenship Number)': 'नागरिकता नम्बर',
  'Blood Bank': 'ब्लड बैंक',
  'Blood Banks': 'ब्लड बैंकहरू',
  'Hospitals': 'अस्पतालहरू',
  'Hospitals & Blood Banks': 'अस्पताल र ब्लड बैंक',
  'Emergency Ambulances': 'आपतकालीन एम्बुलेन्स',
  'Directions': 'दिशा निर्देशन',
  'Open in Google Maps': 'गुगल म्याप्समा खोल्नुहोस्',
  'Get Directions': 'दिशा हेर्नुहोस्',

  // Pages & Portals
  'Blood Campaigns': 'रक्तदान अभियानहरू',
  'Photo Gallery': 'फोटो ग्यालरी',
  'Fundraising & Relief': 'आर्थिक सहयोग र राहत',
  'Health Blog & Guides': 'स्वास्थ्य ब्लग र मार्गदर्शिका',
  'Terms & Conditions': 'नियम तथा शर्तहरू',
  'Feedback': 'प्रतिक्रिया',
  'Admin Overview': 'एडमिन अवलोकन',
  'User Management': 'प्रयोगकर्ता व्यवस्थापन',
  'Registered User': 'दर्ता प्रयोगकर्ता',
  'Admin': 'एडमिन',
  'Super Admin': 'सुपर एडमिन',
  'Activate': 'सक्रिय गर्नुहोस्',
  'Deactivate': 'निष्क्रिय गर्नुहोस्',
  'Upload': 'अपलोड गर्नुहोस्',
  'Image URL': 'तस्वीरको URL',
  'Direct Upload': 'सिधै अपलोड',
  'Full Name': 'पूरा नाम',
  'General Address / Nearby Landmark (Optional)': 'सामान्य ठेगाना / नजिकको चिनारी (ऐच्छिक)',
  'Same as permanent address': 'स्थायी ठेगाना जस्तै',
  'Have you donated blood before?': 'के तपाईंले पहिले रक्तदान गर्नुभएको छ?',
  "No, I haven't donated yet": 'छैन, मैले अहिलेसम्म रक्तदान गरेको छैन',
  'Yes, I have donated': 'हो, मैले रक्तदान गरेको छु',
  'Already have an account?': 'पहिले नै खाता छ?',
  'Create Public Account': 'सार्वजनिक खाता खोल्नुहोस्',
  'Create Your Public Account': 'आफ्नो सार्वजनिक खाता खोल्नुहोस्',
  'Create Account & Save Profile': 'खाता खोल्नुहोस् र प्रोफाइल सेभ गर्नुहोस्',
  'Public User Sign In': 'सार्वजनिक प्रयोगकर्ता साइन इन',
  'ID Password': 'आईडी पासवर्ड',
  'Total Registered Users': 'कुल दर्ता प्रयोगकर्ता',
  'Total Approved Donors': 'कुल प्रमाणित रक्तदाता',
  'Total Blood Requests': 'कुल रगत अनुरोधहरू',
  'Total Campaigns': 'कुल अभियानहरू',
  'Completed Campaigns': 'सम्पन्न अभियानहरू',
  'Ongoing Campaigns': 'चलिरहेका अभियानहरू',
  'Upcoming Campaigns': 'आगामी अभियानहरू',
  'Recent Admin Audit Activity': 'हालैका एडमिन गतिविधिहरू',

  // Full inner portal coverage (forms, placeholders, empty states, dashboards)
  'Account No:': 'खाता नं:',
  'Account Settings & Security': 'खाता सेटिङ र सुरक्षा',
  'Additional Notes (Optional)': 'थप टिप्पणी (ऐच्छिक)',
  'Admin Email': 'एडमिन इमेल',
  'Administrator Email': 'प्रशासक इमेल',
  'Administrator Full Name': 'प्रशासक पूरा नाम',
  'Amount (NPR) *': 'रकम (रु.) *',
  'Any Status': 'कुनै पनि स्थिति',
  'Apply as Blood Donor': 'रक्तदाताका रूपमा आवेदन दिनुहोस्',
  'Apply for Beneficiary Financial Assistance': 'बिरामी आर्थिक सहायताका लागि आवेदन दिनुहोस्',
  'Article not found': 'लेख भेटिएन',
  'Auto-filled from your account:': 'तपाईंको खाताबाट स्वतः भरिएको:',
  'Availability': 'उपलब्धता',
  'Back to Blogs': 'ब्लगमा फर्कनुहोस्',
  'Back to Campaigns': 'अभियानमा फर्कनुहोस्',
  'Bank / Wallet Reference Code': 'बैंक / वालेट सन्दर्भ कोड',
  'Bank Name, Account Holder, Account Number...': 'बैंकको नाम, खाताधनी, खाता नम्बर...',
  'Bank:': 'बैंक:',
  'Bed Number (Optional)': 'बेड नम्बर (ऐच्छिक)',
  'Bio / Notes': 'परिचय / टिप्पणी',
  'Blood Donation History': 'रक्तदान इतिहास',
  'Branch:': 'शाखा:',
  'Browse Donor Directory': 'रक्तदाता निर्देशिका हेर्नुहोस्',
  'Campaign Photo Gallery': 'अभियान फोटो ग्यालरी',
  'Campaign not found': 'अभियान भेटिएन',
  'Change Profile Photo': 'प्रोफाइल फोटो परिवर्तन गर्नुहोस्',
  'Choose Strong Password (8+ chars)': 'बलियो पासवर्ड छान्नुहोस् (कम्तीमा ८ अक्षर)',
  'City / District / Ward': 'शहर / जिल्ला / वडा',
  'Cover Image': 'कभर तस्वीर',
  'Current Password': 'हालको पासवर्ड',
  'Current living area, tole, or landmark': 'हालको बसोबास क्षेत्र, टोल वा चिनारी',
  'Date of Birth': 'जन्म मिति',
  'Dedication or campaign preference...': 'समर्पण वा अभियान प्राथमिकता...',
  'Direct Support Contact': 'सिधा सहयोग सम्पर्क',
  'Donate Blood (Auto-Filled)': 'रक्तदान गर्नुहोस् (स्वतः भरिएको)',
  'Donor Note / Bio (Optional)': 'रक्तदाता टिप्पणी (ऐच्छिक)',
  'Eligible to donate blood now!': 'अहिले रक्तदान गर्न योग्य हुनुहुन्छ!',
  'Email (Optional)': 'इमेल (ऐच्छिक)',
  'Enter administrator password': 'प्रशासक पासवर्ड लेख्नुहोस्',
  'Enter clear headline': 'स्पष्ट शीर्षक लेख्नुहोस्',
  'Enter your age': 'आफ्नो उमेर लेख्नुहोस्',
  'Enter your full legal name': 'आफ्नो पूरा नाम लेख्नुहोस्',
  'Enter your password': 'आफ्नो पासवर्ड लेख्नुहोस्',
  'Filter Ambulances': 'एम्बुलेन्स छान्नुहोस्',
  'Fulfilled Requests': 'पूरा भएका अनुरोधहरू',
  'Full legal name': 'पूरा कानुनी नाम',
  'Full name': 'पूरा नाम',
  'Initial Super Admin Setup Available': 'प्रारम्भिक सुपर एडमिन सेटअप उपलब्ध छ',
  'Last Donation Date': 'अन्तिम रक्तदान मिति',
  'Last Donation Date (Optional)': 'अन्तिम रक्तदान मिति (ऐच्छिक)',
  'Last donation:': 'अन्तिम रक्तदान:',
  'List': 'सूची',
  'Make a Contribution': 'सहयोग प्रदान गर्नुहोस्',
  'Medical diagnosis or emergency treatment': 'चिकित्सा समस्या वा आपतकालीन उपचार',
  'Message (Optional)': 'सन्देश (ऐच्छिक)',
  'Message of support (optional)': 'समर्थनको सन्देश (ऐच्छिक)',
  'Minimum 8 characters': 'कम्तीमा ८ अक्षर',
  'Mobile number not listed': 'मोबाइल नम्बर उपलब्ध छैन',
  'My Beneficiary Assistance Applications': 'मेरा आर्थिक सहायता आवेदनहरू',
  'My Blood Requests': 'मेरा रगत अनुरोधहरू',
  'My Donations & Receipt Status': 'मेरा सहयोग र रसिद स्थिति',
  'My Donor Applications': 'मेरा रक्तदाता आवेदनहरू',
  'My Submitted Articles': 'मेरा पेश गरिएका लेखहरू',
  'My Submitted Feedback': 'मेरा पेश गरिएका प्रतिक्रियाहरू',
  'Name, ward, or area...': 'नाम, वडा वा क्षेत्र...',
  'New Password (min 8 chars)': 'नयाँ पासवर्ड (कम्तीमा ८ अक्षर)',
  'No Photos Yet': 'अहिलेसम्म फोटो छैन',
  'No beneficiary assistance applications submitted.': 'कुनै आर्थिक सहायता आवेदन पेश गरिएको छैन।',
  'No blood requests submitted under your account.': 'तपाईंको खाताबाट कुनै रगत अनुरोध पेश गरिएको छैन।',
  'No donations submitted while signed in.': 'साइन इन हुँदा कुनै सहयोग पेश गरिएको छैन।',
  'No feedback submitted from this account.': 'यस खाताबाट कुनै प्रतिक्रिया पेश गरिएको छैन।',
  'No matching approved donors found': 'मिल्दोजुल्दो प्रमाणित रक्तदाता भेटिएन',
  'Not specified': 'उल्लेख नगरिएको',
  'Official LBC QR & Bank Transfer Details': 'आधिकारिक एलबीसी क्यूआर र बैंक विवरण',
  'One or two sentence summary...': 'एक वा दुई वाक्यको सारांश...',
  'Optional landmark or extra directions': 'ऐच्छिक चिनारी वा थप ठेगाना',
  'Organizer': 'आयोजक',
  "Patient's full name": 'बिरामीको पूरा नाम',
  'Pending Requests': 'बाँकी अनुरोधहरू',
  'Permanent Address': 'स्थायी ठेगाना',
  'Permanent Street / Tole Address': 'स्थायी सडक / टोल ठेगाना',
  'Please select Permanent Province, District, and Municipality.': 'कृपया स्थायी प्रदेश, जिल्ला र स्थानीय तह छान्नुहोस्।',
  'Please select Permanent Province, District, Local Municipality, and Ward.': 'कृपया स्थायी प्रदेश, जिल्ला, स्थानीय तह र वडा छान्नुहोस्।',
  'Please select Temporary Province, District, and Municipality.': 'कृपया अस्थायी प्रदेश, जिल्ला र स्थानीय तह छान्नुहोस्।',
  'Preferred hospital proximity or convenient hours...': 'पायक पर्ने अस्पताल वा उपयुक्त समय...',
  'Profile Photo (Optional)': 'प्रोफाइल फोटो (ऐच्छिक)',
  'Re-enter your password': 'पासवर्ड पुन: लेख्नुहोस्',
  'Recent Verified Supporters': 'हालैका प्रमाणित सहयोगीहरू',
  'Register as Donor': 'रक्तदाता दर्ता गर्नुहोस्',
  'Related Articles': 'सम्बन्धित लेखहरू',
  'Requests solved till now': 'अहिलेसम्म समाधान भएका अनुरोधहरू',
  'Results:': 'नतिजाहरू:',
  'Return to Sign In': 'साइन इनमा फर्कनुहोस्',
  'Save Profile': 'प्रोफाइल सेभ गर्नुहोस्',
  'Search Directory': 'निर्देशिका खोज्नुहोस्',
  'Search Name or Locality': 'नाम वा स्थान खोज्नुहोस्',
  'Search articles...': 'लेखहरू खोज्नुहोस्...',
  'Search service or provider name...': 'सेवा वा संस्थाको नाम खोज्नुहोस्...',
  'Section Heading': 'खण्ड शीर्षक',
  'Select category': 'वर्ग छान्नुहोस्',
  'Server Admin Passcode': 'सर्भर एडमिन पासकोड',
  'Services:': 'सेवाहरू:',
  'Sign In to Submit Article': 'लेख पेश गर्न साइन इन गर्नुहोस्',
  'Submit Article': 'लेख पेश गर्नुहोस्',
  'Submit Support Receipt': 'सहयोग रसिद पेश गर्नुहोस्',
  'Submit Transaction Receipt for Verification': 'प्रमाणीकरणको लागि कारोबार रसिद पेश गर्नुहोस्',
  'Submit a Blood Request': 'रगत अनुरोध पेश गर्नुहोस्',
  'Submit a Community or Medical Article': 'सामुदायिक वा स्वास्थ्य लेख पेश गर्नुहोस्',
  'Support Beneficiary Case': 'बिरामी केसमा सहयोग गर्नुहोस्',
  'Supporting Partners': 'सहयोगी साझेदारहरू',
  'Temporary Address': 'अस्थायी ठेगाना',
  'Temporary / Current Address': 'अस्थायी / हालको ठेगाना',
  'Temporary Street / Tole Address': 'अस्थायी सडक / टोल ठेगाना',
  'Total Participants': 'कुल सहभागीहरू',
  'Total Requests Handled': 'कुल हेरिएका अनुरोधहरू',
  'Transaction Reference *': 'कारोबार सन्दर्भ नम्बर *',
  'Update Password': 'पासवर्ड अद्यावधिक गर्नुहोस्',
  'Venue & Municipality': 'स्थान र नगरपालिका',
  'View Details': 'विवरण हेर्नुहोस्',
  'View My Dashboard': 'मेरो ड्यासबोर्ड हेर्नुहोस्',
  'Waiting for blood fulfillment': 'रगत आपूर्तिको प्रतीक्षामा',
  'Ward, Street, City': 'वडा, टोल, शहर',
  'Write an Article': 'लेख लेख्नुहोस्',
  'Write your health guide or community story here...': 'यहाँ आफ्नो स्वास्थ्य जानकारी वा सामुदायिक कथा लेख्नुहोस्...',
  'You have no notifications.': 'तपाईंसँग कुनै सूचना छैन।',
  'You have not submitted a donor registration yet.': 'तपाईंले अहिलेसम्म रक्तदाता दर्ता पेश गर्नुभएको छैन।',
  'You have not written any articles yet.': 'तपाईंले अहिलेसम्म कुनै लेख लेख्नुभएको छैन।',
  'Your Name *': 'तपाईंको नाम *',
  'Developer Console': 'एडमिन प्यानल',
  'Personal & Contact Information': 'व्यक्तिगत र सम्पर्क विवरण',
  '1. Personal & Contact Information': '१. व्यक्तिगत र सम्पर्क विवरण',
  '2. Permanent Address (Nepal)': '२. स्थायी ठेगाना (नेपाल)',
  '3. Temporary / Current Address': '३. अस्थायी / हालको ठेगाना',
  '4. Recent Blood Donation History': '४. हालैको रक्तदान इतिहास',
  '5. Account Password': '५. खाता पासवर्ड',
  'Nagrita Number (Citizenship Number) (Optional)': 'नागरिकता नम्बर (ऐच्छिक)',
  'Last Blood Donation Date (Optional)': 'अन्तिम रक्तदान मिति (ऐच्छिक)',
  'Used privately by Laxmi Blood Connect administrators for identity verification. Never displayed publicly.': 'पहिचान प्रमाणीकरणका लागि मात्र प्रशासकले निजी रूपमा प्रयोग गर्नेछन्। सार्वजनिक रूपमा देखाइने छैन।',
  'Save your full contact, permanent & temporary address (all 7 provinces, 77 districts & 753 municipalities of Nepal), blood group, and donation history once. When you choose Donate Blood later, your form fills automatically.': 'आफ्नो सम्पर्क, स्थायी र अस्थायी ठेगाना (नेपालका ७ प्रदेश, ७७ जिल्ला र ७५३ स्थानीय तह), रक्त समूह र रक्तदान इतिहास एकपटक सेभ गर्नुहोस्। पछि रक्तदान गर्दा फारम स्वतः भरिनेछ।',
  'Sign in to view your saved profile, manage blood donation history, and auto-fill donor applications.': 'आफ्नो सेभ गरिएको प्रोफाइल हेर्न, रक्तदान इतिहास व्यवस्थापन गर्न र रक्तदाता आवेदन स्वतः भर्न साइन इन गर्नुहोस्।',
  'My Donor Application': 'मेरो रक्तदाता आवेदन',
  'My Blogs': 'मेरा ब्लगहरू',
  'My Donations': 'मेरा सहयोगहरू',
  'My Beneficiary Cases': 'मेरा बिरामी केसहरू',
  'My Feedback': 'मेरा प्रतिक्रियाहरू',
  'Submit Donor Application': 'रक्तदाता आवेदन पेश गर्नुहोस्',
  'Donor Profile Published': 'रक्तदाता प्रोफाइल प्रकाशित भयो',
  'Donor Application Submitted': 'रक्तदाता आवेदन पेश भयो',
  'Browse All': 'सबै हेर्नुहोस्',
  'Open Section': 'हेर्नुहोस्',
  'Call Now': 'अहिले कल गर्नुहोस्',
  'WhatsApp': 'ह्वाट्सएप',
  'Call': 'कल गर्नुहोस्',
  'Privacy & Public Directory Controls': 'गोपनीयता र सार्वजनिक निर्देशिका नियन्त्रण',
  'Hospital & Blood Bank Directory': 'अस्पताल र ब्लड बैंक निर्देशिका',
  'Emergency Ambulance Directory': 'आपतकालीन एम्बुलेन्स निर्देशिका',
  'Community Blood Donation Campaigns': 'सामुदायिक रक्तदान अभियानहरू',
  'Fundraising & Patient Relief': 'आर्थिक सहयोग र बिरामी राहत',
  'Select Department': 'विभाग छान्नुहोस्',
  'Emergency / Casualty': 'आपतकालीन विभाग',
  'ICU / CCU': 'आइसीयू / सीसीयू',
  'Surgery / Operation Theater': 'शल्यक्रिया / अपरेशन थिएटर',
  'Gynecology / Maternity': 'प्रसूति तथा स्त्री रोग',
  'Orthopedics / Trauma': 'हाडजोर्नी / ट्रमा',
  'Pediatrics / NICU': 'बालरोग / एनआइसीयू',
  'Medicine / General Ward': 'मेडिसिन / सामान्य वार्ड',
  'Dialysis / Nephrology': 'डायलासिस / मिर्गौला रोग',
  'Oncology / Hematology': 'क्यान्सर / रक्त रोग',
  'Other Department': 'अन्य विभाग',
  // Nepal 7 Provinces
  'Koshi Province': 'कोशी प्रदेश',
  'Madhesh Province': 'मधेश प्रदेश',
  'Bagmati Province': 'बागमती प्रदेश',
  'Gandaki Province': 'गण्डकी प्रदेश',
  'Lumbini Province': 'लुम्बिनी प्रदेश',
  'Karnali Province': 'कर्णाली प्रदेश',
  'Sudurpashchim Province': 'सुदूरपश्चिम प्रदेश',
};

const memCache = new Map<string, string>();
const inflightMap = new Map<string, Promise<string>>();
const originalTextMap = new WeakMap<Text, string>();
const appliedTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Map<string, string>>();
const appliedAttrMap = new WeakMap<Element, Map<string, string>>();

let activeLang: 'en' | 'ne' = 'en';
let observer: MutationObserver | null = null;
let flushTimer: number | null = null;
let isApplying = false;
let cacheLoaded = false;
let cacheSaveTimer: number | null = null;
let googleBlockedUntil = 0;
let myMemoryBlockedUntil = 0;

function loadCache() {
  if (cacheLoaded) return;
  cacheLoaded = true;
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, string>;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.length > 0) {
        memCache.set(k, v);
      }
    }
  } catch {
    // ignore storage errors
  }
}

function scheduleSaveCache() {
  if (cacheSaveTimer !== null) return;
  cacheSaveTimer = window.setTimeout(() => {
    cacheSaveTimer = null;
    try {
      const obj: Record<string, string> = {};
      const entries = Array.from(memCache.entries());
      const slice = entries.length > MAX_CACHE_ENTRIES ? entries.slice(-MAX_CACHE_ENTRIES) : entries;
      for (const [k, v] of slice) {
        obj[k] = v;
      }
      window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
    } catch {
      // ignore quota / private mode
    }
  }, 600);
}

function lookupCached(trimmed: string): string | undefined {
  const dictHit = NE_PHRASE_DICT[trimmed];
  if (dictHit) return dictHit;
  // Also match trailing colon or asterisk cleanly (e.g., "Age *")
  const starMatch = trimmed.match(/^(.*?)\s*(\*|:)$/);
  if (starMatch) {
    const base = starMatch[1].trim();
    const baseHit = NE_PHRASE_DICT[base];
    if (baseHit) return `${baseHit}${starMatch[2] === '*' ? ' *' : ':'}`;
  }
  return memCache.get(trimmed);
}

function shouldSkipText(trimmed: string): boolean {
  if (!trimmed || trimmed.length < 2) return true;
  // Must contain at least one English Latin letter
  if (!/[A-Za-z]/.test(trimmed)) return true;
  // Preserve standalone blood groups (A+, O-, AB+, etc.)
  if (/^(A|B|AB|O)[+-]$/i.test(trimmed)) return true;
  // Preserve email addresses
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return true;
  // Preserve URLs / domain names
  if (/^(https?:\/\/|www\.)\S+$/i.test(trimmed)) return true;
  // Preserve short acronyms like LBC/EN? No, let dictionary/translator handle words except pure codes
  if (/^[A-Z0-9._-]{1,2}$/.test(trimmed) && !/^(No|To|In|At|On|Of|Or|By|Up|Id|OK|Go)$/i.test(trimmed)) {
    return true;
  }
  // Preserve currency / phone-only tokens with minimal letters (e.g. "+977 980...")
  if (/^[+\d\s\-().:/]+$/.test(trimmed)) return true;
  return false;
}

function isSkippedElement(el: Element | null): boolean {
  let curr: Element | null = el;
  while (curr) {
    if (SKIP_TAGS.has(curr.tagName)) return true;
    if (curr.hasAttribute('data-no-translate')) return true;
    if (curr.getAttribute('translate') === 'no') return true;
    if ((curr as HTMLElement).isContentEditable) return true;
    curr = curr.parentElement;
  }
  return false;
}

function splitWhitespace(value: string): [string, string, string] {
  const m = value.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!m) return ['', value, ''];
  return [m[1], m[2], m[3]];
}

async function fetchGoogleTranslateBatch(texts: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (texts.length === 0 || Date.now() < googleBlockedUntil) return result;

  const joined = texts.join(BATCH_SEP);
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ne&dt=t&q=${encodeURIComponent(joined)}`;
  const res = await fetch(url);
  if (res.status === 429 || res.status === 403) {
    // Back off briefly so we don't spam rate-limited endpoints
    googleBlockedUntil = Date.now() + 5 * 60 * 1000;
    throw new Error(`Translate rate limited (${res.status})`);
  }
  if (!res.ok) throw new Error(`Translate failed (${res.status})`);
  const data = (await res.json()) as any;
  const fullTranslated: string = Array.isArray(data?.[0])
    ? data[0].map((part: any) => (typeof part?.[0] === 'string' ? part[0] : '')).join('')
    : '';

  if (texts.length === 1) {
    if (fullTranslated.trim()) result.set(texts[0], fullTranslated.trim());
    return result;
  }

  const parts = fullTranslated.split(/\s*\[\[\[LBC_SEP\]\]\]\s*/);
  if (parts.length === texts.length) {
    for (let i = 0; i < texts.length; i += 1) {
      const val = (parts[i] || '').trim();
      if (val) result.set(texts[i], val);
    }
    return result;
  }

  // Fallback: translate each line individually if separator shifted
  for (const t of texts) {
    if (Date.now() < googleBlockedUntil) break;
    try {
      const singleUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ne&dt=t&q=${encodeURIComponent(t)}`;
      const r = await fetch(singleUrl);
      if (r.status === 429 || r.status === 403) {
        googleBlockedUntil = Date.now() + 5 * 60 * 1000;
        break;
      }
      if (!r.ok) continue;
      const d = (await r.json()) as any;
      const out = Array.isArray(d?.[0])
        ? d[0].map((p: any) => (typeof p?.[0] === 'string' ? p[0] : '')).join('').trim()
        : '';
      if (out) result.set(t, out);
    } catch {
      // skip failing single item
    }
  }
  return result;
}

async function fetchMyMemoryFallback(text: string): Promise<string | null> {
  if (Date.now() < myMemoryBlockedUntil) return null;
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|ne`;
    const res = await fetch(url);
    if (res.status === 429 || res.status === 403) {
      myMemoryBlockedUntil = Date.now() + 10 * 60 * 1000;
      return null;
    }
    if (!res.ok) return null;
    const data = (await res.json()) as any;
    const translated = data?.responseData?.translatedText;
    if (
      typeof translated === 'string' &&
      translated.trim() &&
      !/MYMEMORY WARNING|QUERY LENGTH LIMIT|PLEASE SELECT/i.test(translated)
    ) {
      return translated.trim();
    }
    return null;
  } catch {
    return null;
  }
}

async function translateBatchWithFallback(texts: string[]): Promise<Map<string, string>> {
  if (Date.now() >= googleBlockedUntil) {
    try {
      const out = await fetchGoogleTranslateBatch(texts);
      if (out.size > 0) return out;
    } catch {
      // try MyMemory fallback below
    }
  }
  const fallbackMap = new Map<string, string>();
  if (Date.now() >= myMemoryBlockedUntil) {
    for (const t of texts) {
      if (Date.now() < myMemoryBlockedUntil) break;
      const val = await fetchMyMemoryFallback(t);
      if (val) fallbackMap.set(t, val);
    }
  }
  return fallbackMap;
}

function collectPendingTargets(root: Node) {
  const textTargets: Array<{ node: Text; orig: string; lead: string; trimmed: string; trail: string }> = [];
  const attrTargets: Array<{ el: Element; attr: string; orig: string; lead: string; trimmed: string; trail: string }> = [];
  const missing = new Set<string>();

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let node: Node | null = walker.currentNode;
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const textNode = node as Text;
      const parent = textNode.parentElement;
      if (parent && !isSkippedElement(parent)) {
        const current = textNode.nodeValue || '';
        const applied = appliedTextMap.get(textNode);
        if (current !== applied) {
          // Capture fresh original English if this is a brand-new or React-updated node
          if (/[A-Za-z]/.test(current) || !originalTextMap.has(textNode)) {
            originalTextMap.set(textNode, current);
          }
        }
        const orig = originalTextMap.get(textNode) || current;
        const [lead, trimmed, trail] = splitWhitespace(orig);
        if (!shouldSkipText(trimmed)) {
          textTargets.push({ node: textNode, orig, lead, trimmed, trail });
          if (!lookupCached(trimmed)) missing.add(trimmed);
        }
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      if (!isSkippedElement(el)) {
        for (const attr of TRANSLATABLE_ATTRS) {
          const val = el.getAttribute(attr);
          if (!val) continue;
          let origMap = originalAttrMap.get(el);
          if (!origMap) {
            origMap = new Map();
            originalAttrMap.set(el, origMap);
          }
          let appMap = appliedAttrMap.get(el);
          if (!appMap) {
            appMap = new Map();
            appliedAttrMap.set(el, appMap);
          }
          if (val !== appMap.get(attr)) {
            if (/[A-Za-z]/.test(val) || !origMap.has(attr)) {
              origMap.set(attr, val);
            }
          }
          const orig = origMap.get(attr) || val;
          const [lead, trimmed, trail] = splitWhitespace(orig);
          if (!shouldSkipText(trimmed)) {
            attrTargets.push({ el, attr, orig, lead, trimmed, trail });
            if (!lookupCached(trimmed)) missing.add(trimmed);
          }
        }
      }
    }
    node = walker.nextNode();
  }

  return { textTargets, attrTargets, missing: Array.from(missing) };
}

function applyTranslations(
  textTargets: Array<{ node: Text; orig: string; lead: string; trimmed: string; trail: string }>,
  attrTargets: Array<{ el: Element; attr: string; orig: string; lead: string; trimmed: string; trail: string }>
) {
  if (activeLang !== 'ne') return;
  isApplying = true;
  try {
    for (const item of textTargets) {
      if (!item.node.isConnected) continue;
      const hit = lookupCached(item.trimmed);
      if (hit) {
        const nextVal = `${item.lead}${hit}${item.trail}`;
        if (item.node.nodeValue !== nextVal) {
          item.node.nodeValue = nextVal;
        }
        appliedTextMap.set(item.node, nextVal);
      }
    }
    for (const item of attrTargets) {
      if (!item.el.isConnected) continue;
      const hit = lookupCached(item.trimmed);
      if (hit) {
        const nextVal = `${item.lead}${hit}${item.trail}`;
        if (item.el.getAttribute(item.attr) !== nextVal) {
          item.el.setAttribute(item.attr, nextVal);
        }
        let appMap = appliedAttrMap.get(item.el);
        if (!appMap) {
          appMap = new Map();
          appliedAttrMap.set(item.el, appMap);
        }
        appMap.set(item.attr, nextVal);
      }
    }
  } finally {
    isApplying = false;
  }
}

async function runTranslationSweep() {
  if (activeLang !== 'ne' || !document.body) return;
  loadCache();

  const { textTargets, attrTargets, missing } = collectPendingTargets(document.body);
  // Apply everything already in dictionary/cache immediately (0ms!)
  applyTranslations(textTargets, attrTargets);

  if (missing.length === 0) return;

  // Deduplicate against inflight fetches
  const toFetch = missing.filter((m) => !inflightMap.has(m));
  if (toFetch.length === 0) return;

  // Split into safe batches
  const chunks: string[][] = [];
  for (let i = 0; i < toFetch.length; i += BATCH_SIZE) {
    chunks.push(toFetch.slice(i, i + BATCH_SIZE));
  }

  let chunkIdx = 0;
  const worker = async () => {
    while (chunkIdx < chunks.length && activeLang === 'ne') {
      const batch = chunks[chunkIdx++];
      let resolveBatch!: (val: Map<string, string>) => void;
      const batchPromise = new Promise<Map<string, string>>((r) => {
        resolveBatch = r;
      });
      for (const item of batch) {
        inflightMap.set(
          item,
          batchPromise.then((m) => m.get(item) || item)
        );
      }
      const translated = await translateBatchWithFallback(batch);
      resolveBatch(translated);
      for (const item of batch) {
        inflightMap.delete(item);
        const val = translated.get(item);
        if (val) memCache.set(item, val);
      }
      if (translated.size > 0) {
        scheduleSaveCache();
        if (activeLang === 'ne') {
          applyTranslations(textTargets, attrTargets);
        }
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(MAX_CONCURRENCY, chunks.length) }, () => worker()));
}

function scheduleSweep(delayMs = 80) {
  if (activeLang !== 'ne') return;
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
  }
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void runTranslationSweep();
  }, delayMs);
}

function startObserver() {
  if (observer || !document.body) return;
  observer = new MutationObserver(() => {
    if (isApplying || activeLang !== 'ne') return;
    scheduleSweep(100);
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...TRANSLATABLE_ATTRS],
  });
}

function stopObserver() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
}

export function activateNepaliTranslation() {
  activeLang = 'ne';
  startObserver();
  void runTranslationSweep();
  // One gentle follow-up sweep for lazy-loaded routes / async API data
  scheduleSweep(500);
}

export function restoreEnglishOriginal() {
  activeLang = 'en';
  stopObserver();
  if (!document.body) return;

  isApplying = true;
  try {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let node: Node | null = walker.currentNode;
    while (node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const textNode = node as Text;
        const orig = originalTextMap.get(textNode);
        const applied = appliedTextMap.get(textNode);
        // Only restore if it still holds the value we translated (don't clobber React updates)
        if (orig !== undefined && textNode.nodeValue === applied) {
          textNode.nodeValue = orig;
        }
        appliedTextMap.delete(textNode);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        const origMap = originalAttrMap.get(el);
        const appMap = appliedAttrMap.get(el);
        if (origMap && appMap) {
          for (const [attr, orig] of origMap.entries()) {
            if (el.getAttribute(attr) === appMap.get(attr)) {
              el.setAttribute(attr, orig);
            }
          }
          appliedAttrMap.delete(el);
        }
      }
      node = walker.nextNode();
    }
  } finally {
    isApplying = false;
  }
}
