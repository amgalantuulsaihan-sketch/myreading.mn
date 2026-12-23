import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { getStoryLevel, TOTAL_STORIES } from '../data/levels';
import type { CheckpointExamResult, TeacherSchoolState } from '../types';
import { computeGamification } from '../utils/gamification';
import { copyTextToClipboard, randomCode } from '../utils/readingHelpers';
import {
  collectStudentRecords,
  getEffectiveClasses,
  type StudentRecordSummary,
} from '../utils/storage';

type FilterType = 'all' | 'needs-review' | 'reviewed' | 'pending';

function getLatestCheckpointSummary(checkpointExams: Record<string, CheckpointExamResult>) {
  const keys = Object.keys(checkpointExams || {}).sort((a, b) => Number(a) - Number(b));
  if (keys.length === 0) {
    return {
      hasExam: false,
      label: 'Өгөөгүй',
      passed: null as boolean | null,
      detail: '5 эхийн нэгдсэн шалгалт хараахан өгөөгүй байна.',
    };
  }
  const lastKey = keys[keys.length - 1];
  const ex = checkpointExams[lastKey];
  const score = typeof ex?.score === 'number' ? ex.score : 0;
  const total = typeof ex?.total === 'number' ? ex.total : 10;
  const passed = typeof ex?.passed === 'boolean' ? ex.passed : score >= 7;
  return {
    hasExam: true,
    label: `№${lastKey}: ${score} / ${total}`,
    passed,
    detail: `Шалгалт №${lastKey} · ${score} / ${total} (${passed ? 'Тэнцсэн' : 'Давтлага хэрэгтэй'}) · Нийт ${keys.length} шалгалт`,
  };
}

