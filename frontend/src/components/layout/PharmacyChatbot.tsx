import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, X, Send, Sparkles, ArrowUpRight, Loader2, MessageSquare } from 'lucide-react';
import { analyticsApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { ChatAction } from '../../types';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { cn } from '../../lib/utils';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actions?: ChatAction[];
}

const QUICK_PROMPTS = [
  'Which batches expire in 15 days?',
  "What's low in stock today?",
  "Show today's sales summary",
  'Find substitute for Augmentin 625',
];

export const PharmacyChatbot: React.FC = () => {
  const { activeBranch } = useAuth();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: "Hi! I'm your Store Co-Pilot. Ask me about expiring batches, low stock, today's sales, or medicine substitutes.",
      actions: [
        { label: 'Open POS Billing', path: '/pos' },
        { label: 'Expiry & Batches', path: '/batches' },
      ],
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await analyticsApi.chat(trimmed, activeBranch?.id);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          actions: res.actions || [],
        },
      ]);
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

  return (
    <div className="fixed bottom-4 right-4 z-50 print:hidden">
      {isOpen ? (
        <div className="w-[calc(100vw-2rem)] sm:w-96 max-h-[78vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden animate-in fade-in">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-emerald-700 to-teal-700 text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-emerald-100" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold leading-tight truncate">Store Co-Pilot</span>
                  <Badge className="bg-white/20 text-white border-white/20 text-[10px] px-1.5 py-0">
                    AI
                  </Badge>
                </div>
                <span className="text-[11px] text-emerald-100/85 block truncate">
                  {activeBranch?.name || 'All Branches'} · Live Store Data
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-white/15 transition cursor-pointer"
              aria-label="Close assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200/80 flex gap-1.5 overflow-x-auto shrink-0">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => sendMessage(q)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50 text-[11px] font-medium text-slate-700 whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3 h-3 text-emerald-600" />
                {q}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50/40 min-h-[240px]"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn('flex flex-col gap-1.5', msg.role === 'user' ? 'items-end' : 'items-start')}
              >
                <div
                  className={cn(
                    'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line shadow-2xs',
                    msg.role === 'user'
                      ? 'bg-emerald-600 text-white rounded-br-sm'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                  )}
                >
                  {msg.text}
                </div>

                {msg.role === 'assistant' && msg.actions && msg.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 max-w-[90%]">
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
                <span>Checking live store data...</span>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about expiry, stock, sales, or salts..."
              className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
            />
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
