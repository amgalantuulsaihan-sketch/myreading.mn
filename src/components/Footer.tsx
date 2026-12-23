import { useApp } from '../context/AppContext';

export function Footer() {
  const { currentPage, navigate } = useApp();

  return (
    <footer className="w-full border-t border-light-outline-variant/50 bg-light-surface-container-lowest">
      <div className="max-w-5xl mx-auto px-lg py-lg flex flex-wrap items-center justify-between gap-md">
        <div className="flex items-center gap-sm">
          <span className="material-symbols-outlined text-title-md text-brand-blue" aria-hidden="true">
            menu_book
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            reading.mn — Англи хэлний уншлага, сонсгол ба цээж бичгийн платформ
          </span>
        </div>
        {currentPage !== 'home' && (
          <div className="flex flex-wrap items-center gap-md">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary cursor-pointer"
            >
              Нүүр хуудас
            </button>
            <button
              type="button"
              onClick={() => navigate('levels')}
              className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary cursor-pointer"
            >
              Түвшин ба Эхүүд
            </button>
            <button
              type="button"
              onClick={() => navigate('class-progress')}
              className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary cursor-pointer"
            >
              Ангийн явц
            </button>
          </div>
        )}
      </div>
    </footer>
  );
}
