import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { TOTAL_STORIES } from '../data/levels';
import { STORIES } from '../data/stories';
import { computeGamification } from '../utils/gamification';
import {
  computeDictationDiff,
  evaluatePronunciationWords,
  speakSentence,
  speakSingleWord,
  stopSpeech,
} from '../utils/readingHelpers';

const SPEEDS = [1.0, 0.8, 1.2];
const TOTAL_AUDIO_SECONDS = 24;

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((event: {
        resultIndex: number;
        results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }>;
      }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function ReadingPracticePage() {
  const {
    selectedStoryId,
    setSelectedStoryId,
    activeStudent,
    activeProgress,
    updateActiveProgress,
    navigate,
  } = useApp();

  const currentIndex = useMemo(() => {
    const idx = STORIES.findIndex((s) => s.id === selectedStoryId);
    return idx >= 0 ? idx : 0;
  }, [selectedStoryId]);

  const story = STORIES[currentIndex];
  const gamification = computeGamification(activeProgress);

  // Flashcards state
  const [flippedIndices, setFlippedIndices] = useState<Set<number>>(new Set());
  const [viewedIndices, setViewedIndices] = useState<Set<number>>(new Set());
  const [playingWordIdx, setPlayingWordIdx] = useState<number | null>(null);

  // Audio player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [audioStatusText, setAudioStatusText] = useState('Эхийн аудио сонсоход бэлэн');
  const audioTimerRef = useRef<number | null>(null);

  // Dictation audio state
  const [isDictationPlaying, setIsDictationPlaying] = useState(false);
  const [dictationAudioStatus, setDictationAudioStatus] = useState(
    'Товчийг дарж цээж бичгийн өгүүлбэрээ сонсоно уу'
  );
  const dictationTimerRef = useRef<number | null>(null);

  // Pronunciation state
  const [isRecordingPron, setIsRecordingPron] = useState(false);
  const [pronUnsupported, setPronUnsupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Quiz & Dictation inputs
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizFeedback, setQuizFeedback] = useState<{ score: number; total: number } | null>(null);
  const [dictationDraft, setDictationDraft] = useState('');
  const [rewardToast, setRewardToast] = useState<string | null>(null);

  const savedQuiz = activeProgress.quizResults?.[String(story.id)];
  const savedDictation = activeProgress.dictationRecords?.[String(story.id)];
  const savedPron = activeProgress.pronunciationResults?.[String(story.id)];
  const isStoryCompleted = activeProgress.completedStories.includes(story.id);

  const stopPassageAudio = (resetTime: boolean) => {
    if (audioTimerRef.current !== null) {
      window.clearInterval(audioTimerRef.current);
      audioTimerRef.current = null;
    }
    stopSpeech();
    setIsPlaying(false);
    if (resetTime) {
      setElapsed(0);
      setAudioStatusText('Эхийн аудио сонсоход бэлэн');
    } else {
      setAudioStatusText('Түр зогсоосон');
    }
  };

  const stopDictationAudio = () => {
    if (dictationTimerRef.current !== null) {
      window.clearTimeout(dictationTimerRef.current);
      dictationTimerRef.current = null;
    }
    stopSpeech();
    setIsDictationPlaying(false);
    setDictationAudioStatus(
      savedDictation?.submitted
        ? 'Цээж бичиг илгээгдсэн тул аудио түгжигдсэн'
        : 'Товчийг дарж цээж бичгийн өгүүлбэрээ сонсоно уу'
    );
  };

  const stopPronRecording = () => {
    setIsRecordingPron(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
  };

  useEffect(() => {
    setFlippedIndices(new Set());
    setViewedIndices(new Set());
    setPlayingWordIdx(null);
    setQuizAnswers({});
    setQuizFeedback(savedQuiz ? { score: savedQuiz.score, total: savedQuiz.total } : null);
    setDictationDraft(savedDictation?.submitted ? savedDictation.studentText : '');
    setPronUnsupported(false);
    setRewardToast(null);

    if (activeProgress.lastStoryId !== story.id) {
      updateActiveProgress((prev) => ({
        ...prev,
        lastStoryId: story.id,
      }));
    }

    return () => {
      stopPassageAudio(true);
      stopDictationAudio();
      stopPronRecording();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story.id]);

  function flashReward(message: string) {
    setRewardToast(message);
    window.setTimeout(() => {
      setRewardToast((cur) => (cur === message ? null : cur));
    }, 3500);
  }

  function handleToggleFlip(idx: number) {
    setFlippedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
    setViewedIndices((prev) => {
      if (prev.has(idx)) return prev;
      const next = new Set(prev);
      next.add(idx);
      return next;
    });
  }

  function handleSpeakVocab(idx: number, word: string) {
    stopPassageAudio(false);
    stopDictationAudio();
    setPlayingWordIdx(idx);
    speakSingleWord(word);
    window.setTimeout(() => {
      setPlayingWordIdx((cur) => (cur === idx ? null : cur));
    }, 1000);
  }

  function handleTogglePassageAudio() {
    if (isPlaying) {
      stopPassageAudio(false);
      return;
    }
    stopDictationAudio();
    stopPronRecording();

    const rate = SPEEDS[speedIndex];
    setIsPlaying(true);
    setAudioStatusText(`Тоглуулж байна (${rate.toFixed(1)}x)`);
    if (elapsed >= TOTAL_AUDIO_SECONDS) {
      setElapsed(0);
    }

    speakSentence(story.passage, rate, () => {
      setIsPlaying(false);
      if (audioTimerRef.current !== null) {
        window.clearInterval(audioTimerRef.current);
        audioTimerRef.current = null;
      }
      setElapsed(TOTAL_AUDIO_SECONDS);
      setAudioStatusText('Аудио дууслаа');
    });

    if (audioTimerRef.current !== null) {
      window.clearInterval(audioTimerRef.current);
    }
    audioTimerRef.current = window.setInterval(() => {
      setElapsed((prev) => {
        const next = Math.min(TOTAL_AUDIO_SECONDS, prev + rate);
        if (next >= TOTAL_AUDIO_SECONDS && audioTimerRef.current !== null) {
          window.clearInterval(audioTimerRef.current);
          audioTimerRef.current = null;
        }
        return next;
      });
    }, 1000);
  }

  function handleCycleSpeed() {
    const nextIdx = (speedIndex + 1) % SPEEDS.length;
    setSpeedIndex(nextIdx);
    if (isPlaying) {
      stopPassageAudio(false);
      setAudioStatusText(`Хурд солигдлоо: ${SPEEDS[nextIdx].toFixed(1)}x`);
    }
  }

  function handlePlayDictationAudio() {
    if (savedDictation?.submitted) return;
    if (isDictationPlaying) {
      stopDictationAudio();
      return;
    }
    stopPassageAudio(false);
    stopPronRecording();
    setIsDictationPlaying(true);
    setDictationAudioStatus('Цээж бичгийн өгүүлбэрийг удаанаар уншиж байна...');

    speakSentence(story.dictation, 0.78, () => {
      setIsDictationPlaying(false);
      setDictationAudioStatus('Дахин сонсох бол товчийг дарна уу');
    });

    if (dictationTimerRef.current !== null) {
      window.clearTimeout(dictationTimerRef.current);
    }
    dictationTimerRef.current = window.setTimeout(() => {
      setIsDictationPlaying(false);
      setDictationAudioStatus('Дахин сонсох бол товчийг дарна уу');
    }, 8000);
  }

  function handleTogglePronunciation() {
    if (isRecordingPron) {
      stopPronRecording();
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setPronUnsupported(true);
      return;
    }
    stopPassageAudio(false);
    stopDictationAudio();

    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.continuous = true;
      rec.interimResults = true;

      let finalTranscript = '';

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalTranscript += ` ${chunk}`;
          } else {
            interim += ` ${chunk}`;
          }
        }
        const combined = `${finalTranscript} ${interim}`.trim();
        if (!combined) return;
        const evalRes = evaluatePronunciationWords(story.passage, combined);
        updateActiveProgress((prev) => {
          const existing = prev.pronunciationResults?.[String(story.id)];
          const attempts = existing ? existing.attempts : 1;
          const nextCompleted = Boolean(existing?.completed) || evalRes.completed;
          if (!existing?.completed && evalRes.completed) {
            flashReward('Тод уншлаа! +1 нэмэлт од авлаа.');
          }
          return {
            ...prev,
            pronunciationResults: {
              ...prev.pronunciationResults,
              [String(story.id)]: {
                completed: nextCompleted,
                correctCount: Math.max(existing?.correctCount || 0, evalRes.correctCount),
                total: evalRes.total,
                accuracy: Math.max(existing?.accuracy || 0, evalRes.accuracy),
                attempts,
                wordStatuses: evalRes.wordStatuses,
              },
            },
          };
        });
      };

      rec.onerror = () => {
        setIsRecordingPron(false);
      };

      rec.onend = () => {
        setIsRecordingPron(false);
      };

      updateActiveProgress((prev) => {
        const existing = prev.pronunciationResults?.[String(story.id)];
        return {
          ...prev,
          pronunciationResults: {
            ...prev.pronunciationResults,
            [String(story.id)]: {
              completed: existing?.completed || false,
              correctCount: existing?.correctCount || 0,
              total: story.passage.trim().split(/\s+/).filter(Boolean).length,
              accuracy: existing?.accuracy || 0,
              attempts: (existing?.attempts || 0) + 1,
              wordStatuses: existing?.wordStatuses || [],
            },
          },
        };
      });

      recognitionRef.current = rec;
      setIsRecordingPron(true);
      rec.start();
    } catch {
      setPronUnsupported(true);
      setIsRecordingPron(false);
    }
  }

  function handleCheckQuiz(e: FormEvent) {
    e.preventDefault();
    let score = 0;
    story.questions.forEach((q, idx) => {
      if (quizAnswers[idx] === q.answer) score += 1;
    });
    const total = story.questions.length;
    setQuizFeedback({ score, total });

    const prevPerfect = savedQuiz && savedQuiz.score === savedQuiz.total;
    updateActiveProgress((prev) => ({
      ...prev,
      quizResults: {
        ...prev.quizResults,
        [String(story.id)]: { score, total },
      },
    }));

    if (score === total && !prevPerfect) {
      flashReward('Гайхалтай! Бүх асуултад зөв хариулж +1 од авлаа.');
    }
  }

  function handleSubmitDictation(e: FormEvent) {
    e.preventDefault();
    if (savedDictation?.submitted) return;
    const trimmed = dictationDraft.trim();
    if (!trimmed) return;

    const diff = computeDictationDiff(story.dictation, trimmed);
    stopDictationAudio();

    updateActiveProgress((prev) => {
      const completedSet = new Set(prev.completedStories || []);
      const wasCompleted = completedSet.has(story.id);
      completedSet.add(story.id);
      const nextCompleted = Array.from(completedSet).sort((a, b) => a - b);

      const bonusMsg =
        diff.mistakes === 0
          ? wasCompleted
            ? 'Алдаагүй бичлээ! +1 нэмэлт од.'
            : 'Баяр хүргэе! Эх дуусгаж, алдаагүй бичиж +2 од авлаа!'
          : wasCompleted
          ? 'Цээж бичиг амжилттай хадгалагдлаа.'
          : 'Сайн байна! Эх амжилттай дуусч +1 од авлаа.';
      flashReward(bonusMsg);

      return {
        ...prev,
        completedStories: nextCompleted,
        dictationRecords: {
          ...prev.dictationRecords,
          [String(story.id)]: {
            submitted: true,
            studentText: trimmed,
            mistakes: diff.mistakes,
            accuracy: diff.accuracy,
            diffItems: diff.diffItems,
          },
        },
      };
    });
  }

  const passageWords = useMemo(
    () => story.passage.trim().split(/\s+/).filter(Boolean),
    [story.passage]
  );

  const progressPct = Math.min(100, Math.round((elapsed / TOTAL_AUDIO_SECONDS) * 100));
  const checkpointAfterStory = story.id % 5 === 0 ? Math.floor(story.id / 5) : null;
  const vocabTotal = story.vocab.length;
  const vocabViewed = viewedIndices.size;

  const formatTime = (sec: number) => {
    const whole = Math.max(0, Math.floor(sec));
    const m = Math.floor(whole / 60);
    const s = whole % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <main className="flex-1 w-full max-w-4xl mx-auto px-lg py-xl md:py-page-y flex flex-col gap-xl">
      {/* Top Toast Reward */}
      {rewardToast && (
        <div
          role="status"
          className="fixed bottom-lg right-lg z-50 px-lg py-sm rounded-md bg-amber-500 text-white shadow-lg flex items-center gap-sm"
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            star
          </span>
          <span className="font-label text-label-md">{rewardToast}</span>
        </div>
      )}

      {/* Story Navigation & Status Header */}
      <section className="flex flex-col gap-md">
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <div className="flex flex-wrap items-center gap-sm">
            <button
              type="button"
              onClick={() => navigate('levels')}
              className="inline-flex items-center gap-xs px-sm py-xs rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                arrow_back
              </span>
              <span>Бүх эхүүд</span>
            </button>
            <span className="font-label text-label-sm text-light-primary bg-light-surface-container-low border border-light-outline-variant/60 px-md py-xs rounded-full">
              {story.level} · {story.id}/{TOTAL_STORIES}
            </span>
            {isStoryCompleted && (
              <span className="inline-flex items-center gap-xs font-label text-label-sm text-success bg-emerald-50 border border-emerald-200 px-md py-xs rounded-full">
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  check_circle
                </span>
                Дууссан
              </span>
            )}
          </div>

          <div className="flex items-center gap-sm">
            <span className="inline-flex items-center gap-xs px-sm py-xs rounded bg-amber-50 border border-amber-200 text-amber-800 font-label text-label-sm">
              <span className="material-symbols-outlined text-body-md text-amber-500" aria-hidden="true">
                star
              </span>
              {gamification.stars} од · {gamification.rank.title}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-md">
          <div className="flex flex-col gap-xs">
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">
              {story.title}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {activeStudent ? `Сурагч: ${activeStudent.name} · ` : ''}
              Нийт {story.wordCount} үгтэй · 4 алхмаар хийнэ үү
            </p>
          </div>

          <div className="flex items-center gap-xs">
            <button
              type="button"
              disabled={story.id <= 1}
              onClick={() => setSelectedStoryId(story.id - 1)}
              className="inline-flex items-center gap-xs px-sm py-xs rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface font-label text-label-sm disabled:opacity-40 cursor-pointer"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                chevron_left
              </span>
              Өмнөх
            </button>
            <button
              type="button"
              disabled={story.id >= TOTAL_STORIES}
              onClick={() => setSelectedStoryId(story.id + 1)}
              className="inline-flex items-center gap-xs px-sm py-xs rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface font-label text-label-sm disabled:opacity-40 cursor-pointer"
            >
              Дараах
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                chevron_right
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Алхам 1: Шинэ үгс (Флаш карт) */}
      <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl border border-light-outline-variant/50 shadow-sm flex flex-col gap-md">
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <div className="flex items-center gap-sm">
            <span className="w-7 h-7 rounded-full bg-brand-blue text-light-on-primary font-label text-label-sm flex items-center justify-center shrink-0">
              1
            </span>
            <div className="flex flex-col">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Шинэ үгс (Флаш карт)
              </h2>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Эхээ уншихын өмнө карт дээр дарж орчуулгыг нь хараад, чанга яригч дээр дарж сонсоорой.
              </span>
            </div>
          </div>
          <span className="font-label text-label-sm text-light-primary bg-light-surface-container-low border border-light-outline-variant/50 px-sm py-xs rounded-full">
            {vocabViewed} / {vocabTotal} үг харсан
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-md">
          {story.vocab.map((item, idx) => {
            const isFlipped = flippedIndices.has(idx);
            const isSpeaking = playingWordIdx === idx;
            return (
              <div
                key={`${story.id}-${item.word}`}
                className="flip-card h-40 cursor-pointer select-none"
                role="button"
                tabIndex={0}
                aria-label={`${item.word} флаш карт`}
                aria-pressed={isFlipped}
                onClick={() => handleToggleFlip(idx)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleToggleFlip(idx);
                  }
                }}
              >
                <div className={`flip-card-inner ${isFlipped ? 'is-flipped' : ''}`}>
                  {/* Front face: English word + Audio */}
                  <div className="flip-card-front rounded-md border border-light-outline-variant/60 bg-light-surface-container-low p-md flex flex-col justify-between hover:border-light-primary transition-colors">
                    <div className="flex items-center justify-between gap-xs">
                      <span className="font-label text-label-sm text-light-primary bg-light-surface-container-lowest px-xs py-0.5 rounded">
                        {item.level}
                      </span>
                      <button
                        type="button"
                        aria-label={`${item.word} үгийг сонсох`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSpeakVocab(idx, item.word);
                        }}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                          isSpeaking
                            ? 'bg-brand-blue text-light-on-primary'
                            : 'bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container'
                        }`}
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          volume_up
                        </span>
                      </button>
                    </div>
                    <div className="text-center">
                      <span className="font-display text-headline-md text-light-on-surface">
                        {item.word}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-light-on-surface-variant text-center">
                      Дарж орчуулга харах
                    </span>
                  </div>

                  {/* Back face: Mongolian translation + example */}
                  <div className="flip-card-back rounded-md border border-light-primary bg-brand-blue text-light-on-primary p-md flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-xs">
                      <span className="font-label text-label-sm text-light-on-primary/80">
                        {item.word}
                      </span>
                      <button
                        type="button"
                        aria-label={`${item.word} үгийг дахин сонсох`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSpeakVocab(idx, item.word);
                        }}
                        className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          volume_up
                        </span>
                      </button>
                    </div>
                    <div className="text-center flex flex-col gap-xs">
                      <span className="font-title text-title-lg font-bold text-white">
                        {item.mn}
                      </span>
                      {item.example && (
                        <span className="font-body text-body-sm text-white/85 line-clamp-2">
                          {item.example}
                        </span>
                      )}
                    </div>
                    <span className="font-body text-body-sm text-white/75 text-center">
                      Буцааж эргүүлэх
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Алхам 2: Эхийг сонсох ба унших */}
      <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl border border-light-outline-variant/50 shadow-sm flex flex-col gap-lg">
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <div className="flex items-center gap-sm">
            <span className="w-7 h-7 rounded-full bg-brand-blue text-light-on-primary font-label text-label-sm flex items-center justify-center shrink-0">
              2
            </span>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Эхийг сонсох ба унших
            </h2>
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Аливаа үг дээр дарж дуудлагыг нь сонсоорой
          </span>
        </div>

        {/* Audio Player Bar */}
        <div className="p-md rounded-md bg-light-surface-container-low border border-light-outline-variant/60 flex flex-col gap-sm">
          <div className="flex flex-wrap items-center gap-sm">
            <button
              type="button"
              onClick={handleTogglePassageAudio}
              className="inline-flex items-center gap-xs px-md py-sm rounded bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary font-label text-label-md cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
              <span>{isPlaying ? 'Түр зогсоох' : 'Эхийг сонсох'}</span>
            </button>

            <button
              type="button"
              onClick={handleCycleSpeed}
              className="px-sm py-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-label-sm cursor-pointer hover:bg-light-surface-container"
              title="Унших хурд солих"
            >
              Хурд: {SPEEDS[speedIndex].toFixed(1)}x
            </button>

            <span className="font-body text-body-sm text-light-on-surface-variant ml-auto">
              {audioStatusText}
            </span>
          </div>

          <div className="flex items-center gap-sm">
            <div className="flex-1 h-2 rounded-full bg-light-surface-container-highest overflow-hidden">
              <div
                className="h-full bg-brand-blue transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono text-body-sm text-light-on-surface-variant tabular-nums">
              {formatTime(elapsed)} / {formatTime(TOTAL_AUDIO_SECONDS)}
            </span>
          </div>
        </div>

        {/* Clickable Reading Passage */}
        <article className="p-lg rounded-md bg-light-surface border border-light-outline-variant/40">
          <p className="font-display text-headline-md leading-relaxed text-light-on-surface flex flex-wrap gap-x-2 gap-y-1.5">
            {passageWords.map((word, idx) => {
              const pronOk = savedPron?.wordStatuses?.[idx];
              return (
                <button
                  key={`${story.id}-w-${idx}`}
                  type="button"
                  onClick={() => speakSingleWord(word)}
                  title="Дарж дуудлагыг сонсох"
                  className={`rounded px-1 -mx-1 hover:bg-light-surface-container transition-colors cursor-pointer ${
                    pronOk === true
                      ? 'bg-emerald-100 text-emerald-900'
                      : pronOk === false && savedPron && savedPron.attempts > 0
                      ? 'underline decoration-amber-400 decoration-dotted'
                      : ''
                  }`}
                >
                  {word}
                </button>
              );
            })}
          </p>
        </article>

        {/* Pronunciation Read-Aloud Check */}
        <div className="p-md rounded-md border border-light-outline-variant/50 bg-light-surface-container-lowest flex flex-wrap items-center justify-between gap-sm">
          <div className="flex flex-col gap-0.5">
            <span className="font-title text-title-md text-light-on-surface">
              Чангаар унших дасгал (Сонголтоор)
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {savedPron?.completed
                ? `Амжилттай! ${savedPron.accuracy}% оновчтой уншсан (+1 од)`
                : savedPron && savedPron.attempts > 0
                ? `Сүүлийн оролдлого: ${savedPron.correctCount}/${savedPron.total} үг зөв (${savedPron.accuracy}%)`
                : 'Микрофоноор эхээ чангаар уншиж дуудлагаа шалгаарай.'}
            </span>
            {pronUnsupported && (
              <span className="font-body text-body-sm text-light-error">
                Энэ хөтөч дуу таних үйлдлийг дэмжихгүй байна (Chrome ашиглахыг зөвлөж байна).
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleTogglePronunciation}
            className={`inline-flex items-center gap-xs px-md py-sm rounded font-label text-label-md cursor-pointer transition-colors ${
              isRecordingPron
                ? 'bg-light-error text-light-on-error'
                : 'border border-light-primary text-light-primary hover:bg-light-surface-container-low'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {isRecordingPron ? 'stop_circle' : 'mic'}
            </span>
            <span>{isRecordingPron ? 'Зогсоох' : 'Уншиж шалгуулах'}</span>
          </button>
        </div>
      </section>

      {/* Алхам 3: Ойлгосноо шалгах */}
      <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl border border-light-outline-variant/50 shadow-sm flex flex-col gap-md">
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <div className="flex items-center gap-sm">
            <span className="w-7 h-7 rounded-full bg-brand-blue text-light-on-primary font-label text-label-sm flex items-center justify-center shrink-0">
              3
            </span>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Ойлгосноо шалгах
            </h2>
          </div>
          {savedQuiz && (
            <span className="font-label text-label-sm text-success bg-emerald-50 border border-emerald-200 px-sm py-xs rounded-full">
              Хадгалагдсан дүн: {savedQuiz.score} / {savedQuiz.total}
            </span>
          )}
        </div>

        <form onSubmit={handleCheckQuiz} className="flex flex-col gap-md">
          {story.questions.map((q, qIdx) => {
            const picked = quizAnswers[qIdx];
            const isChecked = quizFeedback !== null;
            return (
              <fieldset
                key={`${story.id}-q-${qIdx}`}
                className="p-md rounded-md border border-light-outline-variant/50 bg-light-surface flex flex-col gap-sm"
              >
                <legend className="font-title text-title-md text-light-on-surface px-xs">
                  {q.prompt}
                </legend>
                <div className="flex flex-col gap-xs">
                  {q.options.map((opt, oIdx) => {
                    const selected = picked === oIdx;
                    let cls =
                      'flex items-center gap-sm px-md py-sm rounded border border-light-outline-variant/60 bg-light-surface-container-lowest cursor-pointer transition-colors';
                    if (isChecked && oIdx === q.answer) {
                      cls =
                        'flex items-center gap-sm px-md py-sm rounded border border-success bg-emerald-50 text-emerald-900 cursor-pointer';
                    } else if (isChecked && selected && oIdx !== q.answer) {
                      cls =
                        'flex items-center gap-sm px-md py-sm rounded border border-light-error bg-light-error-container text-light-on-error-container cursor-pointer';
                    } else if (selected) {
                      cls =
                        'flex items-center gap-sm px-md py-sm rounded border border-light-primary bg-light-surface-container-low text-light-primary cursor-pointer';
                    }

                    return (
                      <label key={`${story.id}-q-${qIdx}-o-${oIdx}`} className={cls}>
                        <input
                          type="radio"
                          name={`q-${story.id}-${qIdx}`}
                          checked={selected}
                          onChange={() =>
                            setQuizAnswers((prev) => ({
                              ...prev,
                              [qIdx]: oIdx,
                            }))
                          }
                          className="accent-brand-blue"
                        />
                        <span className="font-body text-body-md">{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-sm">
            <button
              type="submit"
              className="inline-flex items-center gap-xs bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary rounded px-lg py-sm font-label text-label-md cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                task_alt
              </span>
              <span>Хариултыг шалгах</span>
            </button>

            {quizFeedback && (
              <span
                className={`font-title text-title-md ${
                  quizFeedback.score === quizFeedback.total ? 'text-success' : 'text-light-primary'
                }`}
              >
                {quizFeedback.score === quizFeedback.total
                  ? `Бүгд зөв! ${quizFeedback.score}/${quizFeedback.total} оноо`
                  : `Зөв хариулсан: ${quizFeedback.score}/${quizFeedback.total} оноо`}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Алхам 4: Цээж бичиг (Эцсийн даалгавар) */}
      <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl border border-light-outline-variant/50 shadow-sm flex flex-col gap-md">
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <div className="flex items-center gap-sm">
            <span className="w-7 h-7 rounded-full bg-brand-blue text-light-on-primary font-label text-label-sm flex items-center justify-center shrink-0">
              4
            </span>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Цээж бичиг (Эцсийн даалгавар)
            </h2>
          </div>
          <span
            className={`font-label text-label-sm px-sm py-xs rounded-full border ${
              savedDictation?.submitted
                ? 'bg-emerald-50 text-success border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {savedDictation?.submitted ? 'Илгээгдсэн · Түгжигдсэн' : '1 удаагийн оролдлого'}
          </span>
        </div>

        <p className="font-body text-body-md text-light-on-surface-variant">
          Өгүүлбэрийг анхааралтай сонсоод доорх нүдэнд алдаагүй бичиж илгээнэ үү. Цээж бичиг
          илгээгдмэгц энэ эх <strong className="text-light-on-surface">дууссан</strong> гэж
          бүртгэгдэнэ.
        </p>

        <div className="p-md rounded-md bg-light-surface-container-low border border-light-outline-variant/60 flex flex-wrap items-center gap-sm">
          <button
            type="button"
            disabled={Boolean(savedDictation?.submitted)}
            onClick={handlePlayDictationAudio}
            className="inline-flex items-center gap-xs px-md py-sm rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {isDictationPlaying ? 'stop' : 'headphones'}
            </span>
            <span>
              {isDictationPlaying ? 'Зогсоох' : 'Цээж бичгийн өгүүлбэр сонсох'}
            </span>
          </button>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {dictationAudioStatus}
          </span>
        </div>

        <form onSubmit={handleSubmitDictation} className="flex flex-col gap-md">
          <textarea
            rows={3}
            required
            disabled={Boolean(savedDictation?.submitted)}
            value={dictationDraft}
            onChange={(e) => setDictationDraft(e.target.value)}
            placeholder="Сонссон англи өгүүлбэрээ энд бичнэ үү..."
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-lg px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 disabled:bg-light-surface-container-low disabled:opacity-80"
          />

          {!savedDictation?.submitted && (
            <button
              type="submit"
              className="self-start inline-flex items-center gap-xs bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary rounded px-lg py-sm font-label text-label-lg cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                send
              </span>
              <span>Цээж бичиг илгээх</span>
            </button>
          )}
        </form>

        {/* Word-by-word Diff Review */}
        {savedDictation?.submitted && (
          <div className="p-md rounded-md border border-light-outline-variant/60 bg-light-surface flex flex-col gap-sm">
            <div className="flex flex-wrap items-center justify-between gap-sm">
              <span className="font-title text-title-md text-light-on-surface">
                Үг бүрийн тулгалт (Багшийн хяналт)
              </span>
              <span
                className={`font-label text-label-sm ${
                  savedDictation.mistakes === 0 ? 'text-success' : 'text-light-error'
                }`}
              >
                {savedDictation.mistakes === 0
                  ? 'Алдаагүй! 100% зөв'
                  : `${savedDictation.mistakes} алдаа · ${savedDictation.accuracy}% оновчтой`}
              </span>
            </div>

            <div className="flex flex-wrap gap-xs">
              {savedDictation.diffItems.map((item, idx) => (
                <span
                  key={`${story.id}-diff-${idx}`}
                  className={
                    item.ok
                      ? 'px-sm py-xs rounded bg-emerald-100 text-emerald-900 font-mono text-body-sm'
                      : 'px-sm py-xs rounded bg-light-error-container text-light-on-error-container font-mono text-body-sm'
                  }
                >
                  {item.text}
                </span>
              ))}
            </div>

            <p className="font-body text-body-sm text-light-on-surface-variant">
              Зөв өгүүлбэр: <strong className="text-light-on-surface">{story.dictation}</strong>
            </p>
          </div>
        )}
      </section>

      {/* Bottom Next Action Bar */}
      <section className="flex flex-wrap items-center justify-between gap-md pt-sm border-t border-light-outline-variant/40">
        <button
          type="button"
          onClick={() => navigate('class-progress')}
          className="inline-flex items-center gap-xs px-md py-sm rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface font-label text-label-md cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md text-amber-500" aria-hidden="true">
            emoji_events
          </span>
          <span>Ангийн явц ба медаль харах</span>
        </button>

        <div className="flex flex-wrap items-center gap-sm">
          {checkpointAfterStory && (
            <button
              type="button"
              onClick={() => navigate('checkpoint-exam', { examId: checkpointAfterStory })}
              className="inline-flex items-center gap-xs px-md py-sm rounded bg-amber-500 hover:bg-amber-600 text-white font-label text-label-md cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                quiz
              </span>
              <span>Шалгалт №{checkpointAfterStory} өгөх</span>
            </button>
          )}
          {story.id < TOTAL_STORIES && (
            <button
              type="button"
              onClick={() => setSelectedStoryId(story.id + 1)}
              className="inline-flex items-center gap-xs px-lg py-sm rounded bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary font-label text-label-md cursor-pointer"
            >
              <span>Дараагийн эх ({story.id + 1})</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
