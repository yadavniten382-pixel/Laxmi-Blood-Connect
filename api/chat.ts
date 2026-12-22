const CHAT_PORTAL_ROUTES: Array<{
  path: string;
  labelEn: string;
  labelNe: string;
  keywords: string[];
}> = [
  {
    path: '/donors#request-blood',
    labelEn: 'Request Blood',
    labelNe: 'रगत माग गर्नुहोस्',
    keywords: ['request blood', 'need blood', 'blood request', 'emergency blood', 'रगत माग', 'रगत चाहियो', 'आपतकालीन'],
  },
  {
    path: '/donors',
    labelEn: 'Find Donors',
    labelNe: 'दाता खोज्नुहोस्',
    keywords: ['find donor', 'donors', 'search donor', 'blood group', 'दाता खोज'],
  },
  {
    path: '/donor-register',
    labelEn: 'Become a Donor',
    labelNe: 'दाता बन्नुहोस्',
    keywords: ['become a donor', 'donate blood', 'donor register', 'register as donor', 'रक्तदान', 'दाता बन्नु'],
  },
  {
    path: '/hospitals',
    labelEn: 'Hospitals & Red Cross',
    labelNe: 'अस्पताल र रेडक्रस',
    keywords: ['hospital', 'blood bank', 'red cross', 'nrcs', 'अस्पताल', 'ब्लड बैंक', 'रेडक्रस'],
  },
  {
    path: '/ambulances',
    labelEn: 'Emergency Ambulances',
    labelNe: 'एम्बुलेन्स सेवा',
    keywords: ['ambulance', 'ems', 'एम्बुलेन्स'],
  },
  {
    path: '/campaigns',
    labelEn: 'Blood Drives & Campaigns',
    labelNe: 'अभियान र क्याम्प',
    keywords: ['campaign', 'camp', 'blood drive', 'event', 'अभियान', 'क्याम्प'],
  },
  {
    path: '/gallery',
    labelEn: 'Photo Gallery',
    labelNe: 'फोटो ग्यालरी',
    keywords: ['gallery', 'photo', 'picture', 'ग्यालरी', 'फोटो'],
  },
  {
    path: '/fundraising',
    labelEn: 'Fundraising & Support',
    labelNe: 'आर्थिक सहयोग',
    keywords: ['fundraising', 'donate money', 'financial', 'beneficiary', 'qr', 'सहयोग', 'फन्ड'],
  },
  {
    path: '/blogs',
    labelEn: 'Health Blogs',
    labelNe: 'स्वास्थ्य ब्लग',
    keywords: ['blog', 'article', 'guide', 'news', 'ब्लग', 'लेख'],
  },
  {
    path: '/terms',
    labelEn: 'Terms & Regulations',
    labelNe: 'नियम तथा सर्तहरू',
    keywords: ['terms', 'condition', 'regulation', 'policy', 'law', 'pdf', 'नियम', 'सर्त'],
  },
  {
    path: '/feedback',
    labelEn: 'Share Feedback',
    labelNe: 'प्रतिक्रिया पठाउनुहोस्',
    keywords: ['feedback', 'suggestion', 'complaint', 'प्रतिक्रिया'],
  },
  {
    path: '/login',
    labelEn: 'Sign In',
    labelNe: 'साइन इन',
    keywords: ['login', 'sign in', 'account', 'लगइन'],
  },
  {
    path: '/dashboard',
    labelEn: 'My Dashboard',
    labelNe: 'मेरो ड्यासबोर्ड',
    keywords: ['dashboard', 'my profile', 'ड्यासबोर्ड'],
  },
];

function detectChatNavigation(text: string, lang: 'en' | 'ne') {
  const q = text.toLowerCase();
  const matched = CHAT_PORTAL_ROUTES.filter((r) => r.keywords.some((kw) => q.includes(kw)));
  const actions = matched.slice(0, 4).map((r) => ({
    label: lang === 'ne' ? r.labelNe : r.labelEn,
    path: r.path,
  }));
  const wantsAutoNav =
    /(take me to|go to|open|navigate to|show me|खोल्नुहोस्|लैजानुहोस्|जान चाहन्छु)/i.test(text);
  const navigateTo = wantsAutoNav && matched.length > 0 ? matched[0].path : null;
  return { actions, navigateTo };
}

