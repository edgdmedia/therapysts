import type { HomeProps } from './types';
import { BookButton, HomeFooter, HomeHeader, ReviewsSection, serviceFee, teamOf, therapistName, therapistSpecialty, initialsOf } from './shared';

export function StoryHome(props: HomeProps) {
  const { tenant, therapist, interactive = false, signedIn = false, primaryColor, practiceName, services = [], reviews } = props;
  const team = teamOf(props);
  const headline = tenant?.welcomeTitle || tenant?.tagline || therapist?.tagline || practiceName;
  const quote = tenant?.welcomeMessage || therapist?.welcomeMessage || null;
  const heroUrl = tenant?.homeHeroImageUrl || null;
  const founder = therapist ? (therapist.displayName || `${therapist.firstName} ${therapist.lastName}`) : practiceName;
  const visit = [tenant?.address, tenant?.city, tenant?.publicEmail, tenant?.publicPhone].filter(Boolean) as string[];

  return (
    <div className="min-h-screen bg-[var(--desk-surface)] flex flex-col font-sans">
      <HomeHeader tenant={tenant} practiceName={practiceName} primaryColor={primaryColor} signedIn={signedIn} />
      <main className="flex-1">
        <section className="relative px-4 py-16 md:py-28 md:px-10 text-center text-white overflow-hidden" style={{ backgroundColor: primaryColor }}>
          {heroUrl ? <img src={heroUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
          <div className="relative max-w-[820px] mx-auto flex flex-col items-center gap-4">
            <p className="m-0 text-[12px] font-black tracking-[0.22em] uppercase opacity-90">{practiceName}</p>
            <h1 className="m-0 text-[32px] md:text-[52px] leading-[1.08] font-[800] tracking-[-0.03em]">{headline}</h1>
            {tenant?.tagline && tenant.welcomeTitle ? <p className="m-0 text-[16px] opacity-95">{tenant.tagline}</p> : null}
            <div className="pt-2"><BookButton interactive={interactive} color={primaryColor}>Book a session</BookButton></div>
          </div>
        </section>

        {quote ? (
          <section aria-label="Our story" className="px-4 py-12 md:px-10 bg-white">
            <figure className="max-w-[760px] mx-auto m-0 text-center">
              <blockquote className="m-0 text-[20px] md:text-[26px] leading-[1.5] font-[700] text-[var(--desk-text)]">“{quote}”</blockquote>
              <figcaption className="mt-3 text-[13.5px] text-[var(--desk-text-muted)]">{founder}</figcaption>
            </figure>
          </section>
        ) : null}

        {services.length ? (
          <section aria-label="Sessions and fees" className="px-4 pb-12 md:px-10">
            <div className="max-w-[1100px] mx-auto">
              <h2 className="m-0 mb-5 text-[22px] font-[800] text-[var(--desk-text)]">Sessions and fees</h2>
              <ul className="list-none m-0 p-0 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {services.map((s) => (
                  <li key={s.id} className="border-t-2 pt-4" style={{ borderTopColor: primaryColor }}>
                    <h3 className="m-0 text-[16px] font-bold text-[var(--desk-text)]">{s.title}</h3>
                    {s.description ? <p className="m-0 text-[13.5px] text-[var(--desk-text-muted)]">{s.description}</p> : null}
                    <p className="m-0 text-[13px] text-[var(--desk-text-body)]">{s.durationMinutes} minutes · <span className="font-bold" style={{ color: primaryColor }}>{serviceFee(s, tenant?.currency)}</span></p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        {team.length ? (
          <section aria-label="Therapists" className="px-4 pb-12 md:px-10">
            <div className="max-w-[1100px] mx-auto">
              <h2 className="m-0 mb-5 text-[22px] font-[800] text-[var(--desk-text)]">The people behind the practice</h2>
              <ul className="list-none m-0 p-0 grid gap-5 grid-cols-2 lg:grid-cols-4">
                {team.map((t) => {
                  const name = therapistName(t);
                  return (
                    <li key={t.profileId} className="flex flex-col items-center text-center gap-2">
                      {t.avatarUrl ? <img src={t.avatarUrl} alt="" className="h-[140px] w-[140px] rounded-[24px] object-cover" /> : <span aria-hidden className="h-[140px] w-[140px] rounded-[24px] flex items-center justify-center text-[40px] font-extrabold text-white" style={{ backgroundColor: primaryColor }}>{initialsOf(name)}</span>}
                      <h3 className="m-0 text-[15px] font-bold text-[var(--desk-text)]">{name}</h3>
                      {therapistSpecialty(t) ? <p className="m-0 text-[13px] text-[var(--desk-text-muted)]">{therapistSpecialty(t)}</p> : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        ) : null}

        <ReviewsSection reviews={reviews} primaryColor={primaryColor} />

        <section className="px-4 py-12 md:px-10 text-white text-center" style={{ backgroundColor: '#101820' }}>
          <div className="max-w-[760px] mx-auto flex flex-col items-center gap-3">
            <h2 className="m-0 text-[26px] font-[800]">Visit us</h2>
            {visit.length ? <p className="m-0 text-[15px] opacity-90">{visit.join(' · ')}</p> : null}
            <div className="pt-2"><BookButton interactive={interactive} color={primaryColor}>Book a session</BookButton></div>
          </div>
        </section>
      </main>
      <HomeFooter practiceName={practiceName} />
    </div>
  );
}
