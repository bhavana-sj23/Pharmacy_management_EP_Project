export function isSpeechRecognitionSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
  );
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text: string, lang = 'en-IN'): void {
  if (!isSpeechSynthesisSupported() || !text.trim()) return;
  window.speechSynthesis.cancel();
  if (window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
  }
  const clean = text
    .replace(/[*_`#•]/g, ' ')
    .replace(/₹/g, 'rupees ')
    .replace(/\s+/g, ' ')
    .trim();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = lang;
  utterance.rate = 1.02;
  setTimeout(() => {
    window.speechSynthesis.speak(utterance);
  }, 40);
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

export interface VoiceCartCommand {
  isAddCommand: boolean;
  quantity: number;
  query: string;
}

/**
 * Parses spoken POS commands such as:
 *   "add 2 dolo 650" -> { isAddCommand: true, quantity: 2, query: "dolo 650" }
 *   "add pan 40"     -> { isAddCommand: true, quantity: 1, query: "pan 40" }
 *   "dolo 650"       -> { isAddCommand: false, quantity: 1, query: "dolo 650" }
 */
export function parseVoiceCartCommand(transcript: string): VoiceCartCommand {
  const cleaned = transcript.trim().replace(/\s+/g, ' ');
  const addMatch = cleaned.match(
    /^(?:add|give|bill)\s+(?:(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+)?(?:strips?|packs?|bottles?|tablets?|tabs?|units?\s+)?(?:of\s+)?(.+)$/i
  );
  if (addMatch) {
    const qtyRaw = addMatch[1]?.toLowerCase();
    const qty = qtyRaw ? NUMBER_WORDS[qtyRaw] || Math.max(1, parseInt(qtyRaw, 10) || 1) : 1;
    const query = addMatch[2].trim();
    return { isAddCommand: Boolean(query), quantity: qty, query };
  }
  return { isAddCommand: false, quantity: 1, query: cleaned };
}