export default async function handler(req: any, res: any) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body.' });
    }
  }

  const rawMessages = body?.messages;
  const lang: 'en' | 'ne' = body?.lang === 'ne' ? 'ne' : 'en';

  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return res.status(400).json({ error: 'Please provide at least one message.' });
  }

  const sanitizedMessages = rawMessages
    .slice(-10)
    .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m: any) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content.trim().slice(0, 800),
    }))
    .filter((m: { role: 'user' | 'assistant'; content: string }) => m.content.length > 0);

  if (sanitizedMessages.length === 0) {
    return res.status(400).json({ error: 'Message content cannot be empty.' });
  }

  const latestUserText =
    [...sanitizedMessages].reverse().find((m) => m.role === 'user')?.content || '';
  const { actions, navigateTo } = detectChatNavigation(latestUserText, lang);
  const defaultActions =
    actions.length > 0
      ? actions
      : [
          { label: lang === 'ne' ? 'दाता खोज्नुहोस्' : 'Find Donors', path: '/donors' },
          { label: lang === 'ne' ? 'रगत माग गर्नुहोस्' : 'Request Blood', path: '/donors#request-blood' },
          { label: lang === 'ne' ? 'दाता बन्नुहोस्' : 'Become a Donor', path: '/donor-register' },
          { label: lang === 'ne' ? 'अस्पताल र रेडक्रस' : 'Hospitals & Red Cross', path: '/hospitals' },
        ];

  const groqApiKey = String(process.env.GROQ_API_KEY || '').trim();
  const rawGroqModel = String(process.env.GROQ_MODEL || '').trim();
  const RETIRED_OR_TYPO_GROQ_MODELS = new Set([
    '',
    'llama-3.3-70b-versatile',
    'lama-3.3-70b-versatile',
  ]);
  const groqModel = RETIRED_OR_TYPO_GROQ_MODELS.has(rawGroqModel)
    ? 'openai/gpt-oss-120b'
    : rawGroqModel;

  if (!groqApiKey) {
    const guideReply =
      lang === 'ne'
        ? `लक्ष्मी ब्लड कनेक्ट (LBC) नेपालभरका ७७ वटै जिल्लामा स्वैच्छिक रक्तदाता, १७० प्रमाणित अस्पताल/ब्लड बैंक/रेडक्रस केन्द्र, र आपतकालीन एम्बुलेन्स सम्पर्क जोड्ने पोर्टल हो। आपतकालीन रगत माग गर्न खाता अनिवार्य छैन। सिधै तलको बटन थिचेर पृष्ठ खोल्नुहोस्।\n\nसम्पर्क: +977 980-1676007 (वैकल्पिक: +977 970-9030500) | laxmibloodconnects@gmail.com (मलंगवा, सर्लाही)।\n(नोट: पूर्ण AI उत्तरको लागि Vercel मा GROQ_API_KEY सेट गर्नुहोस्।)`
        : `Laxmi Blood Connect (LBC) connects voluntary blood donors, 170 verified hospitals, blood banks & Nepal Red Cross centers across all 77 districts of Nepal, and emergency ambulances. Emergency blood requests do NOT require an account. Use the buttons below to jump straight to any page.\n\nContact Desk: +977 980-1676007 (Secondary: +977 970-9030500) | laxmibloodconnects@gmail.com (Malangwa, Sarlahi, Nepal).\n(Note: Live Groq AI replies activate once GROQ_API_KEY is added in Vercel Environment Variables.)`;

    return res.status(200).json({
      reply: guideReply,
      actions: defaultActions,
      navigateTo,
      mode: 'guide_fallback',
    });
  }

  const systemPrompt = [
    'You are the helpful, concise assistant for Laxmi Blood Connect (LBC), a free voluntary blood donation and emergency coordination portal in Nepal.',
    'Portal pages you can guide users to:',
    '- Home (/) — live Pending Requests, Fulfilled Requests, Total Requests, and Verified Donors counters, hero slideshow, Explore Portal cards.',
    '- Find Donors & Emergency Blood Request (/donors and /donors#request-blood) — search consented donors by blood group & Nepal province/district/municipality. ANYONE can submit an emergency blood request without creating an account.',
    '- Become a Donor (/donor-register) — register as a voluntary blood donor with optional last donation date.',
    '- Hospitals, Blood Banks & Red Cross (/hospitals) — 170 verified real-world Nepal records (122 government, private & teaching hospitals + 48 NRCS blood banks & chapters) covering all 77 districts across all 7 provinces with phone numbers and Google Maps links.',
    '- Emergency Ambulances (/ambulances) — 24/7 ambulance contact numbers.',
    '- Campaigns (/campaigns) — upcoming and completed blood drives.',
    '- Photo Gallery (/gallery) — community photos.',
    '- Fundraising (/fundraising) — donations & verified patient financial support.',
    '- Health Blogs (/blogs) — blood science & donation awareness.',
    '- Terms & Regulations (/terms) — official rules & downloadable policy PDF.',
    '- Feedback (/feedback) — send suggestions/feedback.',
    '- Language switcher — EN / NE toggle in the top header (translates the whole portal automatically).',
    '- Contact Desk — Primary Phone/WhatsApp: +977 980-1676007, Secondary Phone: +977 970-9030500, Email: laxmibloodconnects@gmail.com, Address: Malangwa, Sarlahi, Nepal, 45800.',
    '- Developer — Developed by Niten Yadav, Web Developer (+977-9801972382, nitenydv382@gmail.com).',
    'Rules: Keep answers short (2-5 sentences), warm, clear, plain text ONLY (do NOT use markdown bold **asterisks** or headings), and strictly accurate to LBC. Never invent phone numbers, fake donor names, or medical diagnoses. Reply in Nepali if lang is "ne" or if the user writes in Nepali; otherwise reply in English.',
  ].join('\n');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);
  try {
    const apiRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqApiKey}`,
      },
      body: JSON.stringify({
        model: groqModel,
        messages: [{ role: 'system', content: systemPrompt }, ...sanitizedMessages],
        temperature: 0.3,
        max_tokens: 800,
      }),
      signal: controller.signal,
    });

    if (!apiRes.ok) {
      const errBody = await apiRes.text().catch(() => '');
      const safeDetail = errBody.replace(/gsk_[A-Za-z0-9_-]+/g, '[redacted]').slice(0, 200);
      console.error('Groq chat upstream error:', apiRes.status, safeDetail);
      return res.status(502).json({
        error: 'Assistant service is temporarily unavailable. Please try again shortly.',
      });
    }

    const data = (await apiRes.json()) as any;
    const rawReply = String(data?.choices?.[0]?.message?.content || '').trim();
    const reply = rawReply
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/\*\*/g, '')
      .trim();
    if (!reply) {
      return res.status(502).json({ error: 'Received an empty response from the assistant.' });
    }

    return res.status(200).json({
      reply,
      actions: defaultActions,
      navigateTo,
      mode: 'groq',
    });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return res.status(504).json({ error: 'Assistant request timed out. Please try again.' });
    }
    console.error('Chat proxy error:', err?.message || err);
    return res.status(502).json({ error: 'Unable to reach assistant service right now.' });
  } finally {
    clearTimeout(timeoutId);
  }
}
