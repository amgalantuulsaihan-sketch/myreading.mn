import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { copyTextToClipboard } from '../utils/readingHelpers';
import type { AggregatedSchoolRow } from '../utils/storage';

export function AdminOverviewPage() {
  const { allSchools, classReports, navigate } = useApp();

  const [aimagFilter, setAimagFilter] = useState('ALL');
  const [schoolSearch, setSchoolSearch] = useState('');
  const [reportSchoolFilter, setReportSchoolFilter] = useState('ALL');
  const [copiedReport, setCopiedReport] = useState(false);
  const [modalSchool, setModalSchool] = useState<AggregatedSchoolRow | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalSchool(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const kpis = useMemo(() => {
    const totalSchools = allSchools.length;
    const totalTeachers = allSchools.reduce((sum, s) => sum + Math.max(1, s.teachers.length), 0);
    const totalStudents = allSchools.reduce((sum, s) => sum + s.studentsCount, 0);
    const uniqueAimags = new Set(allSchools.map((s) => s.aimag).filter(Boolean)).size;
    return { totalSchools, totalTeachers, totalStudents, uniqueAimags };
  }, [allSchools]);

  const aimagOptions = useMemo(() => {
    return Array.from(new Set(allSchools.map((s) => s.aimag).filter(Boolean))).sort();
  }, [allSchools]);

  const filteredSchools = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    return allSchools.filter((s) => {
      if (aimagFilter !== 'ALL' && s.aimag !== aimagFilter) return false;
      if (q) {
        const hay = `${s.aimag} ${s.soum} ${s.schoolName} ${s.schoolCode} ${s.teachers.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allSchools, aimagFilter, schoolSearch]);

  const filteredClassReports = useMemo(() => {
    if (reportSchoolFilter === 'ALL') return classReports;
    return classReports.filter((r) => r.schoolCode === reportSchoolFilter);
  }, [classReports, reportSchoolFilter]);

  async function handleCopyReport() {
    const header = ['Сургууль', 'Анги', 'Код', 'Багш', 'Сурагч', 'Дундаж уншлага', 'Тест дундаж'].join('\t');
    const lines = filteredClassReports.map((r) =>
      [
        r.schoolName,
        r.className,
        r.classCode,
        r.teacherName,
        String(r.studentCount),
        `${r.avgCompleted} / 30`,
        r.avgQuizPct !== null ? `${r.avgQuizPct}%` : '—',
      ].join('\t')
    );
    await copyTextToClipboard([header, ...lines].join('\n'));
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 1800);
  }

  return (
    <main className="flex-1 w-full max-w-5xl mx-auto px-lg py-xl md:py-page-y flex flex-col gap-xl">
      {/* Page Header */}
      <section className="flex flex-wrap items-end justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <span className="self-start font-label text-label-sm text-light-primary bg-light-surface-container-low border border-light-outline-variant/60 px-md py-xs rounded-full">
            Платформын нэгдсэн тайлан
          </span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            Сургууль, багш ба сурагчдын бүртгэл
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
            Аймаг, сум, дүүрэг бүрээр бүртгэлтэй сургуулиуд, багш нар болон үүсгэсэн бүх ангийн
            сурагчдын тоог нэг дороос хянана уу.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('class-entry')}
          className="inline-flex items-center gap-xs px-md py-sm rounded bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary transition-colors duration-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            add_business
          </span>
          <span className="font-label text-label-sm">Шинэ сургууль / анги бүртгэх</span>
        </button>
      </section>

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-card-pad">
        <article className="bg-light-surface-container-lowest rounded-md p-card-pad shadow-sm border border-light-outline-variant/40 flex flex-col gap-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">Нийт сургууль</span>
          <span className="font-mono text-headline-lg-mobile md:text-headline-lg text-light-on-surface tabular-nums">
            {kpis.totalSchools}
          </span>
          <span className="font-body text-body-md text-light-on-surface-variant">
            Бүртгэлтэй сургуулиуд
          </span>
        </article>

        <article className="bg-light-surface-container-lowest rounded-md p-card-pad shadow-sm border border-light-outline-variant/40 flex flex-col gap-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">Нийт багш</span>
          <span className="font-mono text-headline-lg-mobile md:text-headline-lg text-light-primary tabular-nums">
            {kpis.totalTeachers}
          </span>
          <span className="font-body text-body-md text-light-on-surface-variant">
            Идэвхтэй багш нар
          </span>
        </article>

        <article className="bg-light-surface-container-lowest rounded-md p-card-pad shadow-sm border border-light-outline-variant/40 flex flex-col gap-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">Нийт сурагч</span>
          <span className="font-mono text-headline-lg-mobile md:text-headline-lg text-light-on-surface tabular-nums">
            {kpis.totalStudents}
          </span>
          <span className="font-body text-body-md text-light-on-surface-variant">
            Бүх ангид элссэн
          </span>
        </article>

        <article className="bg-light-surface-container-lowest rounded-md p-card-pad shadow-sm border border-light-outline-variant/40 flex flex-col gap-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">Аймаг / Хот</span>
          <span className="font-mono text-headline-lg-mobile md:text-headline-lg text-success tabular-nums">
            {kpis.uniqueAimags}
          </span>
          <span className="font-body text-body-md text-light-on-surface-variant">
            Хамрагдсан бүс нутаг
          </span>
        </article>
      </section>

      {/* Schools Registry Table */}
      <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl shadow-sm border border-light-outline-variant/40 flex flex-col gap-lg">
        <header className="flex flex-wrap items-center justify-between gap-md">
          <div className="flex flex-col gap-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Сургуулиудын жагсаалт
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Сургууль дээр дарж багш нар болон ангиудын дэлгэрэнгүй мэдээллийг харна уу.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-sm w-full sm:w-auto">
            <select
              aria-label="Аймаг эсвэл хотоор шүүх"
              value={aimagFilter}
              onChange={(e) => setAimagFilter(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
            >
              <option value="ALL">Бүх аймаг / хот</option>
              {aimagOptions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-64">
              <span
                className="material-symbols-outlined text-title-md text-light-on-surface-variant absolute left-md top-1/2 -translate-y-1/2"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={schoolSearch}
                onChange={(e) => setSchoolSearch(e.target.value)}
                placeholder="Сургууль, сум, багшаар хайх..."
                className="w-full pl-xl pr-md py-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              />
            </div>
          </div>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant/60 text-light-on-surface-variant">
                <th className="py-md pr-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Аймаг / Хот</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Сум / Дүүрэг</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Сургууль</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Багшийн тоо</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Анги</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Сурагчид</span>
                </th>
                <th className="py-md pl-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Код</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/40">
              {filteredSchools.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-xl text-center font-body text-body-md text-light-on-surface-variant">
                    Хайлтад тохирох сургууль олдсонгүй.
                  </td>
                </tr>
              ) : (
                filteredSchools.map((sc) => (
                  <tr
                    key={sc.schoolCode}
                    onClick={() => setModalSchool(sc)}
                    className="hover:bg-light-surface-container-low/60 cursor-pointer transition-colors duration-state-change"
                  >
                    <td className="py-md pr-md font-body text-body-md text-light-on-surface whitespace-nowrap">
                      {sc.aimag}
                    </td>
                    <td className="py-md px-md font-body text-body-md text-light-on-surface-variant whitespace-nowrap">
                      {sc.soum}
                    </td>
                    <td className="py-md px-md font-title text-title-md text-light-on-surface whitespace-nowrap">
                      {sc.schoolName}
                    </td>
                    <td className="py-md px-md font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {Math.max(1, sc.teachers.length)}
                    </td>
                    <td className="py-md px-md font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {sc.classes.length}
                    </td>
                    <td className="py-md px-md font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {sc.studentsCount}
                    </td>
                    <td className="py-md pl-md font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                      {sc.schoolCode}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Per-Class Comparison Report */}
      <section className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl shadow-sm border border-light-outline-variant/40 flex flex-col gap-lg">
        <header className="flex flex-wrap items-center justify-between gap-md">
          <div className="flex flex-col gap-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Анги тус бүрийн уншлага ба шалгалтын тайлан
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Сургууль бүрийн ангиудын сурагчдын тоо, дундаж уншсан эх болон тестийн гүйцэтгэлийг
              харьцуулна уу.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-sm">
            <select
              aria-label="Сургуулиар ангийн тайлан шүүх"
              value={reportSchoolFilter}
              onChange={(e) => setReportSchoolFilter(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
            >
              <option value="ALL">Бүх сургуулийн ангиуд</option>
              {allSchools.map((s) => (
                <option key={s.schoolCode} value={s.schoolCode}>
                  {s.schoolName} ({s.schoolCode})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void handleCopyReport()}
              className="inline-flex items-center gap-xs px-md py-sm rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface transition-colors duration-state-change whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                content_copy
              </span>
              <span className="font-label text-label-lg">
                {copiedReport ? 'Хуулагдлаа ✓' : 'Тайлан хуулах'}
              </span>
            </button>
          </div>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant/60 text-light-on-surface-variant">
                <th className="py-md pr-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Сургууль</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Анги / Код</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Багш</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Сурагч</span>
                </th>
                <th className="py-md px-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Дундаж уншлага</span>
                </th>
                <th className="py-md pl-md whitespace-nowrap">
                  <span className="font-label text-label-sm">Тест дундаж</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/40">
              {filteredClassReports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-xl text-center font-body text-body-md text-light-on-surface-variant">
                    Ангийн тайлангийн мэдээлэл алга байна.
                  </td>
                </tr>
              ) : (
                filteredClassReports.map((row) => (
                  <tr key={`${row.schoolCode}-${row.classCode}`}>
                    <td className="py-md pr-md font-title text-title-md text-light-on-surface whitespace-nowrap">
                      {row.schoolName}
                    </td>
                    <td className="py-md px-md whitespace-nowrap">
                      <span className="font-body text-body-md text-light-on-surface">
                        {row.className}
                      </span>{' '}
                      <span className="font-mono text-mono-md text-light-primary">
                        ({row.classCode})
                      </span>
                    </td>
                    <td className="py-md px-md font-body text-body-md text-light-on-surface-variant whitespace-nowrap">
                      {row.teacherName}
                    </td>
                    <td className="py-md px-md font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {row.studentCount}
                    </td>
                    <td className="py-md px-md font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {row.avgCompleted} / 30
                    </td>
                    <td className="py-md pl-md font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                      {row.avgQuizPct !== null ? `${row.avgQuizPct}%` : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* School Detail Modal */}
      {modalSchool && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-school-name"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalSchool(null);
          }}
          className="fixed inset-0 z-50 bg-light-on-surface/40 flex items-center justify-center p-lg"
        >
          <div className="bg-light-surface-container-lowest rounded-md border border-light-outline-variant shadow-lg w-full max-w-2xl p-card-pad md:p-xl flex flex-col gap-lg">
            <header className="flex items-start justify-between gap-md border-b border-light-outline-variant/50 pb-md">
              <div className="flex flex-col gap-xs">
                <span className="font-label text-label-sm text-light-primary">
                  {modalSchool.aimag} · {modalSchool.soum}
                </span>
                <h2 id="modal-school-name" className="font-headline text-headline-md text-light-on-surface">
                  {modalSchool.schoolName}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Цонх хаах"
                onClick={() => setModalSchool(null)}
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
                  Сургуулийн код
                </span>
                <span className="font-mono text-title-md text-light-primary tabular-nums">
                  {modalSchool.schoolCode}
                </span>
              </div>
              <div className="p-md rounded bg-light-surface-container-low border border-light-outline-variant/40 flex flex-col gap-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Багшийн тоо
                </span>
                <span className="font-mono text-title-md text-light-on-surface tabular-nums">
                  {Math.max(1, modalSchool.teachers.length)} багш
                </span>
              </div>
              <div className="p-md rounded bg-light-surface-container-low border border-light-outline-variant/40 flex flex-col gap-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Нийт сурагч
                </span>
                <span className="font-mono text-title-md text-light-on-surface tabular-nums">
                  {modalSchool.studentsCount} сурагч
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Бүртгэлтэй багш нар ба ангиуд
              </span>
              <div className="flex flex-col gap-xs">
                <div className="p-sm rounded bg-light-surface-container-low/60 border border-light-outline-variant/40 font-body text-body-md text-light-on-surface">
                  <strong>Багш:</strong> {modalSchool.teachers.join(', ') || 'Тодорхойгүй'}
                </div>
                {modalSchool.classes.length === 0 ? (
                  <div className="p-sm rounded bg-light-surface-container-low/60 border border-light-outline-variant/40 font-body text-body-md text-light-on-surface-variant">
                    Анги үүсгээгүй байна.
                  </div>
                ) : (
                  modalSchool.classes.map((c) => (
                    <div
                      key={c.classCode}
                      className="p-sm rounded bg-light-surface-container-low border border-light-outline-variant/50 flex items-center justify-between gap-sm"
                    >
                      <span className="font-body text-body-md text-light-on-surface">
                        {c.className}
                      </span>
                      <span className="font-mono text-mono-md text-light-primary">
                        {c.classCode}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <footer className="flex justify-end pt-sm border-t border-light-outline-variant/50">
              <button
                type="button"
                onClick={() => setModalSchool(null)}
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
