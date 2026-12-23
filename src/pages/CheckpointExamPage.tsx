import { useEffect, useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { CHECKPOINT_EXAMS } from '../data/exams';
import type { ExamQuestion } from '../types';

export function CheckpointExamPage() {
  const { selectedExamId, setSelectedExamId, activeProgress, updateActiveProgress, navigate } =
    useApp();

  const exam = CHECKPOINT_EXAMS[selectedExamId] || CHECKPOINT_EXAMS[1];
  const savedResult = activeProgress.checkpointExams?.[String(exam.id)];
  const isLocked = Boolean(savedResult?.locked);

  const [draftAnswers, setDraftAnswers] = useState<Record<string, number>>({});
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setDraftAnswers(savedResult?.answers ? { ...savedResult.answers } : {});
    setValidationError(null);
  }, [exam.id, savedResult]);

  const currentAnswers = isLocked && savedResult?.answers ? savedResult.answers : draftAnswers;
  const answeredCount = Object.keys(currentAnswers).length;

  function handleSelectOption(key: string, idx: number) {
    if (isLocked) return;
    setDraftAnswers((prev) => ({ ...prev, [key]: idx }));
    if (validationError) setValidationError(null);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isLocked) return;

    const totalQuestions = exam.vocab.length + exam.grammar.length;
    if (Object.keys(draftAnswers).length < totalQuestions) {
      setValidationError(
        `Бүх ${totalQuestions} асуултад хариулна уу (${Object.keys(draftAnswers).length} / ${totalQuestions} хариулсан).`
      );
      return;
    }

    let vocabScore = 0;
    exam.vocab.forEach((q, idx) => {
      if (draftAnswers[`v${idx}`] === q.ans) vocabScore++;
    });

    let grammarScore = 0;
    exam.grammar.forEach((q, idx) => {
      if (draftAnswers[`g${idx}`] === q.ans) grammarScore++;
    });

    const totalScore = vocabScore + grammarScore;
    const passed = totalScore >= 7;

    updateActiveProgress((prev) => ({
      ...prev,
      checkpointExams: {
        ...(prev.checkpointExams || {}),
        [String(exam.id)]: {
          score: totalScore,
          total: totalQuestions,
          vocabScore,
          grammarScore,
          passed,
          answers: { ...draftAnswers },
          locked: true,
          date: new Date().toISOString().slice(0, 10),
        },
      },
    }));
  }

  function renderQuestionBlock(q: ExamQuestion, key: string) {
    const selectedVal = currentAnswers[key];
    return (
      <fieldset
        key={key}
        className="p-md rounded border border-light-outline-variant/60 bg-light-surface-container-low/40 flex flex-col gap-sm"
      >
        <legend className="font-title text-title-md text-light-on-surface pb-xs">{q.q}</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
          {q.opts.map((opt, optIdx) => {
            const isSelected = selectedVal === optIdx;
            const isCorrect = optIdx === q.ans;
            let labelCls =
              'flex items-center gap-sm p-sm rounded border bg-light-surface-container-lowest transition-colors duration-state-change ';
            if (isLocked) {
              if (isCorrect) {
                labelCls += 'border-success bg-light-surface-container-low text-success font-bold ';
              } else if (isSelected && !isCorrect) {
                labelCls += 'border-light-error bg-light-error-container text-light-on-error-container ';
              } else {
                labelCls += 'border-light-outline-variant/50 text-light-on-surface-variant opacity-80 ';
              }
            } else {
              labelCls += isSelected
                ? 'border-light-primary bg-light-surface-container-low cursor-pointer '
                : 'border-light-outline-variant/60 hover:bg-light-surface-container-low cursor-pointer ';
            }

            return (
              <label key={optIdx} className={labelCls}>
                <input
                  type="radio"
                  name={`${exam.id}-${key}`}
                  value={optIdx}
                  disabled={isLocked}
                  checked={isSelected}
                  onChange={() => handleSelectOption(key, optIdx)}
                  className="text-brand-blue focus:ring-light-primary"
                />
                <span className="font-body text-body-md">{opt}</span>
              </label>
            );
          })}
        </div>

        {isLocked && (
          <div className="pt-xs font-body text-body-sm text-light-on-surface-variant border-t border-light-outline-variant/40">
            <strong className="text-light-on-surface">Тайлбар:</strong> {q.exp}
          </div>
        )}
      </fieldset>
    );
  }

  return (
    <main className="flex-1 w-full max-w-4xl mx-auto px-lg py-xl md:py-page-y flex flex-col gap-xl">
      {/* Top Back Bar & Exam Selector */}
      <div className="flex flex-wrap items-center justify-between gap-md">
        <button
          type="button"
          onClick={() => navigate('levels')}
          className="inline-flex items-center gap-xs text-light-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span className="font-label text-label-lg">Түвшин ба эхүүд рүү буцах</span>
        </button>

        <div className="flex items-center gap-sm">
          <label htmlFor="exam-select" className="font-label text-label-sm text-light-on-surface-variant">
            Шалгалт сонгох:
          </label>
          <select
            id="exam-select"
            value={exam.id}
            onChange={(e) => setSelectedExamId(Number(e.target.value))}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-md py-xs font-label text-label-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary"
          >
            {Object.values(CHECKPOINT_EXAMS).map((ex) => (
              <option key={ex.id} value={ex.id}>
                Шалгалт {ex.id} · {ex.range} ({ex.level})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Exam Overview Card */}
      <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl shadow-sm border border-light-outline-variant/40 flex flex-col gap-md">
        <div className="flex flex-wrap items-start justify-between gap-md">
          <div className="flex flex-col gap-xs">
            <div className="flex items-center gap-sm">
              <span className="font-mono text-mono-md px-sm py-0.5 rounded bg-brand-blue text-light-on-primary">
                {exam.level}
              </span>
              <span className="font-label text-label-sm text-light-primary">
                {exam.range} · Нэгдсэн шалгалт
              </span>
            </div>
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
              {exam.title}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
              Өмнөх 5 эхэд үзсэн гол үгсийн сан болон өгүүлбэрийн дүрмийг бататгах 10 асуулттай
              шалгалт. Тэнцэх босго: 70% (7 / 10).
            </p>
          </div>
          <div className="px-md py-sm rounded-md bg-light-surface-container-low border border-light-outline-variant/60 flex items-center gap-sm">
            <span className="material-symbols-outlined text-title-lg text-brand-blue" aria-hidden="true">
              quiz
            </span>
            <span className="font-mono text-mono-md tabular-nums text-light-on-surface">
              {answeredCount} / 10 хариулсан
            </span>
          </div>
        </div>

        <div className="pt-sm border-t border-light-outline-variant/40 flex flex-wrap items-center gap-sm">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Хамрах эхүүд:
          </span>
          <div className="flex flex-wrap gap-xs">
            {exam.passages.map((p) => (
              <span
                key={p}
                className="font-label text-label-sm px-sm py-0.5 rounded-full bg-light-surface-container-low border border-light-outline-variant/50 text-light-on-surface"
              >
                {p}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Result Banner (shown after submit) */}
      {isLocked && savedResult && (
        <section
          className={
            savedResult.passed
              ? 'rounded-md p-card-pad border border-success/50 bg-light-surface-container-low flex flex-wrap items-center justify-between gap-md'
              : 'rounded-md p-card-pad border border-light-error/40 bg-light-error-container/30 flex flex-wrap items-center justify-between gap-md'
          }
        >
          <div className="flex items-start gap-md">
            <span
              className={`material-symbols-outlined text-headline-md ${
                savedResult.passed ? 'text-success' : 'text-light-error'
              }`}
              aria-hidden="true"
            >
              {savedResult.passed ? 'verified' : 'info'}
            </span>
            <div className="flex flex-col gap-xs">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                {savedResult.passed
                  ? `Шалгалт амжилттай! Та ${savedResult.score} / ${savedResult.total} оноо авч тэнцлээ`
                  : `Шалгалтын дүн: ${savedResult.score} / ${savedResult.total} (Давтлага хэрэгтэй)`}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Доор асуулт бүрийн зөв хариулт болон монгол тайлбарыг харна уу. Огноо:{' '}
                {savedResult.date}
              </p>
              <div className="flex flex-wrap items-center gap-md mt-xs">
                <span className="font-mono text-mono-md tabular-nums px-sm py-0.5 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 text-light-on-surface">
                  Үгийн сан: {savedResult.vocabScore} / 5
                </span>
                <span className="font-mono text-mono-md tabular-nums px-sm py-0.5 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 text-light-on-surface">
                  Дүрэм: {savedResult.grammarScore} / 5
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-sm">
            <span className="font-label text-label-sm px-md py-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant/60 text-light-on-surface-variant">
              1 удаагийн оролт · Түгжигдсэн
            </span>
            <button
              type="button"
              onClick={() => navigate('levels')}
              className="inline-flex items-center justify-center bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary rounded px-lg py-md transition-colors duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-lg">Түвшин рүү буцах</span>
            </button>
          </div>
        </section>
      )}

      {/* Exam Form: Part 1 (Vocabulary) + Part 2 (Grammar) */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-xl">
        {/* Part 1: Vocabulary */}
        <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl shadow-sm border border-light-outline-variant/40 flex flex-col gap-lg">
          <header className="flex flex-wrap items-center justify-between gap-sm border-b border-light-outline-variant/50 pb-md">
            <div className="flex items-center gap-sm">
              <span className="material-symbols-outlined text-title-lg text-brand-blue" aria-hidden="true">
                translate
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                1-р хэсэг: Үгийн сан
              </h2>
            </div>
            <span className="font-mono text-mono-md px-sm py-0.5 rounded bg-light-surface-container-low text-light-primary">
              5 асуулт
            </span>
          </header>
          <div className="flex flex-col gap-lg">
            {exam.vocab.map((q, idx) => renderQuestionBlock(q, `v${idx}`))}
          </div>
        </section>

        {/* Part 2: Grammar */}
        <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl shadow-sm border border-light-outline-variant/40 flex flex-col gap-lg">
          <header className="flex flex-wrap items-center justify-between gap-sm border-b border-light-outline-variant/50 pb-md">
            <div className="flex items-center gap-sm">
              <span className="material-symbols-outlined text-title-lg text-brand-blue" aria-hidden="true">
                spellcheck
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                2-р хэсэг: Дүрэм
              </h2>
            </div>
            <span className="font-mono text-mono-md px-sm py-0.5 rounded bg-light-surface-container-low text-light-primary">
              5 асуулт
            </span>
          </header>
          <div className="flex flex-col gap-lg">
            {exam.grammar.map((q, idx) => renderQuestionBlock(q, `g${idx}`))}
          </div>
        </section>

        {validationError && (
          <div className="p-md rounded bg-light-error-container text-light-on-error-container font-body text-body-md">
            {validationError}
          </div>
        )}

        {/* Submit Footer */}
        <div className="flex flex-wrap items-center justify-between gap-md bg-light-surface-container-lowest rounded-md p-card-pad border border-light-outline-variant/40 shadow-sm">
          <p className="font-body text-body-md text-light-on-surface-variant">
            {isLocked
              ? 'Энэ шалгалтыг өгсөн тул хариултыг өөрчлөх боломжгүй.'
              : 'Шалгалтыг зөвхөн 1 удаа өгөх боломжтой тул бүх 10 асуултын хариултаа нягталсны дараа илгээнэ үү.'}
          </p>
          <button
            type="submit"
            disabled={isLocked}
            className="inline-flex items-center justify-center gap-sm bg-brand-blue hover:bg-brand-blue-hover active:bg-light-primary text-light-on-primary rounded px-lg py-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:bg-light-surface-variant disabled:text-light-on-surface-variant disabled:cursor-not-allowed cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              task_alt
            </span>
            <span className="font-label text-label-lg">
              {isLocked ? 'Шалгалт илгээгдсэн' : 'Шалгалтыг илгээх'}
            </span>
          </button>
        </div>
      </form>
    </main>
  );
}
