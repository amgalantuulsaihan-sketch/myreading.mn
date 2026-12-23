import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { LEVELS, TOTAL_STORIES } from '../data/levels';
import { STORIES } from '../data/stories';
import { computeGamification } from '../utils/gamification';

export function LevelsCurriculumPage() {
  const { activeStudent, activeProgress, navigate, updateActiveProgress } = useApp();
  const gamification = computeGamification(activeProgress);

  const [manualSelectedIndex, setManualSelectedIndex] = useState<number | null>(null);
  const [unlockNotice, setUnlockNotice] = useState<string | null>(null);

  const storyMap = useMemo(() => {
    const map = new Map<number, (typeof STORIES)[number]>();
    STORIES.forEach((s) => map.set(s.id, s));
    return map;
  }, []);

  const doneSet = useMemo(
    () => new Set(activeProgress.completedStories || []),
    [activeProgress.completedStories]
  );

  const { unlockedUpTo, levelStats } = useMemo(() => {
    let unlocked = 0;
    const stats = LEVELS.map((lvl, lvlIdx) => {
      const doneCount = lvl.storyIds.filter((id) => doneSet.has(id)).length;
      if (doneCount === 10 && lvlIdx + 1 < LEVELS.length && unlocked === lvlIdx) {
        unlocked = lvlIdx + 1;
      }
      return { doneCount };
    });
    return { unlockedUpTo: unlocked, levelStats: stats };
  }, [doneSet]);

  const selectedIndex =
    manualSelectedIndex !== null && manualSelectedIndex <= unlockedUpTo
      ? manualSelectedIndex
      : unlockedUpTo;

  const activeLevel = LEVELS[selectedIndex];
  const activeDone = levelStats[selectedIndex].doneCount;
  const totalDone = doneSet.size;

  // Determine the single "current" story across all levels (first incomplete in unlocked levels)
  const currentStoryId = useMemo(() => {
    for (let lvlIdx = 0; lvlIdx <= unlockedUpTo; lvlIdx++) {
      for (const id of LEVELS[lvlIdx].storyIds) {
        if (!doneSet.has(id)) return id;
      }
    }
    return null;
  }, [doneSet, unlockedUpTo]);

  function handleMarkComplete(storyId: number) {
    const nextDone = new Set(doneSet);
    nextDone.add(storyId);

    // Check if this completes the current selected level and unlocks next
    const allInSelectedDone = activeLevel.storyIds.every((id) => nextDone.has(id));
    if (allInSelectedDone && selectedIndex + 1 < LEVELS.length && unlockedUpTo === selectedIndex) {
      setUnlockNotice(
        `Баяр хүргэе! ${activeLevel.id} түвшин дуусч, ${LEVELS[selectedIndex + 1].id} түвшин нээгдлээ!`
      );
    }

    updateActiveProgress((prev) => {
      const completed = Array.from(new Set([...(prev.completedStories || []), storyId]));
      return {
        ...prev,
        completedStories: completed,
        lastStoryId: storyId,
      };
    });
  }

  return (
    <main className="flex-1 w-full max-w-5xl mx-auto px-lg py-xl md:py-page-y flex flex-col gap-xl">
      {/* Page Title */}
      <section className="flex flex-wrap items-end justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <span className="font-label text-label-sm text-light-primary">
            {activeStudent
              ? `${activeStudent.className || activeStudent.classCode} анги · Шаталсан уншлагын хөтөлбөр`
              : 'Шаталсан уншлагын хөтөлбөр'}
          </span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            3 түвшин · 30 эхийн хөтөлбөр
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
            Сурагч Low A1 түвшнээс эхэлж, түвшин бүрийн 10 эхийг шинэ үгийн карт, аудио, тест болон
            цээж бичгээр гүйцэтгэснээр дараагийн түвшин нээгдэнэ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-sm">
          <div className="px-md py-sm rounded-md bg-amber-50 border border-amber-200 flex items-center gap-xs">
            <span className="material-symbols-outlined text-title-md text-amber-500" aria-hidden="true">
              star
            </span>
            <span className="font-label text-label-sm text-amber-800">
              {gamification.stars} од · {gamification.rank.title}
            </span>
          </div>
          <div className="px-md py-sm rounded-md bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm flex items-center gap-sm">
            <span className="material-symbols-outlined text-title-lg text-brand-blue" aria-hidden="true">
              workspace_premium
            </span>
            <span className="font-mono text-mono-md tabular-nums text-light-on-surface">
              {totalDone} / {TOTAL_STORIES} эх дууссан
            </span>
          </div>
        </div>
      </section>

      {/* 3-Level Progression Cards */}
      <section aria-label="Түвшний шатлал" className="grid grid-cols-1 md:grid-cols-3 gap-md">
        {LEVELS.map((lvl, idx) => {
          const isUnlocked = idx <= unlockedUpTo;
          const isSelected = idx === selectedIndex;
          const done = levelStats[idx].doneCount;

          return (
            <button
              key={lvl.id}
              type="button"
              disabled={!isUnlocked}
              onClick={() => {
                if (!isUnlocked) return;
                setManualSelectedIndex(idx);
                setUnlockNotice(null);
              }}
              className={
                'text-left rounded-md p-card-pad border transition-colors duration-state-change flex flex-col gap-sm ' +
                (isSelected
                  ? 'bg-light-surface-container-lowest border-light-primary shadow-sm ring-2 ring-light-primary/20 cursor-pointer'
                  : isUnlocked
                    ? 'bg-light-surface-container-lowest border-light-outline-variant/60 hover:bg-light-surface-container-low cursor-pointer'
                    : 'bg-light-surface-container-low border-light-outline-variant/40 opacity-75 cursor-not-allowed')
              }
            >
              <div className="flex items-center justify-between gap-sm w-full">
                <span
                  className={`font-mono text-title-md ${
                    isUnlocked ? 'text-light-primary' : 'text-light-on-surface-variant'
                  }`}
                >
                  {lvl.id}
                </span>
                <span
                  className={`material-symbols-outlined text-title-md ${
                    done === 10
                      ? 'text-success'
                      : isUnlocked
                        ? 'text-light-primary'
                        : 'text-light-on-surface-variant'
                  }`}
                  aria-hidden="true"
                >
                  {done === 10 ? 'check_circle' : isUnlocked ? 'lock_open' : 'lock'}
                </span>
              </div>

              <div className="flex flex-col">
                <span className="font-title text-title-md text-light-on-surface">{lvl.name}</span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {lvl.subtitle}
                </span>
              </div>

              <div className="w-full h-1.5 bg-light-surface-variant rounded-full overflow-hidden mt-xs">
                <div
                  className="h-full bg-brand-blue rounded-full transition-all duration-300"
                  style={{ width: `${done * 10}%` }}
                />
              </div>

              <span className="font-mono text-mono-md tabular-nums text-light-on-surface-variant">
                {isUnlocked ? `${done} / 10 дууссан` : 'Түгжээтэй'}
              </span>
            </button>
          );
        })}
      </section>

      {/* Selected Level 10-Passage List */}
      <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl shadow-sm border border-light-outline-variant/40 flex flex-col gap-lg">
        <header className="flex flex-wrap items-center justify-between gap-md border-b border-light-outline-variant/50 pb-md">
          <div className="flex flex-col gap-xs">
            <div className="flex items-center gap-sm">
              <span className="font-mono text-mono-md px-sm py-0.5 rounded bg-brand-blue text-light-on-primary">
                {activeLevel.id}
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                {activeLevel.name}
              </h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {activeLevel.desc}
            </p>
          </div>
          <span className="font-mono text-mono-md tabular-nums px-md py-xs rounded-full bg-light-surface-container-low border border-light-outline-variant/60 text-light-on-surface">
            {activeDone} / 10 дууссан
          </span>
        </header>

        {/* Unlock Toast */}
        {unlockNotice && (
          <div className="p-md rounded bg-light-surface-container-low border border-light-primary/40 flex flex-wrap items-center justify-between gap-md">
            <div className="flex items-center gap-sm">
              <span className="material-symbols-outlined text-title-lg text-success" aria-hidden="true">
                lock_open
              </span>
              <span className="font-body text-body-md text-light-on-surface font-bold">
                {unlockNotice}
              </span>
            </div>
            {selectedIndex + 1 <= unlockedUpTo && (
              <button
                type="button"
                onClick={() => {
                  setManualSelectedIndex(selectedIndex + 1);
                  setUnlockNotice(null);
                }}
                className="px-md py-xs rounded bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary font-label text-label-sm transition-colors duration-state-change cursor-pointer"
              >
                Дараагийн түвшин рүү орох
              </button>
            )}
          </div>
        )}

        {/* 10 Passages Grid + Inline Checkpoint Exams */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
          {activeLevel.storyIds.map((storyId, pIdx) => {
            const story = storyMap.get(storyId);
            if (!story) return null;
            const isDone = doneSet.has(storyId);
            const isCurrent = storyId === currentStoryId;

            const halfIdx = pIdx === 4 ? 0 : pIdx === 9 ? 1 : -1;
            const showExamAfter = halfIdx !== -1;

            let examCard = null;
            if (showExamAfter) {
              const examId = selectedIndex * 2 + halfIdx + 1;
              const startIdx = halfIdx * 5;
              const groupIds = activeLevel.storyIds.slice(startIdx, startIdx + 5);
              const groupDone = groupIds.filter((id) => doneSet.has(id)).length;
              const isExamUnlocked = groupDone === 5;
              const examResult = activeProgress.checkpointExams?.[String(examId)];
              const isTaken = Boolean(examResult);
              const isPassed = Boolean(examResult?.passed);
              const rangeText = `${selectedIndex * 10 + startIdx + 1}–${selectedIndex * 10 + startIdx + 5}`;

              examCard = (
                <article
                  key={`exam-${examId}`}
                  className={
                    'md:col-span-2 p-md rounded-md border flex flex-wrap items-center justify-between gap-md ' +
                    (isTaken
                      ? isPassed
                        ? 'bg-light-surface-container-low border-success/60'
                        : 'bg-light-surface-container-low border-light-outline-variant/60'
                      : isExamUnlocked
                        ? 'bg-light-surface-container border-light-primary shadow-sm'
                        : 'bg-light-surface-container-low/70 border-light-outline-variant/50')
                  }
                >
                  <div className="flex items-center gap-md">
                    <div className="w-10 h-10 rounded-md bg-light-surface-container-lowest border border-light-outline-variant/60 flex items-center justify-center shrink-0">
                      <span
                        className={`material-symbols-outlined text-title-lg ${
                          isPassed
                            ? 'text-success'
                            : isExamUnlocked
                              ? 'text-brand-blue'
                              : 'text-light-on-surface-variant'
                        }`}
                        aria-hidden="true"
                      >
                        assignment_turned_in
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-title text-title-md text-light-on-surface">
                        Нэгдсэн шалгалт №{examId} · Эх {rangeText}
                      </span>
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        5 эхийн дүрэм ба үгийн сангийн шалгалт · 10 асуулт
                      </span>
                    </div>
                  </div>

                  {isTaken && examResult ? (
                    <div className="flex items-center gap-sm">
                      <span
                        className={`font-mono text-mono-md inline-flex items-center gap-xs ${
                          isPassed ? 'text-success' : 'text-light-on-surface-variant'
                        }`}
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          {isPassed ? 'verified' : 'lock'}
                        </span>
                        {isPassed ? 'Тэнцсэн' : 'Өгсөн'} ({examResult.score}/10)
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate('checkpoint-exam', { examId })}
                        className="px-md py-xs rounded bg-light-surface-container-lowest hover:bg-light-surface-container border border-light-outline-variant text-light-primary font-label text-label-sm transition-colors duration-state-change cursor-pointer"
                      >
                        Дүн харах
                      </button>
                    </div>
                  ) : isExamUnlocked ? (
                    <button
                      type="button"
                      onClick={() => navigate('checkpoint-exam', { examId })}
                      className="inline-flex items-center gap-xs px-md py-xs rounded bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary font-label text-label-sm transition-colors duration-state-change cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        quiz
                      </span>
                      Шалгалт өгөх (1 удаа)
                    </button>
                  ) : (
                    <span className="font-label text-label-sm text-light-on-surface-variant inline-flex items-center gap-xs">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        lock
                      </span>
                      {groupDone} / 5 эх уншсан
                    </span>
                  )}
                </article>
              );
            }

            return (
              <div key={storyId} className="contents">
                <article
                  className={
                    'p-md rounded border flex items-center justify-between gap-md ' +
                    (isCurrent
                      ? 'bg-light-surface-container-low border-light-primary'
                      : isDone
                        ? 'bg-light-surface-container-lowest border-light-outline-variant/60'
                        : 'bg-light-surface-container-low/60 border-light-outline-variant/40 opacity-85')
                  }
                >
                  <div className="flex flex-col gap-xs min-w-0">
                    <span className="font-title text-title-md text-light-on-surface truncate">
                      {story.title}
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Шинэ үг · Аудио · Тест · Цээж бичиг · {story.wordCount} үг
                    </span>
                  </div>

                  {isDone ? (
                    <div className="flex items-center gap-xs shrink-0">
                      <button
                        type="button"
                        onClick={() => navigate('reading-practice', { storyId })}
                        className="px-sm py-xs rounded border border-light-outline-variant/60 bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface font-label text-label-sm transition-colors duration-state-change cursor-pointer"
                      >
                        Унших
                      </button>
                      <span className="font-label text-label-sm text-success inline-flex items-center gap-xs">
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          check_circle
                        </span>
                        Дууссан
                      </span>
                    </div>
                  ) : isCurrent ? (
                    <div className="flex items-center gap-xs shrink-0">
                      <button
                        type="button"
                        onClick={() => navigate('reading-practice', { storyId })}
                        className="px-md py-xs rounded bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary font-label text-label-sm transition-colors duration-state-change cursor-pointer"
                      >
                        Эхлэх
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkComplete(storyId)}
                        className="px-sm py-xs rounded bg-light-surface-container-lowest hover:bg-light-surface-container border border-light-outline-variant text-light-on-surface font-label text-label-sm transition-colors duration-state-change cursor-pointer"
                      >
                        Дуусгах
                      </button>
                    </div>
                  ) : (
                    <span className="font-label text-label-sm text-light-on-surface-variant inline-flex items-center gap-xs shrink-0">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        lock
                      </span>
                      Хүлээгдэж буй
                    </span>
                  )}
                </article>
                {examCard}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
