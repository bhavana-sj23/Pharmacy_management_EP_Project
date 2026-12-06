import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Send,
  ArrowUpRight,
  ArrowRight,
  Loader2,
  MessageSquare,
  RotateCcw,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sparkles,
  Zap,
  Package,
  CalendarClock,
  BarChart3,
  Layers,
  ShoppingCart,
  Cross,
} from 'lucide-react';
import { analyticsApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from '../../lib/voice';
import type { ChatAction } from '../../types';
import { cn } from '../../lib/utils';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actions?: ChatAction[];
  followUp?: string;
}

const DEFAULT_FOLLOW_UPS = [
  'Which batches expire in 15 days?',
  "What's low in stock today?",
  'What are our stock transfers?',
];

const QUICK_QUERIES = [
  { text: 'May I know inventory stock?', icon: Package, color: 'text-blue-600' },
  { text: 'Which batches expire in 15 days?', icon: CalendarClock, color: 'text-sky-600' },
  { text: "What's low in stock today?", icon: BarChart3, color: 'text-teal-600' },
  { text: "Show today's sales summary.", icon: Layers, color: 'text-indigo-600' },
];

const PUBLIC_QUICK_QUERIES = [
  { text: 'How do I try the 1-Click Demo Login?', icon: Sparkles, color: 'text-blue-600' },
  { text: 'What features are included?', icon: Layers, color: 'text-sky-600' },
  { text: 'How does Voice & GST billing work?', icon: ShoppingCart, color: 'text-teal-600' },
  { text: 'How does the AI Photo Scanner work?', icon: CalendarClock, color: 'text-indigo-600' },
];

interface PharmacyChatbotProps {
  publicMode?: boolean;
}

function getPublicReply(message: string): { reply: string; actions: ChatAction[]; followUp: string } {
  const q = message.toLowerCase();
  if (q.includes('demo') || q.includes('login') || q.includes('role') || q.includes('password')) {
    return {
      reply:
        'You can test all 4 roles (Store Owner, Branch Manager, Pharmacist, and Billing Cashier) with 1-click Demo Login on the Sign In page.',
      actions: [{ label: 'Open 1-Click Demo Login', path: '/login' }],
      followUp: 'What features are included?',
    };
  }
  if (q.includes('gst') || q.includes('bill') || q.includes('pos') || q.includes('voice')) {
    return {
      reply:
        'Counter POS supports barcode & voice billing ("Add 2 Dolo 650"), earliest-expiry batch selection, MRP guard, GST tax invoices, and QR digital bills.',
      actions: [{ label: 'Try POS in Demo', path: '/login' }],
      followUp: 'How does the AI Photo Scanner work?',
    };
  }
  if (q.includes('scan') || q.includes('photo') || q.includes('rx') || q.includes('prescription')) {
    return {
      reply:
        'Snap or upload a photo of any doctor prescription or supplier invoice to auto-fill medicines, dosages, batch numbers, and quantities.',
      actions: [{ label: 'Sign In to Try Scanner', path: '/login' }],
      followUp: 'Can I test with 1-Click Demo Login?',
    };
  }
  return {
    reply:
      'Shree Vinayaka Medicals is a complete pharmacy platform with GST billing, expiry & batch alerts, multi-branch transfers, AI photo scanning, and voice billing.',
    actions: [{ label: 'Launch 1-Click Demo', path: '/login' }],
    followUp: 'How do I try the 1-Click Demo Login?',
  };
}

