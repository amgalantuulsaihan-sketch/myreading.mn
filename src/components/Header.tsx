import { useApp } from '../context/AppContext';
import { computeGamification } from '../utils/gamification';

const INFO_NAV: { id: string; label: string }[] = [
  { id: 'advantages', label: 'Давуу тал' },
  { id: 'importance', label: 'Ач холбогдол' },
  { id: 'how-to-register', label: 'Хэрхэн бүртгүүлэх' },
];

export function Header() {
  const {
    currentPage,
    navigate,
    activeStudent,
    activeProgress,
    teacherSchool,
    logoutStudent,
    logoutTeacher,
    authReady,
    firebaseUser,
    authBusy,
    authError,
    signOutGoogle,
  } = useApp();

  const isTeacherLoggedIn = Boolean(teacherSchool?.loggedIn && teacherSchool?.schoolName);
  const gamification = activeStudent ? computeGamification(activeProgress) : null;

  function scrollToSection(sectionId: string) {
    const doScroll = () => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    if (currentPage !== 'home') {
      navigate('home');
      window.setTimeout(doScroll, 80);
    } else {
      doScroll();
    }
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-light-outline-variant/50 bg-light-surface-container-lowest/95 backdrop-blur">
      <div className="max-w-5xl mx-auto px-lg py-md flex flex-wrap items-center justify-between gap-md">
        <button
          type="button"
          onClick={() => {
            if (currentPage !== 'home') {
              navigate('home');
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          aria-current={currentPage === 'home' ? 'page' : undefined}
          className="flex items-center gap-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-lg text-brand-blue" aria-hidden="true">
            menu_book
          </span>
          <span className="font-title text-title-md text-light-on-surface">reading.mn</span>
        </button>

        <nav aria-label="Үндсэн цэс" className="flex flex-wrap items-center gap-xs sm:gap-sm">
          {INFO_NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              className="px-md py-xs rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-primary transition-colors cursor-pointer"
            >
              <span className="font-label text-label-sm whitespace-nowrap">{item.label}</span>
            </button>
          ))}

          {activeStudent && gamification && (
            <div className="flex items-center gap-xs pl-xs border-l border-light-outline-variant/50">
              <button
                type="button"
                onClick={() => navigate('levels')}
                title={`${activeStudent.name} · ${gamification.rank.title}`}
                className="inline-flex items-center gap-xs px-sm py-xs rounded bg-amber-50 border border-amber-200 text-amber-800 cursor-pointer hover:bg-amber-100 transition-colors"
              >
                <span className="material-symbols-outlined text-body-md text-amber-500" aria-hidden="true">
                  star
                </span>
                <span className="font-mono text-label-sm">{gamification.stars}</span>
                <span className="font-label text-label-sm hidden sm:inline max-w-[110px] truncate">
                  {activeStudent.name}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  logoutStudent();
                  navigate('home');
                }}
                title="Сурагчаас гарах"
                className="inline-flex items-center gap-xs px-sm py-xs rounded border border-light-outline-variant/60 bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface-variant transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  logout
                </span>
                <span className="font-label text-label-sm hidden sm:inline">Гарах</span>
              </button>
            </div>
          )}

          {!activeStudent && isTeacherLoggedIn && teacherSchool && (
            <div className="flex items-center gap-xs pl-xs border-l border-light-outline-variant/50">
              <button
                type="button"
                onClick={() => navigate('teacher-dashboard')}
                className="inline-flex items-center gap-xs px-sm py-xs rounded bg-light-surface-container-low border border-light-outline-variant/60 text-light-primary cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  school
                </span>
                <span className="font-label text-label-sm max-w-[130px] truncate">
                  {teacherSchool.teacherName}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  logoutTeacher();
                  navigate('home');
                }}
                title="Багшаас гарах"
                className="inline-flex items-center gap-xs px-sm py-xs rounded border border-light-outline-variant/60 bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface-variant transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  logout
                </span>
                <span className="font-label text-label-sm hidden sm:inline">Гарах</span>
              </button>
            </div>
          )}

          {authReady && firebaseUser && (
            <button
              type="button"
              onClick={() => void signOutGoogle()}
              disabled={authBusy}
              title={firebaseUser.email || 'Google бүртгэлээс гарах'}
              className="inline-flex items-center gap-xs px-sm py-xs rounded border border-light-outline-variant/60 bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface-variant transition-colors cursor-pointer disabled:opacity-60"
            >
              <span className="w-5 h-5 rounded-full bg-brand-blue text-light-on-primary font-label text-label-sm flex items-center justify-center shrink-0">
                {(firebaseUser.displayName || firebaseUser.email || 'G')[0].toUpperCase()}
              </span>
              <span className="font-label text-label-sm hidden md:inline">Cloud</span>
            </button>
          )}
        </nav>
      </div>
      {authError && (
        <div className="max-w-5xl mx-auto px-lg pb-sm">
          <div className="px-md py-xs rounded bg-light-error-container text-light-on-error-container font-body text-body-sm">
            {authError}
          </div>
        </div>
      )}
    </header>
  );
}
