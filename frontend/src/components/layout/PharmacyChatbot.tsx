import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bot,
  X,
  Send,
  ArrowUpRight,
  Loader2,
  MessageSquare,
  RotateCcw,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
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
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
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
  'Tell me about Augmentin 625 tablet',
];

const INITIAL_WELCOME: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: "Hi! I'm your Store Co-Pilot. Ask me about medicines & tablets, expiring batches, stock transfers, or today's sales.",
  actions: [
    { label: 'Open POS Billing', path: '/pos' },
    { label: 'Expiry & Batches', path: '/batches' },
  ],
  followUp: 'May I know inventory stock?',
};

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
  const [messages, setMessages] = useState<ChatMessage[]>([
    publicMode
      ? {
          id: 'welcome-public',
          role: 'assistant',
          text: 'Hi! Welcome to Shree Vinayaka Medicals. Ask me about platform features, GST billing, or 1-Click Demo Login.',
          actions: [{ label: 'Launch Demo Login', path: '/login' }],
          followUp: 'How do I try the 1-Click Demo Login?',
        }
      : INITIAL_WELCOME,
  ]);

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
    if (isListening) {
      recognitionRef.current?.stop?.();
      setIsListening(false);
      return;
    }
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    stopSpeaking();
    let finalTranscript = '';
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
      setInput(text);
      const last = event.results[event.results.length - 1];
      if (last?.isFinal) {
        finalTranscript = text;
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => {
      setIsListening(false);
      if (finalTranscript.trim()) {
        sendMessage(finalTranscript.trim());
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const latestAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
  const bottomFollowUps = Array.from(
    new Set([
      ...(latestAssistant?.followUp ? [latestAssistant.followUp] : []),
      ...DEFAULT_FOLLOW_UPS,
    ])
  ).slice(0, 3);

  return (
    <div className="fixed bottom-4 right-4 z-50 print:hidden">
      {isOpen ? (
        <div className="w-[calc(100vw-2rem)] sm:w-[400px] max-h-[82vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden animate-in fade-in">
          {/* Clean Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-emerald-700 via-emerald-700 to-teal-700 text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 shadow-2xs">
                <Bot className="w-4 h-4 text-emerald-50" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold leading-tight truncate">Store Co-Pilot</span>
                  <Badge className="bg-white/20 text-white border-white/25 text-[10px] px-1.5 py-0">
                    AI
                  </Badge>
                </div>
                <span className="text-[11px] text-emerald-100/90 block truncate">
                  {activeBranch?.name || 'All Branches'} · Pharmacy &amp; Store Scope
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
                      ? 'bg-white/25 text-white'
                      : 'text-emerald-100 hover:text-white hover:bg-white/15'
                  )}
                  title={autoSpeak ? 'Mute voice replies' : 'Read replies aloud'}
                  aria-label={autoSpeak ? 'Mute voice replies' : 'Read replies aloud'}
                >
                  {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setMessages([INITIAL_WELCOME]);
                }}
                className="p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-white/15 transition cursor-pointer"
                title="Reset conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setIsOpen(false);
                }}
                className="p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-white/15 transition cursor-pointer"
                aria-label="Close assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 space-y-3.5 bg-slate-50/50 min-h-[240px]"
          >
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
                      ? 'bg-emerald-600 text-white rounded-br-sm'
                      : 'bg-white text-slate-800 border border-slate-200/90 rounded-bl-sm'
                  )}
                >
                  {msg.text}
                </div>

                {msg.role === 'assistant' && ttsSupported && (
                  <button
                    type="button"
                    onClick={() => speakText(msg.text)}
                    className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-emerald-700 px-1 cursor-pointer"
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
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[11px] font-semibold text-emerald-800 transition cursor-pointer"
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
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                <span>Checking live store &amp; medicine data...</span>
              </div>
            )}
          </div>

          {/* All Follow-up & Suggested Questions Below */}
          <div className="px-3 py-2.5 border-t border-slate-200/80 bg-slate-50/90 shrink-0">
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
                      ? 'border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 font-semibold'
                      : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50 text-slate-700'
                  )}
                >
                  <span>{q}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-1.5 shrink-0"
          >
            <input
              type="text"
              maxLength={500}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isListening
                  ? 'Listening… speak your question...'
                  : 'Ask about tablets, expiry, stock, transfers...'
              }
              className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
            />
            {speechSupported && (
              <button
                type="button"
                onClick={handleToggleVoice}
                disabled={sending}
                title={isListening ? 'Stop listening' : 'Speak question'}
                aria-label={isListening ? 'Stop listening' : 'Speak question'}
                className={cn(
                  'h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 transition cursor-pointer',
                  isListening
                    ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                    : 'bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 border-slate-200'
                )}
              >
                {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
            )}
            <Button
              type="submit"
              size="sm"
              disabled={!input.trim() || sending}
              className="h-8 px-3 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </Button>
          </form>
        </div>
      ) : (
        <div className="flex flex-col items-end gap-2.5">
          {/* Floating Teaser Greeting + Quick Input Pill */}
          {showTeaser && (
            <div className="hidden sm:flex items-start gap-2.5 animate-in fade-in">
              {/* Mini Gradient-Ring Avatar */}
              <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-emerald-500 via-teal-500 to-sky-500 p-[2px] shadow-md shrink-0 mt-1">
                <div className="h-full w-full rounded-full bg-white flex items-center justify-center p-1">
                  <img
                    src="/logo.png"
                    alt="Store Co-Pilot"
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
                  className="rounded-2xl bg-white border border-slate-200/80 shadow-lg px-4 py-3 cursor-pointer hover:border-emerald-200 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {publicMode ? 'Support Team' : 'Store Co-Pilot'}
                    </span>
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
                    className="w-full rounded-full bg-white border border-slate-200/80 shadow-md px-4 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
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
            aria-label="Open Store Co-Pilot Chatbot"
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
