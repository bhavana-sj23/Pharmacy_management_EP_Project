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

export const PharmacyChatbot: React.FC = () => {
  const { activeBranch } = useAuth();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_WELCOME]);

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
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="group flex items-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-3 shadow-lg shadow-emerald-900/20 transition-all hover:scale-[1.03] cursor-pointer"
          aria-label="Open Store Co-Pilot Chatbot"
        >
          <MessageSquare className="w-4 h-4" />
          <span className="text-xs font-semibold hidden sm:inline">Store Co-Pilot</span>
        </button>
      )}
    </div>
  );
};
