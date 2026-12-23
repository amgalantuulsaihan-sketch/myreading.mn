import { AuthPanel } from '../components/AuthPanel';
import { Footer } from '../components/Footer';

export function HomePage() {
  const scrollToAuth = () => {
    const el = document.getElementById('auth-panel');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <>
      <main className="flex-1 w-full max-w-5xl mx-auto px-lg py-xl md:py-page-y flex flex-col gap-section">
        {/* Hero + Unified Login / Register */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
          <div className="lg:col-span-6 flex flex-col gap-lg">
            <div className="flex flex-col gap-sm">
              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
                Тууштай уншлага – Тасралтгүй хөгжил
              </h1>
              <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
                <strong className="text-light-on-surface">reading.mn</strong> нь багш, сурагчдад
                зориулсан <strong className="text-light-on-surface">Low A1, A1, Low A2</strong>{' '}
                түвшний 30 эхтэй сургалтын платформ.
              </p>
            </div>

            <figure className="w-full overflow-hidden rounded-md border border-light-outline-variant/40 bg-light-surface-container-lowest shadow-sm">
              <img
                src="/src/assets/images/mongolian_ger_reading_1797591038879.jpg"
                alt="Reading.mn англи хэлний уншлагын орчин"
                className="w-full h-60 sm:h-64 object-cover"
              />
            </figure>

            <div className="grid grid-cols-3 gap-md pt-sm border-t border-light-outline-variant/40">
              <div className="flex flex-col gap-0.5">
                <span className="font-headline text-headline-md text-light-primary">3 түвшин</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  30 сонирхолтой эх
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-headline text-headline-md text-light-on-surface">Флаш карт</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Аудио ба цээж бичиг
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-headline text-headline-md text-amber-600">Од · Цол</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Медальт урамшуулал
                </span>
              </div>
            </div>
          </div>

          <div id="auth-panel" className="lg:col-span-6 scroll-mt-24">
            <AuthPanel />
          </div>
        </section>

        {/* Платформын давуу тал */}
        <section
          id="advantages"
          className="scroll-mt-24 flex flex-col gap-lg pt-md border-t border-light-outline-variant/40"
        >
          <div className="flex flex-col gap-xs">
            <span className="font-label text-label-sm text-light-primary">Онцлог ба боломжууд</span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
              Платформын давуу тал
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
              Нэг дороос шинэ үг цээжилж, сонсох, унших, ойлгох, бичих чадвараа цогцоор нь
              хөгжүүлэхэд зориулсан хялбар шийдэл.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md">
            <article className="bg-light-surface-container-lowest rounded-md p-card-pad border border-light-outline-variant/40 shadow-sm flex flex-col gap-sm">
              <div className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  layers
                </span>
              </div>
              <h3 className="font-title text-title-md text-light-on-surface">
                3 түвшин · 30 эх
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Low A1, A1, Low A2 түвшин тус бүр 10 эхтэй бөгөөд шат дараатай ахина.
              </p>
            </article>

            <article className="bg-light-surface-container-lowest rounded-md p-card-pad border border-light-outline-variant/40 shadow-sm flex flex-col gap-sm">
              <div className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  style
                </span>
              </div>
              <h3 className="font-title text-title-md text-light-on-surface">
                Эргэдэг флаш карт
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Уншихаас өмнө хэрэгтэй үгсийг сонсож, эргүүлэн монгол орчуулгыг нь тогтооно.
              </p>
            </article>

            <article className="bg-light-surface-container-lowest rounded-md p-card-pad border border-light-outline-variant/40 shadow-sm flex flex-col gap-sm">
              <div className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  hearing
                </span>
              </div>
              <h3 className="font-title text-title-md text-light-on-surface">
                Аудио ба цээж бичиг
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Эхийг удаан ба хэвийн хурдаар сонсож, ойлголтын тест болон цээж бичгээр бататгана.
              </p>
            </article>

            <article className="bg-light-surface-container-lowest rounded-md p-card-pad border border-light-outline-variant/40 shadow-sm flex flex-col gap-sm">
              <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  emoji_events
                </span>
              </div>
              <h3 className="font-title text-title-md text-light-on-surface">
                Од, медаль ба цол
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Гүйцэтгэл бүрээр урамшууллын од, медаль, цол цуглуулж идэвхээ хадгална.
              </p>
            </article>
          </div>
        </section>

        {/* Сургалтын ач холбогдол */}
        <section
          id="importance"
          className="scroll-mt-24 flex flex-col gap-lg pt-md border-t border-light-outline-variant/40"
        >
          <div className="flex flex-col gap-xs">
            <span className="font-label text-label-sm text-light-primary">Яагаад чухал вэ?</span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
              Платформын ач холбогдол
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
              Өдөр бүр богино хугацаанд тууштай уншиж, сонсох нь англи хэлний үгийн сан болон өөртөө
              итгэлтэй харилцах чадварыг тогтвортой сайжруулдаг.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
            <article className="bg-light-surface-container-lowest rounded-md p-card-pad border border-light-outline-variant/40 shadow-sm flex flex-col gap-sm">
              <span className="font-label text-label-sm text-light-primary">01 · Сурагчдад</span>
              <h3 className="font-title text-title-md text-light-on-surface">
                Айдасгүй, бие даан суралцах
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Шинэ үгсээ урьдчилан мэдэж аваад өөрийн хурдаар давтах тул уншиж ойлгох чадвар
                хурдан ахиж, зөв дуудлага ба зөв бичих дадал сууна.
              </p>
            </article>

            <article className="bg-light-surface-container-lowest rounded-md p-card-pad border border-light-outline-variant/40 shadow-sm flex flex-col gap-sm">
              <span className="font-label text-label-sm text-light-primary">02 · Багш нарт</span>
              <h3 className="font-title text-title-md text-light-on-surface">
                Явцыг хялбар, бодитой хянах
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Анги бүрийн сурагчдын уншсан эх, тестийн дүн, цээж бичгийн алдааг нэг самбараас
                харж, сурагч бүрт тохирсон дэмжлэг үзүүлэхэд цаг хэмнэнэ.
              </p>
            </article>

            <article className="bg-light-surface-container-lowest rounded-md p-card-pad border border-light-outline-variant/40 shadow-sm flex flex-col gap-sm">
              <span className="font-label text-label-sm text-light-primary">03 · Анги хамт олонд</span>
              <h3 className="font-title text-title-md text-light-on-surface">
                Эерэг өрсөлдөөн ба урамшуулал
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Сурагчид ангийн найзуудынхаа ахиц, од, медаль, цолыг хамтдаа харснаар бие биеэсээ
                урам авч, тууштай унших зуршил бүрдэнэ.
              </p>
            </article>
          </div>
        </section>

        {/* Хэрхэн бүртгүүлэх вэ? */}
        <section
          id="how-to-register"
          className="scroll-mt-24 flex flex-col gap-lg pt-md border-t border-light-outline-variant/40"
        >
          <div className="flex flex-wrap items-end justify-between gap-md">
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-sm text-light-primary">Алхам алхмаар</span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                Хэрхэн бүртгүүлэх вэ?
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
                Багш эхлээд сургууль, ангиа үүсгэнэ. Дараа нь сурагчид ангийн кодоор бүртгүүлж шууд
                хичээлээ эхлүүлнэ.
              </p>
            </div>
            <button
              type="button"
              onClick={scrollToAuth}
              className="inline-flex items-center gap-xs px-md py-sm rounded bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary font-label text-label-md cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_upward
              </span>
              <span>Бүртгүүлэх хэсэг рүү очих</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
            <article className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl border border-light-outline-variant/40 shadow-sm flex flex-col gap-md">
              <div className="flex items-center gap-sm">
                <span className="w-9 h-9 rounded-full bg-light-surface-container-low text-light-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    school
                  </span>
                </span>
                <h3 className="font-headline text-headline-md text-light-on-surface">
                  Багш бүртгүүлэх дараалал
                </h3>
              </div>
              <ol className="flex flex-col gap-sm">
                <li className="flex items-start gap-sm">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-brand-blue text-light-on-primary font-label text-label-sm flex items-center justify-center">
                    1
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Дээрх нэвтрэх хэсгээс <strong className="text-light-on-surface">Багш</strong>{' '}
                    табыг сонгож <strong className="text-light-on-surface">Шинэ</strong> дээр дарна.
                  </span>
                </li>
                <li className="flex items-start gap-sm">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-brand-blue text-light-on-primary font-label text-label-sm flex items-center justify-center">
                    2
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Аймаг/хот, сум/дүүрэг, сургуулийн нэр, өөрийн нэрээ оруулж сургуулиа бүртгүүлнэ.
                  </span>
                </li>
                <li className="flex items-start gap-sm">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-brand-blue text-light-on-primary font-label text-label-sm flex items-center justify-center">
                    3
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Анги үүсгээд автоматаар үүссэн <strong className="text-light-on-surface">ангийн кодыг</strong>{' '}
                    хуулж сурагчдадаа өгнө.
                  </span>
                </li>
                <li className="flex items-start gap-sm">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-brand-blue text-light-on-primary font-label text-label-sm flex items-center justify-center">
                    4
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Багшийн самбараас ангийнхаа сурагчдын од, медаль, цээж бичгийн дүнг хянана.
                  </span>
                </li>
              </ol>
            </article>

            <article className="bg-light-surface-container-lowest rounded-md p-card-pad md:p-xl border border-light-outline-variant/40 shadow-sm flex flex-col gap-md">
              <div className="flex items-center gap-sm">
                <span className="w-9 h-9 rounded-full bg-emerald-50 text-success flex items-center justify-center">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    person
                  </span>
                </span>
                <h3 className="font-headline text-headline-md text-light-on-surface">
                  Сурагч бүртгүүлэх дараалал
                </h3>
              </div>
              <ol className="flex flex-col gap-sm">
                <li className="flex items-start gap-sm">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-success text-on-success font-label text-label-sm flex items-center justify-center">
                    1
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Дээрх нэвтрэх хэсгээс <strong className="text-light-on-surface">Сурагч</strong>{' '}
                    табыг сонгож <strong className="text-light-on-surface">Бүртгүүлэх</strong> хэсэгт
                    орно.
                  </span>
                </li>
                <li className="flex items-start gap-sm">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-success text-on-success font-label text-label-sm flex items-center justify-center">
                    2
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Багшийн өгсөн <strong className="text-light-on-surface">ангийн кодыг</strong>{' '}
                    оруулна (жишээ нь: <span className="font-mono text-light-primary">MN-4A26</span>).
                  </span>
                </li>
                <li className="flex items-start gap-sm">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-success text-on-success font-label text-label-sm flex items-center justify-center">
                    3
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Өөрийн нэр болон санаж явах нэвтрэх нэр, нууц үгээ (4+ тэмдэгт) зохиож бүртгүүлнэ.
                  </span>
                </li>
                <li className="flex items-start gap-sm">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-success text-on-success font-label text-label-sm flex items-center justify-center">
                    4
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Дараа нь дахин орохдоо ангийн код, нэвтрэх нэр, нууц үгээрээ шууд нэвтэрнэ.
                  </span>
                </li>
              </ol>
            </article>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
