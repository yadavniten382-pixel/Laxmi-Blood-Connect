import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Send, X } from 'lucide-react';
import { useLanguage } from '@/src/context/LanguageContext';
import { lbcApi } from '@/src/services/api';

const CHATBOT_LOGO_URL = '/assets/aistudio/file_000000008b9c91f4b85f1fea99216c39_3f584a08.png';

interface ChatAction {
  label: string;
  path: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: ChatAction[];
}

const ALLOWED_INTERNAL_PATHS = new Set([
  '/',
  '/donors',
  '/donors#request-blood',
  '/donor-register',
  '/hospitals',
  '/ambulances',
  '/campaigns',
  '/gallery',
  '/fundraising',
  '/blogs',
  '/terms',
  '/feedback',
  '/login',
  '/register',
  '/dashboard',
]);

function isSafeInternalPath(path: string): boolean {
  return ALLOWED_INTERNAL_PATHS.has(path);
}

const QUICK_QUESTIONS_EN = [
  'How do I request blood in an emergency?',
  'Take me to Become a Donor',
  'Where can I find hospitals and Red Cross?',
  'Show me ambulance contacts',
];

const QUICK_QUESTIONS_NE = [
  'आपतकालीन अवस्थामा रगत कसरी माग गर्ने?',
  'दाता बन्नुहोस् पृष्ठ खोल्नुहोस्',
  'अस्पताल र रेडक्रस कहाँ भेटिन्छ?',
  'एम्बुलेन्स सम्पर्क देखाउनुहोस्',
];

export function LbcChatbot() {
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      content:
        lang === 'ne'
          ? 'नमस्ते! म लक्ष्मी ब्लड कनेक्ट्स (LBC Nepal) सहायक हुँ। पोर्टलको जानकारी सोध्नुहोस् वा सिधै सम्बन्धित पृष्ठमा जानुहोस्।'
          : 'Hello! I am the Laxmi Blood Connects (LBC Nepal) assistant. Ask anything about the portal or ask me to open any page directly.',
      actions: [
        { label: lang === 'ne' ? 'दाता खोज्नुहोस्' : 'Find Donors', path: '/donors' },
        { label: lang === 'ne' ? 'रगत माग गर्नुहोस्' : 'Request Blood', path: '/donors#request-blood' },
        { label: lang === 'ne' ? 'दाता बन्नुहोस्' : 'Become a Donor', path: '/donor-register' },
      ],
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  const handleNavigate = (path: string) => {
    if (!isSafeInternalPath(path)) return;
    if (path.includes('#')) {
      const [base, hash] = path.split('#');
      navigate(base || '/');
      window.setTimeout(() => {
        const el = document.getElementById(hash);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 220);
    } else {
      navigate(path);
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };

    const nextHistory = [...messages, userMsg].slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setSending(true);

    try {
      const res = await lbcApi.chatWithAssistant(nextHistory, lang);
      const safeActions = (res.actions || []).filter((a) => isSafeInternalPath(a.path));
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          actions: safeActions,
        },
      ]);
      if (res.navigateTo && isSafeInternalPath(res.navigateTo)) {
        handleNavigate(res.navigateTo);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            lang === 'ne'
              ? 'माफ गर्नुहोस्, अहिले उत्तर दिन सकिएन। कृपया तलको लिंकबाट सिधै पृष्ठ खोल्नुहोस् वा +977 980-1676007 (वैकल्पिक: +977 970-9030500) मा सम्पर्क गर्नुहोस्।'
              : 'Sorry, I could not respond right now. Please use a quick link below or call our primary desk at +977 980-1676007 (Secondary: +977 970-9030500).',
          actions: [
            { label: 'Find Donors', path: '/donors' },
            { label: 'Hospitals & Red Cross', path: '/hospitals' },
            { label: 'Ambulances', path: '/ambulances' },
          ],
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const quickQuestions = lang === 'ne' ? QUICK_QUESTIONS_NE : QUICK_QUESTIONS_EN;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {open && (
        <div
          role="dialog"
          aria-label="Laxmi Blood Connect Portal Assistant"
          className="mb-3 w-[calc(100vw-2.5rem)] max-w-[380px] h-[520px] max-h-[calc(100vh-7rem)] rounded-2xl border border-gray-200 bg-white shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 bg-[#D62828] px-4 py-3.5 text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-10 w-10 rounded-full bg-white p-0.5 flex items-center justify-center shrink-0 shadow-sm overflow-hidden">
                <img
                  src={CHATBOT_LOGO_URL}
                  alt="LBC Nepal Assistant"
                  className="h-full w-full object-contain scale-105"
                />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold leading-tight truncate">
                  {lang === 'ne' ? 'LBC Nepal सहायक' : 'LBC Nepal Assistant'}
                </p>
                <p className="text-[11px] text-red-100 truncate">
                  {lang === 'ne' ? 'पोर्टल जानकारी र सिधै नेभिगेसन' : 'Portal guide & instant navigation'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat assistant"
              className="rounded-lg p-1.5 hover:bg-white/15 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8F9FA]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[#D62828] text-white rounded-br-sm'
                      : 'bg-white text-[#1F242D] border border-gray-200 rounded-bl-sm shadow-2xs'
                  }`}
                >
                  {msg.content}
                </div>
                {msg.role === 'assistant' && msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[92%]">
                    {msg.actions.map((action) => (
                      <button
                        key={`${msg.id}-${action.path}`}
                        type="button"
                        onClick={() => handleNavigate(action.path)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D62828]/30 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-[#A4161A] hover:bg-[#D62828] hover:text-white transition-colors cursor-pointer"
                      >
                        {action.label}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-500">
                  {lang === 'ne' ? 'जवाफ तयार हुँदैछ...' : 'Thinking...'}
                </div>
              </div>
            )}

            {messages.length <= 1 && !sending && (
              <div className="pt-2 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  {lang === 'ne' ? 'छिटो प्रश्नहरू' : 'Quick Questions'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {quickQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-left text-xs text-gray-700 hover:border-[#D62828]/40 hover:text-[#D62828] transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="border-t border-gray-200 bg-white p-3 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={600}
              placeholder={lang === 'ne' ? 'केही सोध्नुहोस्...' : 'Ask about LBC Nepal or go to a page...'}
              className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-[#D62828] focus:outline-none focus:ring-2 focus:ring-[#D62828]/15"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="h-10 w-10 rounded-xl bg-[#D62828] text-white flex items-center justify-center hover:bg-[#A4161A] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Close chat assistant' : 'Open chat assistant'}
        className={
          open
            ? 'h-14 w-14 rounded-full bg-[#D62828] text-white shadow-lg hover:bg-[#A4161A] hover:scale-105 transition-all flex items-center justify-center cursor-pointer'
            : 'animate-chatbot-pulse h-16 w-16 rounded-full bg-white p-1 border-[2.5px] border-[#B91C1C] transition-all flex items-center justify-center cursor-pointer overflow-hidden'
        }
      >
        {open ? (
          <X className="h-6 w-6" />
        ) : (
          <img
            src={CHATBOT_LOGO_URL}
            alt="Chat with LBC Nepal Assistant"
            className="h-full w-full object-contain scale-105"
          />
        )}
      </button>
    </div>
  );
}
