import { useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { AIMAG_OPTIONS, TOTAL_STORIES } from '../data/levels';
import type { TeacherSchoolState } from '../types';
import { authenticateStudentAccount, registerStudentAccount } from '../utils/auth';
import { computeGamification } from '../utils/gamification';
import { copyTextToClipboard, randomCode } from '../utils/readingHelpers';
import {
  createEmptyProgress,
  getSchoolsRegistry,
  loadStudentProgressLocal,
  lookupClassByCode,
} from '../utils/storage';

interface AuthPanelProps {
  compact?: boolean;
}

export function AuthPanel({ compact = false }: AuthPanelProps) {
  const {
    navigate,
    firebaseUser,
    signInWithGoogle,
    teacherSchool,
    activeStudent,
    activeProgress,
    allSchools,
    updateTeacherSchool,
    syncTeacherSchoolToCloud,
    syncTeacherClassToCloud,
    setStudentSessionAndProgress,
    logoutStudent,
    logoutTeacher,
  } = useApp();

  const [role, setRole] = useState<'student' | 'teacher'>(
    teacherSchool?.loggedIn && !activeStudent ? 'teacher' : 'student'
  );
  const [studentMode, setStudentMode] = useState<'register' | 'login'>('register');
  const [teacherMode, setTeacherMode] = useState<'register' | 'login'>('register');

  // Student auth fields
  const [classCode, setClassCode] = useState('MN-4A26');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [studentError, setStudentError] = useState('');
  const [studentBusy, setStudentBusy] = useState(false);

  // Teacher register fields
  const [aimag, setAimag] = useState('');
  const [soum, setSoum] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [firstClassName, setFirstClassName] = useState('');

  // Teacher login fields
  const [loginSchoolQuery, setLoginSchoolQuery] = useState('');
  const [loginTeacherName, setLoginTeacherName] = useState('');
  const [teacherError, setTeacherError] = useState('');
  const [teacherBusy, setTeacherBusy] = useState(false);

  // Copy feedback
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const isTeacherLoggedIn = Boolean(teacherSchool?.loggedIn && teacherSchool?.schoolCode);
  const gamification = computeGamification(activeProgress);

  async function resolveSchoolCodeForClass(code: string): Promise<{ schoolCode: string; className?: string }> {
    const upper = code.trim().toUpperCase();
    // Check local schools registry / allSchools first
    for (const s of allSchools) {
      const match = s.classes.find((c) => c.classCode.toUpperCase() === upper);
      if (match) {
        return { schoolCode: s.schoolCode, className: match.className };
      }
    }
    if (firebaseUser) {
      const cloudClass = await lookupClassByCode(upper);
      if (cloudClass) {
        return { schoolCode: cloudClass.schoolCode, className: cloudClass.className };
      }
    }
    return { schoolCode: 'SCH-2026' };
  }

  async function handleStudentSubmit(e: FormEvent) {
    e.preventDefault();
    setStudentError('');
    setStudentBusy(true);

    try {
      const cleanCode = classCode.trim().toUpperCase();
      const cleanUser = username.trim();

      if (studentMode === 'register') {
        const res = await registerStudentAccount({
          classCode: cleanCode,
          username: cleanUser,
          displayName: displayName.trim() || cleanUser,
          password,
        });
        if (!res.ok || !res.account) {
          setStudentError(res.error || 'Бүртгүүлэхэд алдаа гарлаа.');
          return;
        }
        const resolved = await resolveSchoolCodeForClass(res.account.classCode);
        const session = {
          name: res.account.displayName,
          username: res.account.username,
          classCode: res.account.classCode,
          schoolCode: resolved.schoolCode,
          className: resolved.className,
        };
        const existingLocal = loadStudentProgressLocal(session);
        const nextProg =
          existingLocal.name && existingLocal.classCode
            ? existingLocal
            : createEmptyProgress(session);
        setStudentSessionAndProgress(session, nextProg);
        setPassword('');
        navigate('levels');
      } else {
        const res = await authenticateStudentAccount({
          classCode: cleanCode,
          username: cleanUser,
          password,
        });
        if (!res.ok || !res.account) {
          setStudentError(res.error || 'Нэвтрэхэд алдаа гарлаа.');
          return;
        }
        const resolved = await resolveSchoolCodeForClass(res.account.classCode);
        const session = {
          name: res.account.displayName,
          username: res.account.username,
          classCode: res.account.classCode,
          schoolCode: resolved.schoolCode,
          className: resolved.className,
        };
        const existingLocal = loadStudentProgressLocal(session);
        setStudentSessionAndProgress(session, existingLocal);
        setPassword('');
        navigate('levels');
      }
    } catch {
      setStudentError('Үйлдлийг гүйцэтгэхэд алдаа гарлаа. Дахин оролдоно уу.');
    } finally {
      setStudentBusy(false);
    }
  }

  async function handleTeacherRegister(e: FormEvent) {
    e.preventDefault();
    setTeacherError('');
    setTeacherBusy(true);
    try {
      const registry = getSchoolsRegistry();
      let schCode = randomCode('SCH');
      while (registry.some((s) => (s.schoolCode || '').toUpperCase() === schCode)) {
        schCode = randomCode('SCH');
      }

      const trimmedClass = firstClassName.trim();
      const firstCode = trimmedClass ? randomCode('MN') : '';
      const classes = trimmedClass ? [{ className: trimmedClass, classCode: firstCode }] : [];

      const next: TeacherSchoolState = {
        aimag: aimag.trim(),
        soum: soum.trim(),
        schoolName: schoolName.trim(),
        teacherName: teacherName.trim(),
        schoolCode: schCode,
        className: trimmedClass,
        classCode: firstCode,
        classes,
        loggedIn: true,
        ownerId: firebaseUser?.uid,
      };
      updateTeacherSchool(next);
      await syncTeacherSchoolToCloud(next);
      if (firstCode) {
        await syncTeacherClassToCloud(next, firstCode);
      }
      navigate('teacher-dashboard');
    } catch {
      setTeacherError('Сургууль бүртгэхэд алдаа гарлаа. Дахин оролдоно уу.');
    } finally {
      setTeacherBusy(false);
    }
  }

  function handleTeacherLogin(e: FormEvent) {
    e.preventDefault();
    setTeacherError('');
    const q = loginSchoolQuery.trim();
    const qUpper = q.toUpperCase();
    const qLower = q.toLowerCase();

    const found = allSchools.find(
      (s) =>
        s.schoolCode.toUpperCase() === qUpper ||
        s.schoolName.toLowerCase().includes(qLower)
    );

    if (!found) {
      setTeacherError(
        'Ийм сургууль олдсонгүй. Сургуулийн кодоо шалгаад эсвэл "Шинэ сургууль" хэсгээр бүртгүүлнэ үү.'
      );
      return;
    }

    const classes = found.classes.map((c) => ({ ...c }));
    const activeCls = classes[0] || { className: '', classCode: '' };
    const next: TeacherSchoolState = {
      aimag: found.aimag || 'Улаанбаатар',
      soum: found.soum || 'Сүхбаатар дүүрэг',
      schoolName: found.schoolName,
      teacherName: loginTeacherName.trim() || found.teachers[0] || 'Багш',
      schoolCode: found.schoolCode,
      className: activeCls.className,
      classCode: activeCls.classCode,
      classes,
      loggedIn: true,
      ownerId: firebaseUser?.uid,
    };
    updateTeacherSchool(next);
    navigate('teacher-dashboard');
  }

  async function handleCopy(code: string) {
    await copyTextToClipboard(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1600);
  }

  return (
    <div
      className={`bg-light-surface-container-lowest rounded-md border border-light-outline-variant/60 shadow-sm flex flex-col gap-md ${
        compact ? 'p-card-pad' : 'p-card-pad md:p-xl'
      }`}
    >
      {/* Role Tabs */}
      <div
        role="tablist"
        aria-label="Нэвтрэх төрөл"
        className="grid grid-cols-2 gap-xs p-xs bg-light-surface-container-low rounded border border-light-outline-variant/50"
      >
        <button
          role="tab"
          aria-selected={role === 'student'}
          type="button"
          onClick={() => {
            setRole('student');
            setStudentError('');
          }}
          className={
            role === 'student'
              ? 'flex items-center justify-center gap-xs py-sm px-sm rounded-sm bg-light-surface-container-lowest text-light-primary shadow-sm cursor-pointer transition-colors'
              : 'flex items-center justify-center gap-xs py-sm px-sm rounded-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer transition-colors'
          }
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            person
          </span>
          <span className="font-label text-label-md">Сурагч</span>
        </button>

        <button
          role="tab"
          aria-selected={role === 'teacher'}
          type="button"
          onClick={() => {
            setRole('teacher');
            setTeacherError('');
          }}
          className={
            role === 'teacher'
              ? 'flex items-center justify-center gap-xs py-sm px-sm rounded-sm bg-light-surface-container-lowest text-light-primary shadow-sm cursor-pointer transition-colors'
              : 'flex items-center justify-center gap-xs py-sm px-sm rounded-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer transition-colors'
          }
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            school
          </span>
          <span className="font-label text-label-md">Багш</span>
        </button>
      </div>

      {/* Active Student Card */}
      {role === 'student' && activeStudent && (
        <div className="p-md rounded bg-light-surface-container-low border border-light-outline-variant/60 flex flex-col gap-md">
          <div className="flex items-start justify-between gap-sm">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-success">Нэвтэрсэн сурагч</span>
              <h3 className="font-headline text-headline-md text-light-on-surface">
                {activeStudent.name}
              </h3>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Анги: <strong className="font-mono text-light-primary">{activeStudent.classCode}</strong>
                {activeStudent.username ? ` · @${activeStudent.username}` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={logoutStudent}
              className="px-sm py-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface font-label text-label-sm cursor-pointer"
            >
              Гарах
            </button>
          </div>

          <div className="grid grid-cols-3 gap-sm pt-sm border-t border-light-outline-variant/40 text-center">
            <div className="flex flex-col">
              <span className="font-headline text-title-lg text-light-primary">
                {activeProgress.completedStories.length}/{TOTAL_STORIES}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">Дууссан эх</span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-lg text-amber-600">
                {gamification.stars}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">Од</span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-lg text-success">
                {gamification.earnedMedalCount}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">Медаль</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-sm">
            <button
              type="button"
              onClick={() => navigate('levels')}
              className="flex-1 inline-flex items-center justify-center gap-xs bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary rounded px-md py-sm font-label text-label-md cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                menu_book
              </span>
              <span>Хичээл рүү орох</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('class-progress')}
              className="inline-flex items-center justify-center gap-xs bg-light-surface-container-lowest hover:bg-light-surface-container border border-light-outline-variant text-light-on-surface rounded px-md py-sm font-label text-label-md cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-title-md text-amber-500" aria-hidden="true">
                leaderboard
              </span>
              <span>Ангийн явц</span>
            </button>
          </div>
        </div>
      )}

      {/* Student Auth Form */}
      {role === 'student' && !activeStudent && (
        <div className="flex flex-col gap-md">
          <div className="flex items-center justify-between gap-sm">
            <h2 className="font-title text-title-lg text-light-on-surface">
              {studentMode === 'register' ? 'Сурагчийн шинэ бүртгэл' : 'Сурагчаар нэвтрэх'}
            </h2>
            <div className="inline-flex p-0.5 bg-light-surface-container-low rounded border border-light-outline-variant/50">
              <button
                type="button"
                onClick={() => {
                  setStudentMode('register');
                  setStudentError('');
                }}
                className={
                  studentMode === 'register'
                    ? 'px-sm py-xs rounded-sm bg-light-surface-container-lowest text-light-primary shadow-sm font-label text-label-sm cursor-pointer'
                    : 'px-sm py-xs rounded-sm text-light-on-surface-variant font-label text-label-sm cursor-pointer'
                }
              >
                Бүртгүүлэх
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudentMode('login');
                  setStudentError('');
                }}
                className={
                  studentMode === 'login'
                    ? 'px-sm py-xs rounded-sm bg-light-surface-container-lowest text-light-primary shadow-sm font-label text-label-sm cursor-pointer'
                    : 'px-sm py-xs rounded-sm text-light-on-surface-variant font-label text-label-sm cursor-pointer'
                }
              >
                Нэвтрэх
              </button>
            </div>
          </div>

          <p className="font-body text-body-sm text-light-on-surface-variant">
            {studentMode === 'register'
              ? 'Багшийн өгсөн ангийн кодыг оруулаад өөрийн нэвтрэх нэр, нууц үгээ зохиож элсээрэй.'
              : 'Ангийн код болон өөрийн үүсгэсэн нэвтрэх нэр, нууц үгээрээ орно уу.'}
          </p>

          <form onSubmit={(e) => void handleStudentSubmit(e)} className="flex flex-col gap-sm">
            <div className="flex flex-col gap-xs">
              <label htmlFor="auth-class-code" className="font-label text-label-md text-light-on-surface">
                Ангийн код
              </label>
              <input
                id="auth-class-code"
                type="text"
                required
                value={classCode}
                onChange={(e) => setClassCode(e.target.value.toUpperCase())}
                placeholder="Жишээ: MN-4A26"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-md uppercase tracking-wider px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              />
            </div>

            {studentMode === 'register' && (
              <div className="flex flex-col gap-xs">
                <label htmlFor="auth-display-name" className="font-label text-label-md text-light-on-surface">
                  Сурагчийн нэр
                </label>
                <input
                  id="auth-display-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Жишээ: Бат-Эрдэнэ"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
              <div className="flex flex-col gap-xs">
                <label htmlFor="auth-username" className="font-label text-label-md text-light-on-surface">
                  Нэвтрэх нэр
                </label>
                <input
                  id="auth-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Жишээ: bat2026"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                />
              </div>
              <div className="flex flex-col gap-xs">
                <label htmlFor="auth-password" className="font-label text-label-md text-light-on-surface">
                  Нууц үг
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={4}
                  autoComplete={studentMode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="4+ тэмдэгт"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                />
              </div>
            </div>

            {studentError && (
              <div className="p-sm rounded bg-light-error-container text-light-on-error-container font-body text-body-sm">
                {studentError}
              </div>
            )}

            <button
              type="submit"
              disabled={studentBusy}
              className="mt-xs w-full inline-flex items-center justify-center gap-xs bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary rounded px-lg py-sm font-label text-label-lg cursor-pointer transition-colors disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {studentMode === 'register' ? 'person_add' : 'login'}
              </span>
              <span>
                {studentBusy
                  ? 'Түр хүлээнэ үү...'
                  : studentMode === 'register'
                  ? 'Бүртгүүлж ангид орох'
                  : 'Нэвтрэх'}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* Active Teacher Card */}
      {role === 'teacher' && isTeacherLoggedIn && teacherSchool && (
        <div className="p-md rounded bg-light-surface-container-low border border-light-outline-variant/60 flex flex-col gap-md">
          <div className="flex items-start justify-between gap-sm">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-success">Нэвтэрсэн багш</span>
              <h3 className="font-headline text-headline-md text-light-on-surface">
                {teacherSchool.schoolName}
              </h3>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {teacherSchool.teacherName} · {teacherSchool.aimag}
              </span>
            </div>
            <button
              type="button"
              onClick={logoutTeacher}
              className="px-sm py-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface font-label text-label-sm cursor-pointer"
            >
              Гарах
            </button>
          </div>

          <div className="flex items-center justify-between gap-sm p-sm rounded bg-light-surface-container-lowest border border-light-outline-variant/50">
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant">Сургуулийн код</span>
              <span className="font-mono text-title-md text-light-primary">{teacherSchool.schoolCode}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(teacherSchool.schoolCode)}
              className="px-sm py-xs rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm cursor-pointer"
            >
              {copiedCode === teacherSchool.schoolCode ? 'Хуулагдлаа' : 'Хуулах'}
            </button>
          </div>

          <div className="flex flex-wrap gap-sm">
            <button
              type="button"
              onClick={() => navigate('teacher-dashboard')}
              className="flex-1 inline-flex items-center justify-center gap-xs bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary rounded px-md py-sm font-label text-label-md cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                dashboard
              </span>
              <span>Багшийн самбар / Анги үүсгэх</span>
            </button>
          </div>
        </div>
      )}

      {/* Teacher Auth Form */}
      {role === 'teacher' && !isTeacherLoggedIn && (
        <div className="flex flex-col gap-md">
          <div className="flex items-center justify-between gap-sm">
            <h2 className="font-title text-title-lg text-light-on-surface">
              {teacherMode === 'register' ? 'Сургуулиар бүртгүүлэх' : 'Сургуулиар нэвтрэх'}
            </h2>
            <div className="inline-flex p-0.5 bg-light-surface-container-low rounded border border-light-outline-variant/50">
              <button
                type="button"
                onClick={() => {
                  setTeacherMode('register');
                  setTeacherError('');
                }}
                className={
                  teacherMode === 'register'
                    ? 'px-sm py-xs rounded-sm bg-light-surface-container-lowest text-light-primary shadow-sm font-label text-label-sm cursor-pointer'
                    : 'px-sm py-xs rounded-sm text-light-on-surface-variant font-label text-label-sm cursor-pointer'
                }
              >
                Шинэ
              </button>
              <button
                type="button"
                onClick={() => {
                  setTeacherMode('login');
                  setTeacherError('');
                }}
                className={
                  teacherMode === 'login'
                    ? 'px-sm py-xs rounded-sm bg-light-surface-container-lowest text-light-primary shadow-sm font-label text-label-sm cursor-pointer'
                    : 'px-sm py-xs rounded-sm text-light-on-surface-variant font-label text-label-sm cursor-pointer'
                }
              >
                Нэвтрэх
              </button>
            </div>
          </div>

          {teacherMode === 'register' ? (
            <form onSubmit={(e) => void handleTeacherRegister(e)} className="flex flex-col gap-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                <div className="flex flex-col gap-xs">
                  <label htmlFor="auth-aimag" className="font-label text-label-md text-light-on-surface">
                    Аймаг / Хот
                  </label>
                  <input
                    id="auth-aimag"
                    type="text"
                    list="auth-aimag-options"
                    required
                    value={aimag}
                    onChange={(e) => setAimag(e.target.value)}
                    placeholder="Улаанбаатар"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  />
                  <datalist id="auth-aimag-options">
                    {AIMAG_OPTIONS.map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                </div>
                <div className="flex flex-col gap-xs">
                  <label htmlFor="auth-soum" className="font-label text-label-md text-light-on-surface">
                    Сум / Дүүрэг
                  </label>
                  <input
                    id="auth-soum"
                    type="text"
                    required
                    value={soum}
                    onChange={(e) => setSoum(e.target.value)}
                    placeholder="Сүхбаатар"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                <div className="flex flex-col gap-xs">
                  <label htmlFor="auth-school-name" className="font-label text-label-md text-light-on-surface">
                    Сургуулийн нэр
                  </label>
                  <input
                    id="auth-school-name"
                    type="text"
                    required
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="1-р сургууль"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  />
                </div>
                <div className="flex flex-col gap-xs">
                  <label htmlFor="auth-teacher-name" className="font-label text-label-md text-light-on-surface">
                    Багшийн нэр
                  </label>
                  <input
                    id="auth-teacher-name"
                    type="text"
                    required
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="Сарантуяа Д."
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-xs">
                <label htmlFor="auth-first-class" className="font-label text-label-md text-light-on-surface">
                  Эхний ангийн нэр <span className="font-body text-body-sm text-light-on-surface-variant">(заавал биш)</span>
                </label>
                <input
                  id="auth-first-class"
                  type="text"
                  value={firstClassName}
                  onChange={(e) => setFirstClassName(e.target.value)}
                  placeholder="Жишээ: 4А анги"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                />
              </div>

              {teacherError && (
                <div className="p-sm rounded bg-light-error-container text-light-on-error-container font-body text-body-sm">
                  {teacherError}
                </div>
              )}

              <button
                type="submit"
                disabled={teacherBusy}
                className="mt-xs w-full inline-flex items-center justify-center gap-xs bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary rounded px-lg py-sm font-label text-label-lg cursor-pointer transition-colors disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  domain_add
                </span>
                <span>{teacherBusy ? 'Бүртгэж байна...' : 'Бүртгүүлж анги үүсгэх'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleTeacherLogin} className="flex flex-col gap-sm">
              <div className="flex flex-col gap-xs">
                <label htmlFor="auth-login-school" className="font-label text-label-md text-light-on-surface">
                  Сургуулийн код эсвэл нэр
                </label>
                <input
                  id="auth-login-school"
                  type="text"
                  required
                  value={loginSchoolQuery}
                  onChange={(e) => setLoginSchoolQuery(e.target.value)}
                  placeholder="Жишээ: SCH-2026"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                />
              </div>
              <div className="flex flex-col gap-xs">
                <label htmlFor="auth-login-teacher" className="font-label text-label-md text-light-on-surface">
                  Багшийн нэр
                </label>
                <input
                  id="auth-login-teacher"
                  type="text"
                  required
                  value={loginTeacherName}
                  onChange={(e) => setLoginTeacherName(e.target.value)}
                  placeholder="Жишээ: Сарантуяа Д."
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md px-md py-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                />
              </div>

              {teacherError && (
                <div className="p-sm rounded bg-light-error-container text-light-on-error-container font-body text-body-sm">
                  {teacherError}
                </div>
              )}

              <button
                type="submit"
                className="mt-xs w-full inline-flex items-center justify-center gap-xs bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary rounded px-lg py-sm font-label text-label-lg cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  login
                </span>
                <span>Сургуулиар нэвтрэх</span>
              </button>
            </form>
          )}

          {!firebaseUser && (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full inline-flex items-center justify-center gap-xs py-xs px-md rounded border border-light-outline-variant/60 bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface-variant font-label text-label-sm cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-body-md text-light-primary" aria-hidden="true">
                cloud_sync
              </span>
              <span>Үүлэн хадгалалт холбох (Google)</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
