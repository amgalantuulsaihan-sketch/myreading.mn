import type { StudentProgress } from '../types';

export interface Medal {
  id: string;
  label: string;
  desc: string;
  icon: string;
  colorClass: string;
  earned: boolean;
}

export interface RankInfo {
  title: string;
  icon: string;
  tier: number;
  minStars: number;
  nextStars: number | null;
  progressPct: number;
  badgeClass: string;
}

export interface GamificationSummary {
  stars: number;
  rank: RankInfo;
  medals: Medal[];
  earnedMedals: Medal[];
  earnedMedalCount: number;
  perfectQuizCount: number;
  flawlessDictationCount: number;
  pronunciationPassCount: number;
  passedExamCount: number;
}

const RANKS: Array<{ title: string; icon: string; minStars: number; badgeClass: string }> = [
  {
    title: 'Шинэ уншигч',
    icon: 'eco',
    minStars: 0,
    badgeClass: 'bg-light-surface-container text-light-on-surface-variant',
  },
  {
    title: 'Идэвхтэй суралцагч',
    icon: 'menu_book',
    minStars: 10,
    badgeClass: 'bg-light-secondary-container/40 text-light-secondary',
  },
  {
    title: 'Уншлагын од',
    icon: 'star',
    minStars: 25,
    badgeClass: 'bg-amber-100 text-amber-800',
  },
  {
    title: 'Англи хэлний элч',
    icon: 'military_tech',
    minStars: 45,
    badgeClass: 'bg-indigo-100 text-indigo-800',
  },
  {
    title: 'Уншлагын мастер',
    icon: 'workspace_premium',
    minStars: 70,
    badgeClass: 'bg-emerald-100 text-emerald-800',
  },
];

export function computeGamification(progress: Partial<StudentProgress> | null | undefined): GamificationSummary {
  const completed = Array.isArray(progress?.completedStories) ? progress!.completedStories : [];
  const quizResults = progress?.quizResults ?? {};
  const dictationRecords = progress?.dictationRecords ?? {};
  const pronunciationResults = progress?.pronunciationResults ?? {};
  const checkpointExams = progress?.checkpointExams ?? {};

  const completedCount = completed.length;

  let perfectQuizCount = 0;
  Object.values(quizResults).forEach((q) => {
    if (q && q.total > 0 && q.score === q.total) {
      perfectQuizCount += 1;
    }
  });

  let flawlessDictationCount = 0;
  Object.values(dictationRecords).forEach((d) => {
    if (d && d.submitted && d.mistakes === 0) {
      flawlessDictationCount += 1;
    }
  });

  let pronunciationPassCount = 0;
  Object.values(pronunciationResults).forEach((p) => {
    if (p && p.completed) {
      pronunciationPassCount += 1;
    }
  });

  let passedExamCount = 0;
  Object.values(checkpointExams).forEach((e) => {
    if (e && e.passed) {
      passedExamCount += 1;
    }
  });

  // Stars calculation:
  // +1 per completed story
  // +1 per perfect quiz
  // +1 per flawless dictation
  // +1 per completed pronunciation read-aloud
  // +2 per passed checkpoint exam
  const stars =
    completedCount +
    perfectQuizCount +
    flawlessDictationCount +
    pronunciationPassCount +
    passedExamCount * 2;

  let tierIdx = 0;
  for (let i = RANKS.length - 1; i >= 0; i -= 1) {
    if (stars >= RANKS[i].minStars) {
      tierIdx = i;
      break;
    }
  }
  const current = RANKS[tierIdx];
  const next = RANKS[tierIdx + 1] ?? null;
  const progressPct = next
    ? Math.min(100, Math.round(((stars - current.minStars) / (next.minStars - current.minStars)) * 100))
    : 100;

  const rank: RankInfo = {
    title: current.title,
    icon: current.icon,
    tier: tierIdx + 1,
    minStars: current.minStars,
    nextStars: next ? next.minStars : null,
    progressPct,
    badgeClass: current.badgeClass,
  };

  const lowA1Done = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every((id) => completed.includes(id));
  const a1Done = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20].every((id) => completed.includes(id));
  const lowA2Done = [21, 22, 23, 24, 25, 26, 27, 28, 29, 30].every((id) => completed.includes(id));

  const medals: Medal[] = [
    {
      id: 'first-step',
      label: 'Анхны алхам',
      desc: 'Эхний 1 эхийг дуусгасан',
      icon: 'flag',
      colorClass: 'bg-blue-100 text-blue-700',
      earned: completedCount >= 1,
    },
    {
      id: 'vocab-explorer',
      label: 'Үг цуглуулагч',
      desc: '5 эхийн дасгал дуусгасан',
      icon: 'style',
      colorClass: 'bg-amber-100 text-amber-700',
      earned: completedCount >= 5,
    },
    {
      id: 'quiz-sharp',
      label: 'Ойлголт сайн',
      desc: '3 асуултыг алдаагүй хариулсан',
      icon: 'psychology',
      colorClass: 'bg-indigo-100 text-indigo-700',
      earned: perfectQuizCount >= 3,
    },
    {
      id: 'sharp-ear',
      label: 'Сонсгол сайн',
      desc: '3 цээж бичгийг алдаагүй бичсэн',
      icon: 'hearing',
      colorClass: 'bg-teal-100 text-teal-700',
      earned: flawlessDictationCount >= 3,
    },
    {
      id: 'clear-voice',
      label: 'Тод уншигч',
      desc: '3 удаа чангаар унших шалгуурыг давсан',
      icon: 'record_voice_over',
      colorClass: 'bg-rose-100 text-rose-700',
      earned: pronunciationPassCount >= 3,
    },
    {
      id: 'low-a1-grad',
      label: 'Low A1 төгсөгч',
      desc: 'Low A1 түвшний 10 эхийг дуусгасан',
      icon: 'military_tech',
      colorClass: 'bg-emerald-100 text-emerald-700',
      earned: lowA1Done,
    },
    {
      id: 'a1-grad',
      label: 'A1 төгсөгч',
      desc: 'A1 түвшний 10 эхийг дуусгасан',
      icon: 'emoji_events',
      colorClass: 'bg-orange-100 text-orange-700',
      earned: a1Done,
    },
    {
      id: 'low-a2-champ',
      label: 'Low A2 аварга',
      desc: 'Бүх 30 эхийг амжилттай дуусгасан',
      icon: 'workspace_premium',
      colorClass: 'bg-yellow-100 text-yellow-800',
      earned: lowA2Done,
    },
  ];

  const earnedMedals = medals.filter((m) => m.earned);

  return {
    stars,
    rank,
    medals,
    earnedMedals,
    earnedMedalCount: earnedMedals.length,
    perfectQuizCount,
    flawlessDictationCount,
    pronunciationPassCount,
    passedExamCount,
  };
}
