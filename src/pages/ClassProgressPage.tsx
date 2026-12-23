import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { getStoryLevel, TOTAL_STORIES } from '../data/levels';
import { computeGamification } from '../utils/gamification';
import {
  collectStudentRecords,
  getEffectiveClasses,
  type StudentRecordSummary,
} from '../utils/storage';

export function ClassProgressPage() {
  const {
    teacherSchool,
    activeStudent,
    activeProgress,
    cloudProgress,
    allSchools,
    navigate,
  } = useApp();

  const availableClasses = useMemo(() => {
    const map = new Map<string, { classCode: string; className: string }>();
    getEffectiveClasses(teacherSchool).forEach((c) => {
      map.set(c.classCode.toUpperCase(), {
        classCode: c.classCode.toUpperCase(),
        className: c.className,
      });
    });
    allSchools.forEach((sc) => {
      sc.classes.forEach((c) => {
        const code = c.classCode.toUpperCase();
        if (!map.has(code)) {
          map.set(code, { classCode: code, className: c.className });
        }
      });
    });
    if (activeStudent?.classCode) {
      const code = activeStudent.classCode.toUpperCase();
      if (!map.has(code)) {
        map.set(code, {
          classCode: code,
          className: activeStudent.className || `${code} анги`,
        });
      }
    }
    return Array.from(map.values());
  }, [teacherSchool, allSchools, activeStudent]);

  const [selectedClassCode, setSelectedClassCode] = useState<string>(() => {
    return (
      activeStudent?.classCode?.toUpperCase() ||
      teacherSchool?.classCode?.toUpperCase() ||
      availableClasses[0]?.classCode ||
      ''
    );
  });

  useEffect(() => {
    if (!selectedClassCode && availableClasses.length > 0) {
      setSelectedClassCode(availableClasses[0].classCode);
    }
  }, [selectedClassCode, availableClasses]);

  const [detailStudent, setDetailStudent] = useState<StudentRecordSummary | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailStudent(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const selectedClass = availableClasses.find((c) => c.classCode === selectedClassCode);
  const classmates = useMemo(() => {
    const raw = collectStudentRecords(selectedClassCode, cloudProgress);
    return raw
      .map((st) => ({
        ...st,
        gamification: computeGamification({
          completedStories: st.completedStories,
          quizResults: st.quizResults,
          dictationRecords: st.submitted
            ? {
                [String(st.lastStoryId)]: {
                  submitted: true,
                  studentText: st.studentText,
                  mistakes: st.mistakes ?? 0,
                  accuracy: st.accuracy ?? 0,
                  diffItems: st.diffItems,
                },
              }
            : {},
          pronunciationResults: st.pronunciationResults,
          checkpointExams: st.checkpointExams,
        }),
      }))
      .sort((a, b) => b.gamification.stars - a.gamification.stars || b.completed - a.completed);
  }, [selectedClassCode, cloudProgress]);

  const myGamification = useMemo(() => computeGamification(activeProgress), [activeProgress]);

  // My own progress summary
  const myCompletedCount = activeProgress.completedStories.length;
  const myQuizSummary = useMemo(() => {
    const vals = Object.values(activeProgress.quizResults || {});
    if (vals.length === 0) return '—';
    const avg = Math.round(
      vals.reduce((sum, q) => sum + (q.total > 0 ? (q.score / q.total) * 100 : 0), 0) / vals.length
    );
    return `${avg}%`;
  }, [activeProgress.quizResults]);

  const myDictationSummary = useMemo(() => {
    const submitted = Object.values(activeProgress.dictationRecords || {}).filter((d) => d.submitted);
    if (submitted.length === 0) return '—';
    const latest = submitted[submitted.length - 1];
    return `${latest.mistakes} алдаа (${latest.accuracy}%)`;
  }, [activeProgress.dictationRecords]);

  const myPronCount = useMemo(() => {
    return Object.values(activeProgress.pronunciationResults || {}).filter((p) => p.completed)
      .length;
  }, [activeProgress.pronunciationResults]);

  return (
    <main className="flex-1 w-full max-w-5xl mx-auto px-lg py-xl md:py-page-y flex flex-col gap-xl">
      {/* Page Header */}
      <section className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <div className="flex flex-wrap items-center gap-sm">
            <span className="font-label text-label-sm text-light-primary">
              {selectedClass
                ? `${selectedClass.className} · Код: ${selectedClass.classCode}`
                : 'Анги сонгогдоогүй'}
            </span>
            <select
              aria-label="Анги сонгох"
              value={selectedClassCode}
              onChange={(e) => setSelectedClassCode(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm px-sm py-xs focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
            >
              {availableClasses.length === 0 ? (
                <option value="">Анги алга</option>
              ) : (
                availableClasses.map((cls) => (
                  <option key={cls.classCode} value={cls.classCode}>
                    {cls.className} ({cls.classCode})
                  </option>
                ))
              )}
            </select>
          </div>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            Ангийн сурагчдын явц
          </h1>
        </div>

        <button
          type="button"
          onClick={() =>
            navigate('reading-practice', { storyId: activeProgress.lastStoryId || 1 })
          }
          className="inline-flex items-center gap-sm bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary rounded px-lg py-md transition-colors duration-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            play_arrow
          </span>
          <span className="font-label text-label-lg">Унших дасгал үргэлжлүүлэх</span>
        </button>
      </section>

      {/* Current Student Progress & Gamification Showcase */}
      <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl shadow-sm border border-light-primary/30 flex flex-col gap-lg">
        <div className="flex flex-wrap items-center justify-between gap-lg">
          <div className="flex flex-col gap-xs">
            <div className="flex flex-wrap items-center gap-sm">
              <span className="font-label text-label-sm text-light-primary">Миний явц ба цол</span>
              <span className={`inline-flex items-center gap-xs px-sm py-0.5 rounded-full font-label text-label-sm ${myGamification.rank.badgeClass}`}>
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  {myGamification.rank.icon}
                </span>
                {myGamification.rank.title}
              </span>
            </div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {activeStudent ? activeStudent.name : 'Сурагч нэвтрээгүй'}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {activeStudent
                ? `${activeStudent.classCode} анги · Сүүлд ажилласан: Эх ${activeProgress.lastStoryId || 1}`
                : 'Нүүр хуудаснаас ангийн кодоороо нэвтэрсний дараа таны од, медаль, цол энд харагдана.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-lg">
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant">Цуглуулсан од</span>
              <span className="font-mono text-headline-md text-amber-600 tabular-nums inline-flex items-center gap-xs">
                <span className="material-symbols-outlined text-title-lg text-amber-500" aria-hidden="true">
                  star
                </span>
                {myGamification.stars}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant">Уншсан эх</span>
              <span className="font-mono text-headline-md text-light-on-surface tabular-nums">
                {myCompletedCount} / {TOTAL_STORIES}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant">Ойлголт</span>
              <span className="font-mono text-headline-md text-light-primary tabular-nums">
                {myQuizSummary}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant">Цээж бичиг</span>
              <span className="font-mono text-headline-md text-light-on-surface tabular-nums">
                {myDictationSummary}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant">Чангаар уншлага</span>
              <span className="font-mono text-headline-md text-success tabular-nums">
                {myPronCount} эх
              </span>
            </div>
          </div>
        </div>

        {/* Next rank progress bar */}
        {myGamification.rank.nextStars !== null && (
          <div className="flex flex-col gap-xs pt-sm border-t border-light-outline-variant/40">
            <div className="flex items-center justify-between font-label text-label-sm text-light-on-surface-variant">
              <span>Дараагийн цол хүртэл</span>
              <span className="font-mono tabular-nums">
                {myGamification.stars} / {myGamification.rank.nextStars} од
              </span>
            </div>
            <div className="w-full h-2 bg-light-surface-variant rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 rounded-full transition-all duration-300"
                style={{ width: `${myGamification.rank.progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Medals Showcase */}
        <div className="flex flex-col gap-sm pt-sm border-t border-light-outline-variant/40">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Миний медалиуд ({myGamification.earnedMedalCount} / {myGamification.medals.length})
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-sm">
            {myGamification.medals.map((medal) => (
              <div
                key={medal.id}
                className={`p-sm rounded-md border flex items-center gap-sm ${
                  medal.earned
                    ? 'bg-light-surface-container-low border-light-outline-variant/60'
                    : 'bg-light-surface border-light-outline-variant/30 opacity-55 grayscale'
                }`}
                title={medal.desc}
              >
                <span
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${medal.colorClass}`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {medal.icon}
                  </span>
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-sm text-light-on-surface truncate">
                    {medal.label}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant truncate">
                    {medal.desc}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Classmates Progress List */}
      <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl shadow-sm border border-light-outline-variant/40 flex flex-col gap-lg">
        <header className="flex flex-wrap items-center justify-between gap-md">
          <div className="flex flex-col gap-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Ангийн бусад сурагчдын ахиц
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Ангийн бүх сурагчид бие биенийхээ уншсан эх болон онооны явцыг харж урам авна.
            </p>
          </div>
          <span className="font-label text-label-sm text-light-on-surface-variant bg-light-surface-container-low px-md py-xs rounded-full border border-light-outline-variant/60">
            Нийт {classmates.length} сурагч
          </span>
        </header>

        {classmates.length === 0 ? (
          <div className="p-lg rounded bg-light-surface-container-low/60 border border-light-outline-variant/40 text-center flex flex-col gap-xs">
            <span className="font-title text-title-md text-light-on-surface">
              Энэ ангид хараахан сурагч элсээгүй байна
            </span>
            <span className="font-body text-body-md text-light-on-surface-variant">
              Ангид элсэх хэсгээр сурагчийн нэр болон ангийн кодоор элссэний дараа энд харагдана.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
            {classmates.map((st, idx) => {
              const pct = Math.min(100, Math.round((st.completed / TOTAL_STORIES) * 100));
              const isMe =
                activeStudent && st.name.toLowerCase() === activeStudent.name.toLowerCase();
              const examCount = Object.keys(st.checkpointExams).length;

              return (
                <button
                  key={st.name}
                  type="button"
                  onClick={() => setDetailStudent(st)}
                  className={
                    'text-left p-md rounded border transition-colors duration-state-change flex flex-col gap-sm cursor-pointer ' +
                    (isMe
                      ? 'bg-light-surface-container-low border-light-primary/60 hover:bg-light-surface-container'
                      : 'bg-light-surface-container-lowest border-light-outline-variant/60 hover:bg-light-surface-container-low/60')
                  }
                >
                  <div className="flex items-center justify-between gap-sm w-full">
                    <div className="flex items-center gap-xs min-w-0">
                      <span className="w-6 h-6 rounded-full bg-light-surface-container text-light-primary font-mono text-label-sm flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-title text-title-md text-light-on-surface truncate">
                        {st.name}
                        {isMe ? ' (Та)' : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-sm shrink-0">
                      <span className="inline-flex items-center gap-0.5 font-mono text-label-sm text-amber-700 bg-amber-50 border border-amber-200 px-xs py-0.5 rounded-full">
                        <span className="material-symbols-outlined text-body-sm text-amber-500" aria-hidden="true">
                          star
                        </span>
                        {st.gamification.stars}
                      </span>
                      <span className="font-mono text-mono-md text-light-primary tabular-nums">
                        {st.completed}/{TOTAL_STORIES}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-xs">
                    <span className={`inline-flex items-center gap-0.5 px-xs py-0.5 rounded-full font-label text-label-sm ${st.gamification.rank.badgeClass}`}>
                      <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                        {st.gamification.rank.icon}
                      </span>
                      {st.gamification.rank.title}
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      · {st.gamification.earnedMedalCount} медаль
                    </span>
                  </div>

                  <div className="w-full h-1.5 bg-light-surface-variant rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand-blue rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-sm font-label text-label-sm text-light-on-surface-variant">
                    <span>
                      Тест: {st.quizAvgPct !== null ? `${st.quizAvgPct}%` : '—'} · Шалгалт:{' '}
                      {examCount}
                    </span>
                    <span>
                      {st.submitted
                        ? `Цээж бичиг: ${st.mistakes} алдаа`
                        : 'Цээж бичиг: Илгээгээгүй'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Student Reading & Exam History Modal */}
      {detailStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-modal-name"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailStudent(null);
          }}
          className="fixed inset-0 z-50 bg-light-on-surface/40 flex items-center justify-center p-lg"
        >
          <div className="bg-light-surface-container-lowest rounded-md border border-light-outline-variant shadow-lg w-full max-w-2xl max-h-[88vh] overflow-y-auto p-card-pad md:p-xl flex flex-col gap-lg">
            <header className="flex items-start justify-between gap-md border-b border-light-outline-variant/50 pb-md">
              <div className="flex flex-col gap-xs">
                <span className="font-label text-label-sm text-light-primary">
                  Уншсан эх ба шалгалтын түүх · {detailStudent.classCode}
                </span>
                <h2 id="student-modal-name" className="font-headline text-headline-md text-light-on-surface">
                  {detailStudent.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Цонх хаах"
                onClick={() => setDetailStudent(null)}
                className="p-xs rounded text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  close
                </span>
              </button>
            </header>

            <div className="grid grid-cols-3 gap-md">
              <div className="p-md rounded bg-light-surface-container-low border border-light-outline-variant/40 flex flex-col gap-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Уншсан эх
                </span>
                <span className="font-mono text-headline-md text-light-on-surface tabular-nums">
                  {detailStudent.completed} / {TOTAL_STORIES}
                </span>
              </div>
              <div className="p-md rounded bg-light-surface-container-low border border-light-outline-variant/40 flex flex-col gap-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Тестийн дундаж
                </span>
                <span className="font-mono text-headline-md text-light-primary tabular-nums">
                  {detailStudent.quizAvgPct !== null ? `${detailStudent.quizAvgPct}%` : '—'}
                </span>
              </div>
              <div className="p-md rounded bg-light-surface-container-low border border-light-outline-variant/40 flex flex-col gap-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Чангаар уншлага
                </span>
                <span className="font-title text-title-md text-success">
                  {detailStudent.pronCompletedCount} дууссан
                </span>
              </div>
            </div>

            <section className="flex flex-col gap-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                5 эх тутмын нэгдсэн шалгалтын түүх (№1–№6)
              </span>
              {Object.keys(detailStudent.checkpointExams).length === 0 ? (
                <div className="p-sm rounded bg-light-surface-container-low/60 border border-light-outline-variant/40">
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Хараахан 5 эхийн нэгдсэн шалгалт өгөөгүй байна.
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                  {Object.keys(detailStudent.checkpointExams)
                    .sort((a, b) => Number(a) - Number(b))
                    .map((k) => {
                      const ex = detailStudent.checkpointExams[k];
                      return (
                        <div
                          key={k}
                          className="p-sm rounded bg-light-surface-container-low border border-light-outline-variant/50 flex items-center justify-between gap-sm"
                        >
                          <span className="font-title text-title-md text-light-on-surface">
                            Шалгалт №{k}
                          </span>
                          <span
                            className={`font-mono text-mono-md tabular-nums ${
                              ex.passed ? 'text-success' : 'text-light-error'
                            }`}
                          >
                            {ex.score} / {ex.total} ({ex.passed ? 'Тэнцсэн' : 'Давтах'})
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>

            <section className="flex flex-col gap-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Уншсан эх бүрийн түүх
              </span>
              {detailStudent.completedStories.length === 0 ? (
                <div className="p-sm rounded bg-light-surface-container-low/60 border border-light-outline-variant/40">
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Хараахан эх дуусгаагүй байна.
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-xs max-h-60 overflow-y-auto pr-xs">
                  {detailStudent.completedStories
                    .slice()
                    .sort((a, b) => a - b)
                    .map((storyId) => {
                      const q = detailStudent.quizResults[String(storyId)];
                      const p = detailStudent.pronunciationResults[String(storyId)];
                      return (
                        <div
                          key={storyId}
                          className="p-xs px-sm rounded bg-light-surface-container-low/60 border border-light-outline-variant/40 flex flex-wrap items-center justify-between gap-sm"
                        >
                          <span className="font-body text-body-md text-light-on-surface">
                            [{getStoryLevel(storyId)}] Эх {storyId}
                          </span>
                          <span className="font-mono text-mono-md text-light-on-surface-variant">
                            {q ? `Тест: ${q.score}/${q.total}` : 'Тест: —'}
                            {p?.completed ? ' · Дуудлага: ✓' : ''}
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>

            <footer className="flex justify-end pt-sm border-t border-light-outline-variant/50">
              <button
                type="button"
                onClick={() => setDetailStudent(null)}
                className="px-lg py-sm rounded bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary transition-colors duration-state-change cursor-pointer"
              >
                <span className="font-label text-label-lg">Хаах</span>
              </button>
            </footer>
          </div>
        </div>
      )}
    </main>
  );
}
