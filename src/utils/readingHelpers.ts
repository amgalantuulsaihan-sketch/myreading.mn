import type { DictationDiffItem } from '../types';

export function randomCode(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

export function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/^[^\w]+|[^\w]+$/g, '');
}

export function computeDictationDiff(
  expectedSentence: string,
  studentText: string
): { mistakes: number; accuracy: number; diffItems: DictationDiffItem[] } {
  const expectedWords = expectedSentence.trim().split(/\s+/).filter(Boolean);
  const studentWords = studentText.trim().split(/\s+/).filter(Boolean);
  let mistakes = 0;
  const diffItems: DictationDiffItem[] = [];

  expectedWords.forEach((expectedWord, idx) => {
    const typedWord = studentWords[idx] || '';
    const isCorrect = normalizeWord(typedWord) === normalizeWord(expectedWord);
    if (isCorrect) {
      diffItems.push({
        ok: true,
        correct: true,
        expected: expectedWord,
        actual: typedWord,
        text: expectedWord,
      });
    } else {
      mistakes++;
      diffItems.push({
        ok: false,
        correct: false,
        expected: expectedWord,
        actual: typedWord,
        text: typedWord ? `${typedWord} → ${expectedWord}` : `[орхисон: ${expectedWord}]`,
      });
    }
  });

  if (studentWords.length > expectedWords.length) {
    mistakes += studentWords.length - expectedWords.length;
  }

  const accuracy =
    expectedWords.length > 0
      ? Math.max(0, Math.round(((expectedWords.length - mistakes) / expectedWords.length) * 100))
      : 0;

  return { mistakes, accuracy, diffItems };
}

export function evaluatePronunciationWords(
  passage: string,
  spokenText: string
): {
  correctCount: number;
  total: number;
  accuracy: number;
  completed: boolean;
  wordStatuses: boolean[];
} {
  const expectedWords = passage.trim().split(/\s+/).filter(Boolean);
  const spokenSet = new Set(
    spokenText
      .toLowerCase()
      .replace(/[^\w\s']/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
  );

  let correctCount = 0;
  const wordStatuses = expectedWords.map((w) => {
    const clean = w.toLowerCase().replace(/^[^\w']+|[^\w']+$/g, '');
    const ok = spokenSet.has(clean);
    if (ok) correctCount++;
    return ok;
  });

  const total = expectedWords.length;
  const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const completed = total > 0 && correctCount === total;

  return { correctCount, total, accuracy, completed, wordStatuses };
}

export function speakSingleWord(word: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const clean = word.replace(/^[^\w']+|[^\w']+$/g, '');
    const utterance = new SpeechSynthesisUtterance(clean || word);
    utterance.lang = 'en-US';
    utterance.rate = 0.8;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speech synthesis errors
  }
}

export function speakSentence(text: string, rate = 1.0, onEnd?: () => void): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speech synthesis errors
  }
}

export function stopSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