export function TeacherDashboardPage() {
  const {
    teacherSchool,
    cloudProgress,
    updateTeacherSchool,
    syncTeacherClassToCloud,
    deleteTeacherClass,
    navigate,
  } = useApp();

  const classes = useMemo(() => getEffectiveClasses(teacherSchool), [teacherSchool]);

  const [activeClassCode, setActiveClassCode] = useState<string>(
    () => teacherSchool?.classCode?.toUpperCase() || classes[0]?.classCode || ''
  );

  useEffect(() => {
    if (classes.length === 0) {
      setActiveClassCode('');
      return;
    }
    const stillExists = classes.some(
      (c) => c.classCode.toUpperCase() === activeClassCode.toUpperCase()
    );
    if (!stillExists) {
      setActiveClassCode(classes[0].classCode);
    }
  }, [classes, activeClassCode]);

  const [newClassName, setNewClassName] = useState('');
  const [filterMode, setFilterMode] = useState<FilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [modalStudent, setModalStudent] = useState<StudentRecordSummary | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalStudent(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeCls = useMemo(
    () => classes.find((c) => c.classCode.toUpperCase() === activeClassCode.toUpperCase()) || null,
    [classes, activeClassCode]
  );

  const students = useMemo(
    () => collectStudentRecords(activeCls?.classCode || '', cloudProgress),
    [activeCls?.classCode, cloudProgress]
  );

  const totalSchoolStudents = useMemo(() => {
    return classes.reduce(
      (sum, c) => sum + collectStudentRecords(c.classCode, cloudProgress).length,
      0
    );
  }, [classes, cloudProgress]);

  const kpis = useMemo(() => {
    const total = students.length;
    const activeCount = students.filter((s) => s.completed > 0 || s.submitted).length;
    const avgStories =
      total > 0
        ? (students.reduce((sum, s) => sum + s.completed, 0) / total).toFixed(1)
        : '0';

    const quizStudents = students.filter((s) => s.quizAvgPct !== null);
    const avgQuizPct =
      quizStudents.length > 0
        ? `${Math.round(
            quizStudents.reduce((sum, s) => sum + (s.quizAvgPct || 0), 0) / quizStudents.length
          )}%`
        : '—';

    const submittedList = students.filter((s) => s.submitted);
    const avgMistakes =
      submittedList.length > 0
        ? (
            submittedList.reduce((sum, s) => sum + (s.mistakes || 0), 0) / submittedList.length
          ).toFixed(1)
        : '0.0';

    return {
      total,
      activeCount,
      avgStories,
      avgQuizPct,
      reviewedCount: submittedList.length,
      avgMistakes,
    };
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((st) => {
      if (q && !st.name.toLowerCase().includes(q)) return false;
      if (filterMode === 'needs-review') return st.submitted && (st.mistakes || 0) > 0;
      if (filterMode === 'reviewed') return st.submitted && (st.mistakes || 0) === 0;
      if (filterMode === 'pending') return !st.submitted;
      return true;
    });
  }, [students, searchQuery, filterMode]);

  function handleSelectClass(code: string) {
    setActiveClassCode(code);
    setConfirmDelete(false);
    const found = classes.find((c) => c.classCode.toUpperCase() === code.toUpperCase());
    if (teacherSchool && found) {
      updateTeacherSchool({
        ...teacherSchool,
        className: found.className,
        classCode: found.classCode,
      });
    }
  }

  async function handleCreateClass(e: FormEvent) {
    e.preventDefault();
    const trimmed = newClassName.trim();
    if (!trimmed) return;

    const code = randomCode('MN');
    const base: TeacherSchoolState = teacherSchool
      ? { ...teacherSchool, classes: [...(teacherSchool.classes || [])] }
      : {
          aimag: 'Улаанбаатар',
          soum: 'Сүхбаатар дүүрэг',
          schoolName: 'Нийслэлийн 1-р сургууль',
          teacherName: 'Багш',
          schoolCode: randomCode('SCH'),
          className: trimmed,
          classCode: code,
          classes: [],
          loggedIn: true,
        };

    base.classes.push({ className: trimmed, classCode: code });
    base.className = trimmed;
    base.classCode = code;
    base.loggedIn = true;

    updateTeacherSchool(base);
    setActiveClassCode(code);
    setNewClassName('');
    await syncTeacherClassToCloud(base, code);
  }

  async function handleRegenCode() {
    if (!teacherSchool || !activeCls) return;
    const newCode = randomCode('MN');
    const nextClasses = (teacherSchool.classes || []).map((c) =>
      c.classCode.toUpperCase() === activeCls.classCode.toUpperCase()
        ? { ...c, classCode: newCode }
        : c
    );
    const updated: TeacherSchoolState = {
      ...teacherSchool,
      classCode: newCode,
      className: activeCls.className,
      classes: nextClasses,
    };
    updateTeacherSchool(updated);
    setActiveClassCode(newCode);
    await syncTeacherClassToCloud(updated, newCode);
  }

  async function handleCopyActiveCode() {
    if (!activeCls) return;
    await copyTextToClipboard(activeCls.classCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  const hasSchool = Boolean(
    teacherSchool && (teacherSchool.schoolName || teacherSchool.teacherName || teacherSchool.schoolCode)
  );

  return (
    <main className="flex-1 w-full max-w-5xl mx-auto px-lg py-xl md:py-page-y flex flex-col gap-xl">
      {/* Top Title & Meta Row */}
      <section className="flex flex-wrap items-center justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            Ангийн анализ
          </h1>
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {hasSchool
              ? `${teacherSchool?.aimag || 'Аймаг/Хот'} · ${teacherSchool?.soum || 'Сум/Дүүрэг'} · ${teacherSchool?.schoolName || 'Сургууль'} · Багш: ${teacherSchool?.teacherName || 'Багш'}`
              : 'Багш нэвтрээгүй байна · Сургуулиа бүртгүүлэх эсвэл нэвтэрнэ үү'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-md">
          <span className="inline-flex items-center gap-xs px-sm py-xs rounded bg-light-surface-container-lowest border border-light-outline-variant/60">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Сургуулийн код:
            </span>
            <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
              {teacherSchool?.schoolCode || '—'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => navigate('class-entry')}
            className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
          >
            Сургууль / Багш солих →
          </button>
          <button
            type="button"
            onClick={() => navigate('admin-overview')}
            className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
          >
            Сургуулиудын тайлан →
          </button>
        </div>
      </section>

      {/* Hero Analysis Card + Create Class Card */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-lg items-stretch">
        {/* Blue Hero Analysis Card */}
        <div className="lg:col-span-2 bg-light-primary text-light-on-primary rounded-md p-card-pad md:p-xl shadow-sm flex flex-col justify-between gap-lg">
          <div className="flex flex-col gap-sm">
            <div className="flex flex-wrap items-center gap-sm">
              <span className="font-label text-label-sm px-md py-xs rounded-full bg-light-on-primary/10 border border-light-on-primary/25 text-light-on-primary w-fit">
                {hasSchool
                  ? `${teacherSchool?.schoolName || 'Сургууль'}${teacherSchool?.schoolCode ? ` · ${teacherSchool.schoolCode}` : ''}`
                  : 'Сургууль бүртгэгдээгүй'}
              </span>
            </div>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-primary">
              Англи хэл · ангийн анализ
            </h2>
            <p className="font-body text-body-md text-light-on-primary max-w-xl">
              Та зөвхөн өөрийн сургуулийн, өөрийн ангид кодоор элссэн сурагчдын уншиж ойлгох болон
              цээж бичгийн ахицыг харна.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-md">
            <div className="bg-light-on-primary/10 border border-light-on-primary/20 rounded-md p-md flex flex-col gap-xs">
              <span className="font-mono text-headline-lg-mobile md:text-headline-lg text-light-on-primary tabular-nums">
                {classes.length}
              </span>
              <span className="font-label text-label-sm text-light-on-primary">анги</span>
            </div>
            <div className="bg-light-on-primary/10 border border-light-on-primary/20 rounded-md p-md flex flex-col gap-xs">
              <span className="font-mono text-headline-lg-mobile md:text-headline-lg text-light-on-primary tabular-nums">
                {totalSchoolStudents}
              </span>
              <span className="font-label text-label-sm text-light-on-primary">сурагч</span>
            </div>
            <div className="bg-light-on-primary/10 border border-light-on-primary/20 rounded-md p-md flex flex-col gap-xs">
              <span className="font-mono text-headline-lg-mobile md:text-headline-lg text-light-on-primary tabular-nums">
                {TOTAL_STORIES}
              </span>
              <span className="font-label text-label-sm text-light-on-primary">эхийн сан</span>
            </div>
          </div>
        </div>

        {/* Create New Class Card */}
        <div className="bg-light-surface-container-lowest rounded-md p-card-pad shadow-sm border border-light-outline-variant/50 flex flex-col justify-between gap-md">
          <div className="flex flex-col gap-md">
            <div className="flex items-center gap-xs">
              <span className="material-symbols-outlined text-title-lg text-light-on-surface" aria-hidden="true">
                add
              </span>
              <h2 className="font-title text-title-lg text-light-on-surface">
                Шинэ анги үүсгэх
              </h2>
            </div>

            <form onSubmit={(e) => void handleCreateClass(e)} className="flex flex-col gap-sm">
              <label htmlFor="dashboard-new-class-name" className="sr-only">
                Шинэ ангийн нэр
              </label>
              <input
                id="dashboard-new-class-name"
                type="text"
                required
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="Жишээ: 12А анги"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-xs px-lg py-sm bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary rounded transition-colors duration-state-change cursor-pointer"
              >
                <span className="font-label text-label-lg">Анги үүсгэх</span>
              </button>
            </form>
          </div>

          <p className="font-body text-body-md text-light-on-surface-variant">
            Анги бүр тусгай кодтой. Сурагчид нэвтрэхдээ энэ кодыг оруулж таны ангид шууд элсэнэ.
          </p>
        </div>
      </section>

      {/* Classes Pill Switcher */}
      <section aria-label="Ангиуд" className="flex flex-col gap-md">
        <div className="flex flex-wrap items-center justify-between gap-md">
          <h2 className="font-headline text-headline-md text-light-on-surface">Ангиуд</h2>
          <select
            aria-label="Анги сонгох"
            value={activeCls?.classCode || ''}
            onChange={(e) => handleSelectClass(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm px-sm py-xs focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
          >
            {classes.length === 0 ? (
              <option value="">Анги үүсгээгүй</option>
            ) : (
              classes.map((cls) => (
                <option key={cls.classCode} value={cls.classCode}>
                  {cls.className} ({cls.classCode})
                </option>
              ))
            )}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-xs bg-light-surface-container-low p-xs rounded-md w-fit max-w-full">
          {classes.length === 0 ? (
            <span className="font-body text-body-sm text-light-on-surface-variant px-sm py-xs">
              Анги үүсгээгүй байна
            </span>
          ) : (
            classes.map((cls) => {
              const isSelected = activeCls?.classCode === cls.classCode;
              return (
                <button
                  key={cls.classCode}
                  type="button"
                  onClick={() => handleSelectClass(cls.classCode)}
                  className={
                    isSelected
                      ? 'px-md py-xs rounded-sm bg-light-surface-container-lowest text-light-primary font-label text-label-sm shadow-sm transition-colors duration-state-change cursor-pointer'
                      : 'px-md py-xs rounded-sm text-light-on-surface-variant hover:text-light-on-surface font-label text-label-sm transition-colors duration-state-change cursor-pointer'
                  }
                >
                  {cls.className}
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Selected Class Detail Card + KPIs + Student Table */}
      <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl shadow-sm border border-light-outline-variant/40 flex flex-col gap-lg">
        {/* Class Detail Header */}
        <div className="flex flex-wrap items-center justify-between gap-md border-b border-light-outline-variant/40 pb-md">
          <div className="flex flex-col gap-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {activeCls ? activeCls.className : 'Анги үүсгээгүй байна'}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {activeCls
                ? `Англи хэл · ${activeCls.className} · Сурагч бүрийн уншсан эх, тестийн оноо болон цээж бичгийн алдаа.`
                : 'Дээрх хэсгээс анги үүсгэхэд сурагчдын явц энд харагдана.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Ангийн код:
            </span>
            <span className="font-mono text-title-md text-success bg-light-surface-container-low border border-light-outline-variant/60 px-md py-xs rounded tabular-nums">
              {activeCls?.classCode || '—'}
            </span>
            <button
              type="button"
              disabled={!activeCls}
              onClick={() => void handleCopyActiveCode()}
              className="inline-flex items-center gap-xs px-md py-xs bg-light-surface-container-lowest hover:bg-light-surface-container-low border border-light-outline-variant rounded text-light-on-surface transition-colors duration-state-change disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                content_copy
              </span>
              <span className="font-label text-label-sm">
                {copiedCode ? 'Хуулагдлаа' : 'Хуулах'}
              </span>
            </button>
            <button
              type="button"
              disabled={!activeCls}
              onClick={() => void handleRegenCode()}
              className="inline-flex items-center gap-xs px-md py-xs bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant rounded text-light-on-surface transition-colors duration-state-change disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                refresh
              </span>
              <span className="font-label text-label-sm">Шинэ код</span>
            </button>

            {activeCls && (
              confirmDelete ? (
                <div className="inline-flex items-center gap-xs">
                  <button
                    type="button"
                    onClick={() => {
                      void deleteTeacherClass(activeCls.classCode);
                      setConfirmDelete(false);
                    }}
                    className="px-sm py-xs rounded bg-light-error text-light-on-error font-label text-label-sm cursor-pointer"
                  >
                    Устгахыг батлах
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-sm py-xs rounded border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm cursor-pointer"
                  >
                    Болих
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Сонгосон ангийг устгах"
                  className="inline-flex items-center gap-xs px-sm py-xs rounded border border-light-outline-variant/60 text-light-error hover:bg-light-error-container hover:text-light-on-error-container transition-colors duration-state-change cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    delete
                  </span>
                  <span className="font-label text-label-sm">Устгах</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* 4-Column Summary KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-md">
          <article className="bg-light-surface-container-low/60 rounded-md p-md border border-light-outline-variant/40 flex flex-col gap-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">Сурагч</span>
            <span className="font-mono text-headline-lg-mobile md:text-headline-lg text-light-on-surface tabular-nums">
              {kpis.total}
            </span>
          </article>

          <article className="bg-light-surface-container-low/60 rounded-md p-md border border-light-outline-variant/40 flex flex-col gap-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Идэвхтэй сурагч
            </span>
            <span className="font-mono text-headline-lg-mobile md:text-headline-lg text-light-on-surface tabular-nums">
              {kpis.activeCount} / {kpis.total}
            </span>
          </article>

          <article className="bg-light-surface-container-low/60 rounded-md p-md border border-light-outline-variant/40 flex flex-col gap-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Дунджаар уншсан эх
            </span>
            <span className="font-mono text-headline-lg-mobile md:text-headline-lg text-light-on-surface tabular-nums">
              {kpis.avgStories}
            </span>
          </article>

          <article className="bg-light-surface-container-low/60 rounded-md p-md border border-light-outline-variant/40 flex flex-col gap-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Тестийн зөв хувь
            </span>
            <span className="font-mono text-headline-lg-mobile md:text-headline-lg text-light-primary tabular-nums">
              {kpis.avgQuizPct}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Цээж бичиг: {kpis.avgMistakes} алдаа · {kpis.reviewedCount} хянагдсан
            </span>
          </article>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-md pt-xs">
          <div role="group" aria-label="Сурагчийн тайлан шүүх" className="flex flex-wrap items-center gap-sm">
            {(
              [
                { id: 'all', label: 'Бүх сурагч' },
                { id: 'needs-review', label: 'Алдаатай / Давтлага' },
                { id: 'reviewed', label: 'Алдаагүй / Хянагдсан' },
                { id: 'pending', label: 'Илгээгээгүй' },
              ] as { id: FilterType; label: string }[]
            ).map((chip) => {
              const active = filterMode === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilterMode(chip.id)}
                  className={
                    active
                      ? 'px-md py-xs rounded-full border border-light-primary bg-light-primary text-light-on-primary transition-colors duration-state-change cursor-pointer'
                      : 'px-md py-xs rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer'
                  }
                >
                  <span className="font-label text-label-sm">{chip.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <span
              className="material-symbols-outlined text-title-md text-light-on-surface-variant absolute left-md top-1/2 -translate-y-1/2"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Сурагчийн нэрээр хайх..."
              className="w-full pl-xl pr-md py-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
            />
          </div>
        </div>

        {/* Student Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant/60 text-light-on-surface-variant">
                <th className="py-md pr-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Сурагч</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Од · Цол · Медаль</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Уншсан эх</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Тест оноо</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Нэгдсэн шалгалт</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Цээж бичгийн алдаа</span>
                </th>
                <th className="py-md pl-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Төлөв</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/40">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-xl text-center font-body text-body-md text-light-on-surface-variant">
                    {activeCls
                      ? 'Шүүлтүүрт тохирох сурагч олдсонгүй.'
                      : 'Анги үүсгэж сурагчдадаа кодоо өгсний дараа энд сурагчдын дэлгэрэнгүй явц харагдана.'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((st) => {
                  const cp = getLatestCheckpointSummary(st.checkpointExams);
                  const gm = computeGamification({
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
                  });
                  return (
                    <tr
                      key={st.name}
                      onClick={() => setModalStudent(st)}
                      className="hover:bg-light-surface-container-low/60 cursor-pointer transition-colors duration-state-change"
                    >
                      <td className="py-md pr-md font-title text-title-md text-light-on-surface whitespace-nowrap">
                        {st.name}
                      </td>
                      <td className="py-md px-md whitespace-nowrap">
                        <div className="inline-flex items-center gap-xs">
                          <span className="inline-flex items-center gap-0.5 font-mono text-label-sm text-amber-700 bg-amber-50 border border-amber-200 px-xs py-0.5 rounded-full">
                            <span className="material-symbols-outlined text-body-sm text-amber-500" aria-hidden="true">
                              star
                            </span>
                            {gm.stars}
                          </span>
                          <span className={`font-label text-label-sm px-xs py-0.5 rounded-full ${gm.rank.badgeClass}`}>
                            {gm.rank.title}
                          </span>
                          <span className="font-label text-label-sm text-light-on-surface-variant">
                            ({gm.earnedMedalCount})
                          </span>
                        </div>
                      </td>
                      <td className="py-md px-md font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                        {st.completed} / {TOTAL_STORIES}
                      </td>
                      <td className="py-md px-md font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                        {st.quizScore !== null ? `${st.quizScore} / ${st.quizTotal}` : '—'}
                      </td>
                      <td className="py-md px-md font-mono text-mono-md whitespace-nowrap">
                        {cp.hasExam ? (
                          <span className={cp.passed ? 'text-success' : 'text-light-error'}>
                            {cp.label}
                          </span>
                        ) : (
                          <span className="text-light-on-surface-variant">Өгөөгүй</span>
                        )}
                      </td>
                      <td className="py-md px-md font-mono text-mono-md tabular-nums whitespace-nowrap">
                        {st.submitted ? `${st.mistakes} алдаа` : '—'}
                      </td>
                      <td className="py-md pl-md whitespace-nowrap">
                        {!st.submitted ? (
                          <span className="font-label text-label-sm px-sm py-0.5 rounded-full bg-light-surface-container-low text-light-on-surface-variant">
                            Илгээгээгүй
                          </span>
                        ) : (st.mistakes || 0) > 0 ? (
                          <span className="font-label text-label-sm px-sm py-0.5 rounded-full bg-light-error-container text-light-on-error-container">
                            Хянах ({st.mistakes})
                          </span>
                        ) : (
                          <span className="font-label text-label-sm px-sm py-0.5 rounded-full bg-success text-on-success">
                            Алдаагүй
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Dictation Word-by-Word Detail Modal */}
      {modalStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-student-name"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalStudent(null);
          }}
          className="fixed inset-0 z-50 bg-light-on-surface/40 flex items-center justify-center p-lg"
        >
          <div className="bg-light-surface-container-lowest rounded-md border border-light-outline-variant shadow-lg w-full max-w-2xl max-h-[88vh] overflow-y-auto p-card-pad md:p-xl flex flex-col gap-lg">
            <header className="flex items-start justify-between gap-md border-b border-light-outline-variant/50 pb-md">
              <div className="flex flex-col gap-xs">
                <span className="font-label text-label-sm text-light-primary">
                  {modalStudent.storyLabel}
                </span>
                <h2 id="modal-student-name" className="font-headline text-headline-md text-light-on-surface">
                  {modalStudent.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Цонх хаах"
                onClick={() => setModalStudent(null)}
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
                  Алдааны тоо
                </span>
                <span className="font-mono text-headline-md text-light-on-surface tabular-nums">
                  {modalStudent.submitted ? `${modalStudent.mistakes ?? 0} алдаа` : 'Илгээгээгүй'}
                </span>
              </div>
              <div className="p-md rounded bg-light-surface-container-low border border-light-outline-variant/40 flex flex-col gap-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Нарийвчлал
                </span>
                <span className="font-mono text-headline-md text-light-primary tabular-nums">
                  {modalStudent.submitted && modalStudent.accuracy !== null
                    ? `${modalStudent.accuracy}%`
                    : '—'}
                </span>
              </div>
              <div className="p-md rounded bg-light-surface-container-low border border-light-outline-variant/40 flex flex-col gap-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Оролдлого
                </span>
                <span className="font-title text-title-md text-light-on-surface">
                  {modalStudent.submitted ? '1 / 1 удаа' : 'Хүлээгдэж буй'}
                </span>
              </div>
            </div>

            <div className="p-md rounded bg-light-surface-container-low border border-light-outline-variant/40 flex flex-wrap items-center justify-between gap-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                5 эхийн нэгдсэн шалгалт
              </span>
              <span className="font-mono text-mono-md text-light-on-surface">
                {getLatestCheckpointSummary(modalStudent.checkpointExams).detail}
              </span>
            </div>

            <div className="p-md rounded bg-light-surface-container-low border border-light-outline-variant/40 flex flex-wrap items-center justify-between gap-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Чангаар уншлага (Дуудлага)
              </span>
              <span className="font-mono text-mono-md text-light-on-surface">
                {modalStudent.pronCompletedCount > 0
                  ? `${modalStudent.pronCompletedCount} эх алдаагүй уншсан · Нийт ${modalStudent.pronAttempts} оролдлого`
                  : modalStudent.pronAttempts > 0
                    ? `Уншиж байна · ${modalStudent.pronAttempts} оролдлого`
                    : 'Хараахан уншаагүй'}
              </span>
            </div>

            <div className="flex flex-col gap-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Үг бүрийн тулгалт (Алдаатай үг улаанаар харагдана)
              </span>
              <div className="p-md rounded bg-light-surface-container-low/60 border border-light-outline-variant/60 flex flex-wrap gap-sm items-center">
                {!modalStudent.submitted ? (
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Сурагч цээж бичгийн даалгавраа хараахан илгээгээгүй байна.
                  </span>
                ) : modalStudent.diffItems.length > 0 ? (
                  modalStudent.diffItems.map((item, idx) => (
                    <span
                      key={idx}
                      className={
                        item.correct ?? item.ok
                          ? 'px-sm py-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant/50 font-mono text-mono-md text-light-on-surface'
                          : 'px-sm py-xs rounded-sm bg-light-error-container text-light-on-error-container font-mono text-mono-md'
                      }
                    >
                      {item.correct ?? item.ok
                        ? item.expected || item.text
                        : item.actual
                          ? `${item.actual} → ${item.expected}`
                          : item.text}
                    </span>
                  ))
                ) : (
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Үг бүрийн тулгалтын мэдээлэл хадгалагдаагүй байна.
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Сурагчийн бичсэн эх
              </span>
              <p className="font-body text-body-md text-light-on-surface p-md rounded bg-light-surface-container-low/40 border border-light-outline-variant/40">
                {modalStudent.submitted ? modalStudent.studentText || '—' : '—'}
              </p>
            </div>

            <section className="flex flex-col gap-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                5 эх тутмын нэгдсэн шалгалтын түүх (№1–№6)
              </span>
              {Object.keys(modalStudent.checkpointExams).length === 0 ? (
                <div className="p-sm rounded bg-light-surface-container-low/60 border border-light-outline-variant/40">
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Хараахан 5 эхийн нэгдсэн шалгалт өгөөгүй байна.
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                  {Object.keys(modalStudent.checkpointExams)
                    .sort((a, b) => Number(a) - Number(b))
                    .map((k) => {
                      const ex = modalStudent.checkpointExams[k];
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
                            {ex.score} / {ex.total}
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
              {modalStudent.completedStories.length === 0 ? (
                <div className="p-sm rounded bg-light-surface-container-low/60 border border-light-outline-variant/40">
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Хараахан эх дуусгаагүй байна.
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-xs max-h-56 overflow-y-auto pr-xs">
                  {modalStudent.completedStories
                    .slice()
                    .sort((a, b) => a - b)
                    .map((storyId) => {
                      const q = modalStudent.quizResults[String(storyId)];
                      const p = modalStudent.pronunciationResults[String(storyId)];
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
                onClick={() => setModalStudent(null)}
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
