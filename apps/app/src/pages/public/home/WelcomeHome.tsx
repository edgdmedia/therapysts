import type { HomeProps } from './types';
import { BookButton, HomeFooter, HomeHeader, ReviewsSection, VisitSection, serviceFee, serviceFormatsLabel, teamOf, therapistName, therapistSpecialty, initialsOf } from './shared';

export function WelcomeHome(props: HomeProps) {
  const { tenant, therapist, interactive = false, signedIn = false, primaryColor, practiceName, services = [], reviews } = props;
  const headline = tenant?.welcomeTitle || therapist?.tagline || tenant?.tagline || practiceName;
  const sub = tenant?.tagline && tenant?.welcomeTitle ? tenant.tagline : therapist?.welcomeMessage || tenant?.welcomeMessage || null;
  const team = teamOf(props);
  return (
    <div className="min-h-screen bg-[var(--desk-surface)] flex flex-col font-sans">
      <HomeHeader tenant={tenant} practiceName={practiceName} primaryColor={primaryColor} signedIn={signedIn} />
      <main className="flex-1">
        <section className="px-4 py-12 md:py-20 md:px-10 text-center">
          <div className="max-w-[760px] mx-auto flex flex-col items-center gap-4">
            <p className="m-0 text-[12px] font-black tracking-[0.22em] uppercase" style={{ color: primaryColor }}>{tenant?.category || therapist?.specialty || practiceName}</p>
            <h1 className="m-0 text-[32px] md:text-[52px] leading-[1.08] font-[800] tracking-[-0.035em] text-[var(--desk-text)]">{headline}</h1>
            {sub ? <p className="m-0 text-[15px] md:text-[17px] leading-[1.65] text-[var(--desk-text-muted)] max-w-[600px]">{sub}</p> : null}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <BookButton interactive={interactive} color={primaryColor}>Book a session</BookButton>
              <button type="button" disabled={!interactive} onClick={() => document.getElementById('therapists')?.scrollIntoView?.({ behavior: 'smooth' })} className="h-[48px] px-7 rounded-[16px] bg-white border border-[var(--desk-pine-200)] text-[14px] font-[700] cursor-pointer disabled:opacity-60" style={{ color: primaryColor }}>Meet the therapists</button>
            </div>
          </div>
        </section>

        {services.length ? (
          <section aria-label="Sessions and fees" className="px-4 pb-12 md:px-10">
            <div className="max-w-[1100px] mx-auto">
              <h2 className="m-0 mb-5 text-[22px] font-[800] text-[var(--desk-text)]">Sessions and fees</h2>
              <ul className="list-none m-0 p-0 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {services.map((s) => (
                  <li key={s.id} className="bg-white border border-[var(--desk-border)] rounded-[20px] p-5 flex flex-col gap-2">
                    <h3 className="m-0 text-[17px] font-bold text-[var(--desk-text)]">{s.title}</h3>
                    {s.description ? <p className="m-0 text-[13.5px] text-[var(--desk-text-muted)]">{s.description}</p> : null}
                    <p className="m-0 text-[13px] text-[var(--desk-text-body)]">{s.durationMinutes} minutes{serviceFormatsLabel(s) ? ` · ${serviceFormatsLabel(s)}` : ''}</p>
                    <p className="m-0 mt-auto pt-2 text-[16px] font-extrabold" style={{ color: primaryColor }}>{serviceFee(s, tenant?.currency)}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        {team.length ? (
          <section id="therapists" aria-label="Therapists" className="px-4 pb-12 md:px-10">
            <div className="max-w-[1100px] mx-auto">
              <h2 className="m-0 mb-5 text-[22px] font-[800] text-[var(--desk-text)]">Meet the therapists</h2>
              <ul className="list-none m-0 p-0 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {team.map((t) => {
                  const name = therapistName(t);
                  return (
                    <li key={t.profileId} className="bg-white border border-[var(--desk-border)] rounded-[20px] p-5 flex flex-col gap-2">
                      {t.avatarUrl ? <img src={t.avatarUrl} alt="" className="h-[64px] w-[64px] rounded-full object-cover" /> : <span aria-hidden className="h-[64px] w-[64px] rounded-full flex items-center justify-center font-extrabold text-white" style={{ backgroundColor: primaryColor }}>{initialsOf(name)}</span>}
                      <h3 className="m-0 text-[17px] font-bold text-[var(--desk-text)]">{name}</h3>
                      {therapistSpecialty(t) ? <p className="m-0 text-[13.5px] text-[var(--desk-text-muted)]">{therapistSpecialty(t)}</p> : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        ) : null}

        <ReviewsSection reviews={reviews} primaryColor={primaryColor} />
        <VisitSection tenant={tenant} primaryColor={primaryColor} />
        <section className="px-4 py-12 md:px-10 bg-white text-center border-t border-[var(--desk-border)]">
          <div className="max-w-[700px] mx-auto flex flex-col items-center gap-4">
            <h2 className="m-0 text-[26px] font-[800] text-[var(--desk-text)]">Ready when you are</h2>
            <p className="m-0 text-[15px] text-[var(--desk-text-muted)]">Browse available sessions and pick a time that works for you.</p>
            <BookButton interactive={interactive} color={primaryColor}>Book a session</BookButton>
          </div>
        </section>
      </main>
      <HomeFooter practiceName={practiceName} />
    </div>
  );
}