export const PharmacyChatbot: React.FC<PharmacyChatbotProps> = ({ publicMode = false }) => {
  const { activeBranch } = useAuth();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [showTeaser, setShowTeaser] = useState(true);
  const [hasOpened, setHasOpened] = useState(false);
  const [teaserInput, setTeaserInput] = useState('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const speechSupported = isSpeechRecognitionSupported();
  const ttsSupported = isSpeechSynthesisSupported();

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort?.();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen, sending]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const recentHistory = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      if (publicMode) {
        const pub = getPublicReply(trimmed);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: pub.reply,
            actions: pub.actions,
            followUp: pub.followUp,
          },
        ]);
        if (autoSpeak) speakText(pub.reply);
        return;
      }

      const res = await analyticsApi.chat(trimmed, activeBranch?.id, recentHistory);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          actions: res.actions || [],
          followUp: res.follow_up,
        },
      ]);
      if (autoSpeak) {
        speakText(res.reply);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: 'Could not reach the store assistant right now. Please try again in a moment.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleToggleVoice = () => {
    setVoiceError(null);
    if (isListening) {
      recognitionRef.current?.stop?.();
      setIsListening(false);
      return;
    }
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('Voice input requires Chrome or Edge over HTTPS / localhost.');
      return;
    }

    try {
      stopSpeaking();
      let finalTranscript = '';
      let latestTranscript = '';
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        const text = Array.from(event.results)
          .map((r: any) => r[0]?.transcript || '')
          .join(' ')
          .trim();
        if (text) {
          latestTranscript = text;
          setInput(text);
        }
        const last = event.results[event.results.length - 1];
        if (last?.isFinal) {
          finalTranscript = text;
        }
      };
      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event?.error === 'not-allowed' || event?.error === 'service-not-allowed') {
          setVoiceError('Microphone blocked — allow mic permission in browser site settings.');
        } else if (event?.error === 'network') {
          setVoiceError('Speech service unreachable — check internet or use Chrome/Edge.');
        } else if (event?.error === 'no-speech') {
          setVoiceError('No speech detected — tap mic and speak clearly.');
        } else if (event?.error !== 'aborted') {
          setVoiceError(`Voice error (${event?.error || 'unknown'}) — please try again.`);
        }
      };
      recognition.onend = () => {
        setIsListening(false);
        const toSend = (finalTranscript || latestTranscript).trim();
        if (toSend) {
          sendMessage(toSend);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError('Unable to start microphone.');
    }
  };

  const latestAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
  const bottomFollowUps = Array.from(
    new Set([
      ...(latestAssistant?.followUp ? [latestAssistant.followUp] : []),
      ...DEFAULT_FOLLOW_UPS,
    ])
  ).slice(0, 3);

  const quickQueries = publicMode ? PUBLIC_QUICK_QUERIES : QUICK_QUERIES;

  return (
    <div className="fixed bottom-4 right-4 z-50 print:hidden">
      {isOpen ? (
        <div className="w-[calc(100vw-2rem)] sm:w-[460px] max-h-[85vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden animate-in fade-in">
          {/* Clean Light MedAssistant Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-white border-b border-slate-200/80 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-teal-500 to-sky-500 flex items-center justify-center text-white shadow-xs shrink-0">
                <Cross className="w-5 h-5 fill-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-slate-900 leading-tight truncate">
                    MedAssistant
                  </span>
                  <span className="inline-flex items-center rounded-md bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white leading-none">
                    AI
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 block truncate">
                  {publicMode
                    ? 'Pharmacy Platform Guide'
                    : `${activeBranch?.name || 'Pharmacy Operations Assistant'}`}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {ttsSupported && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !autoSpeak;
                    setAutoSpeak(next);
                    if (!next) stopSpeaking();
                  }}
                  className={cn(
                    'p-1.5 rounded-lg transition cursor-pointer',
                    autoSpeak
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                  )}
                  title={autoSpeak ? 'Mute voice replies' : 'Read replies aloud'}
                  aria-label={autoSpeak ? 'Mute voice replies' : 'Read replies aloud'}
                >
                  {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setMessages([]);
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                title="Reset conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setIsOpen(false);
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                aria-label="Close assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body: Welcome Home View OR Conversation Feed */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/40 min-h-[260px]"
          >
            {messages.length === 0 ? (
              <>
                {/* Hero Welcome Card */}
                <div className="relative rounded-2xl border border-sky-100 bg-gradient-to-r from-sky-50 via-blue-50/70 to-sky-100/80 p-4 overflow-hidden">
                  <div className="relative z-10 border-l-[3px] border-blue-500 pl-3 max-w-[85%]">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900">
                      Hi! I&apos;m <span className="text-blue-600">MedAssistant AI</span> 👋
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      Your intelligent pharmacy assistant for billing, inventory, batch management,
                      and sales insights.
                    </p>
                  </div>
                  {/* Subtle decorative capsule illustration */}
                  <div className="pointer-events-none absolute -right-3 -bottom-3 h-20 w-24 opacity-25 flex items-center justify-center">
                    <div className="h-12 w-20 rounded-full bg-gradient-to-r from-blue-500 to-sky-300 rotate-[-28deg] shadow-md" />
                  </div>
                </div>

                {/* 2 Feature Action Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      navigate(publicMode ? '/login' : '/pos');
                      setIsOpen(false);
                    }}
                    className="text-left rounded-2xl border border-sky-100 bg-sky-50/70 hover:bg-sky-100/70 p-3.5 transition cursor-pointer group"
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      <div className="h-9 w-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                        <ShoppingCart className="w-4 h-4" />
                      </div>
                      <span className="h-7 w-7 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-slate-500 group-hover:text-blue-600 transition">
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900">
                      {publicMode ? '1-Click Demo Login' : 'Open POS Billing'}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                      Create bills, apply discounts, and process sales.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      navigate(publicMode ? '/login' : '/batches');
                      setIsOpen(false);
                    }}
                    className="text-left rounded-2xl border border-emerald-100 bg-emerald-50/70 hover:bg-emerald-100/70 p-3.5 transition cursor-pointer group"
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                        <CalendarClock className="w-4 h-4" />
                      </div>
                      <span className="h-7 w-7 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-slate-500 group-hover:text-emerald-600 transition">
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900">Expiry &amp; Batches</div>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                      Check expiring medicines, track batches, and manage stock.
                    </p>
                  </button>
                </div>

                {/* Quick Queries Grid */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Zap className="w-3.5 h-3.5 text-blue-600 fill-blue-600" />
                    <span>Quick Queries</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {quickQueries.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.text}
                          type="button"
                          disabled={sending}
                          onClick={() => sendMessage(item.text)}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200/90 bg-white hover:border-blue-300 hover:bg-sky-50/40 text-left text-[11px] font-medium text-slate-700 shadow-2xs transition cursor-pointer"
                        >
                          <Icon className={cn('w-3.5 h-3.5 shrink-0', item.color)} />
                          <span className="truncate">{item.text}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <>
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      'flex flex-col gap-1.5',
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    )}
                  >
                    <div
                      className={cn(
                        'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line shadow-2xs',
                        msg.role === 'user'
                          ? 'bg-blue-600 text-white rounded-br-sm'
                          : 'bg-white text-slate-800 border border-slate-200/90 rounded-bl-sm'
                      )}
                    >
                      {msg.text}
                    </div>

                    {msg.role === 'assistant' && ttsSupported && (
                      <button
                        type="button"
                        onClick={() => speakText(msg.text)}
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-blue-600 px-1 cursor-pointer"
                        title="Read aloud"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>Listen</span>
                      </button>
                    )}

                    {msg.role === 'assistant' && msg.actions && msg.actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 max-w-[92%]">
                        {msg.actions.map((act) => (
                          <button
                            key={`${msg.id}-${act.path}-${act.label}`}
                            type="button"
                            onClick={() => {
                              navigate(act.path);
                              setIsOpen(false);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-blue-200 bg-sky-50 hover:bg-sky-100 text-[11px] font-semibold text-blue-800 transition cursor-pointer"
                          >
                            <span>{act.label}</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {sending && (
                  <div className="flex items-center gap-2 text-xs text-slate-500 px-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                    <span>Checking live store &amp; medicine data...</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Follow-up Questions Below (shown during active conversation) */}
          {messages.length > 0 && (
            <div className="px-3 py-2 border-t border-slate-200/80 bg-slate-50/90 shrink-0">
              <div className="flex flex-wrap gap-1.5">
                {bottomFollowUps.map((q, i) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => sendMessage(q)}
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-medium transition cursor-pointer disabled:opacity-50 text-left',
                      i === 0 && latestAssistant?.followUp === q
                        ? 'border-blue-200 bg-sky-50 hover:bg-sky-100 text-blue-800 font-semibold'
                        : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-sky-50 text-slate-700'
                    )}
                  >
                    <span>{q}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Voice error notice */}
          {voiceError && (
            <div className="px-3.5 py-1.5 bg-rose-50 border-t border-rose-200 text-[11px] text-rose-700 font-medium">
              {voiceError}
            </div>
          )}

          {/* Bottom Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-slate-200/80 bg-white flex items-center gap-2 shrink-0"
          >
            <div className="relative flex-1 min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                maxLength={500}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  isListening
                    ? 'Listening… speak your question...'
                    : 'Ask about medicines, stock, batches, or sales...'
                }
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
            {speechSupported && (
              <button
                type="button"
                onClick={handleToggleVoice}
                disabled={sending}
                title={isListening ? 'Stop listening' : 'Speak question'}
                aria-label={isListening ? 'Stop listening' : 'Speak question'}
                className={cn(
                  'h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 transition cursor-pointer',
                  isListening
                    ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                    : 'bg-white hover:bg-slate-50 text-slate-600 hover:text-blue-600 border-slate-200'
                )}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="h-9 w-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shrink-0 transition disabled:opacity-50 cursor-pointer shadow-xs"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <div className="flex flex-col items-end gap-2.5">
          {/* Floating Teaser Greeting + Quick Input Pill */}
          {showTeaser && (
            <div className="hidden sm:flex items-start gap-2.5 animate-in fade-in">
              <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-emerald-500 via-teal-500 to-sky-500 p-[2px] shadow-md shrink-0 mt-1">
                <div className="h-full w-full rounded-full bg-white flex items-center justify-center p-1">
                  <img
                    src="/logo.png"
                    alt="MedAssistant AI"
                    className="h-full w-full object-contain rounded-full"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2 w-64">
                <div
                  onClick={() => {
                    setIsOpen(true);
                    setHasOpened(true);
                  }}
                  className="rounded-2xl bg-white border border-slate-200/80 shadow-lg px-4 py-3 cursor-pointer hover:border-blue-200 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">MedAssistant AI</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowTeaser(false);
                      }}
                      className="text-slate-400 hover:text-slate-600 p-0.5 leading-none cursor-pointer"
                      aria-label="Dismiss greeting"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">How can I help you ?</p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const q = teaserInput.trim();
                    setIsOpen(true);
                    setHasOpened(true);
                    if (q) {
                      setTeaserInput('');
                      sendMessage(q);
                    }
                  }}
                >
                  <input
                    type="text"
                    maxLength={500}
                    value={teaserInput}
                    onChange={(e) => setTeaserInput(e.target.value)}
                    placeholder="Type a message here..."
                    className="w-full rounded-full bg-white border border-slate-200/80 shadow-md px-4 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </form>
              </div>
            </div>
          )}

          {/* Circular Gradient-Ring Launcher Button with Unread Badge */}
          <button
            type="button"
            onClick={() => {
              setIsOpen(true);
              setHasOpened(true);
            }}
            className="relative h-12 w-12 rounded-full bg-gradient-to-tr from-emerald-500 via-teal-500 to-sky-500 p-[2px] shadow-lg transition-transform hover:scale-105 cursor-pointer"
            aria-label="Open MedAssistant AI Chatbot"
          >
            <div className="h-full w-full rounded-full bg-white flex items-center justify-center text-slate-700">
              <MessageSquare className="w-5 h-5" />
            </div>
            {!hasOpened && (
              <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shadow-sm ring-2 ring-white">
                1
              </span>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
