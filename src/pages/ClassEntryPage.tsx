import { AuthPanel } from '../components/AuthPanel';
import { Footer } from '../components/Footer';

export function ClassEntryPage() {
  return (
    <>
      <main className="flex-1 w-full max-w-5xl mx-auto px-lg py-xl md:py-page-y grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        <section className="lg:col-span-5 flex flex-col gap-md">
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
            Ангид элсэх ба Багшийн бүртгэл
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant">
            Багш сургуулиа бүртгүүлж ангийн код үүсгэнэ. Сурагчид уг ангийн кодоор нэвтрэх нэр,
            нууц үгээ зохиож ангидаа элсэнэ.
          </p>
          <figure className="w-full overflow-hidden rounded-md border border-light-outline-variant/40 bg-light-surface-container-lowest shadow-sm">
            <img
              src="/src/assets/images/mongolian_ger_reading_1797591038879.jpg"
              alt="Reading.mn уншлагын орчин"
              className="w-full h-56 object-cover"
            />
          </figure>
        </section>

        <section className="lg:col-span-7">
          <AuthPanel />
        </section>
      </main>
      <Footer />
    </>
  );
}
