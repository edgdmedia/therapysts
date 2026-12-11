import { PracticeLogo } from '../../../components/public/PracticeLogo';
import type { HomeProps } from './types';
import { BookLinkButton, HomeFooter, ReviewsSection, serviceFee, serviceFormatsLabel, teamOf, therapistBookHref, therapistName, visitLines } from './shared';

export function MenuHome(props: HomeProps) {
  const { tenant, therapist, interactive = false, signedIn = false, primaryColor, practiceName, services = [], reviews } = props;
  const team = teamOf(props);
  const about = tenant?.welcomeMessage || therapist?.welcomeMessage || null;
  const formats = (tenant?.formats ?? []).map((f) => (f === 'IN_PERSON' ? 'in person' : 'online')).join(' & ');
  const contact = [tenant?.address, tenant?.city, tenant?.publicEmail, tenant?.publicPhone, formats || null].filter(Boolean) as string[];

  return (
    <div className="min-h-screen bg-[var(--desk-surface)] flex flex-col font-sans">
      <header className="px-4 md:px-10 py-8 text-white" style={{ backgroundColor: primaryColor }}>
        <div className="max-w-[1100px] mx-auto flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <PracticeLogo name={practiceName || 'Therapysts'} logoUrl={tenant?.logoUrl} size={44} color={primaryColor} />
            <div className="min-w-0">
              <h1 className="m-0 text-[24px] md:text-[32px] font-[800] tracking-[-0.02em] truncate">{practiceName}</h1>
              <p className="m-0 text-[14px] opacity-90">{tenant?.tagline || tenant?.category || therapist?.specialty || ''}</p>
            </div>
          </div>
          <a href={signedIn ? '/portal' : '/login'} className="h-[40px] px-4 rounded-[12px] bg-white text-[13px] font-bold flex items-center shrink-0" style={{ color: primaryColor }}>{signedIn ? 'My sessions' : 'Log in'}</a>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 md:px-10">
        <div className="max-w-[1100px] mx-auto grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
          <div className="flex flex-col gap-8">
            {services.length ? (
              <section aria-label="Sessions and fees">
                <h2 className="m-0 mb-4 text-[22px] font-[800] text-[var(--desk-text)]">Sessions and fees</h2>
                <ul className="list-none m-0 p-0 flex flex-col divide-y divide-[var(--desk-border)] border border-[var(--desk-border)] rounded-[20px] bg-white overflow-hidden">
                  {services.map((s) => (
                    <li key={s.id} className="p-5 flex flex-col gap-1.5 md:flex-row md:items-center md:gap-4">
                      <div className="flex-1 min-w-0">
                        <h3 className="m-0 text-[16px] font-bold text-[var(--desk-text)]">{s.title}</h3>
                        {s.description ? <p className="m-0 text-[13.5px] text-[var(--desk-text-muted)]">{s.description}</p> : null}
                        <p className="m-0 text-[13px] text-[var(--desk-text-body)]">{s.durationMinutes} minutes{serviceFormatsLabel(s) ? ` · ${serviceFormatsLabel(s)}` : ''}</p>
                      </div>
                      <span className="text-[16px] font-extrabold shrink-0" style={{ color: primaryColor }}>{serviceFee(s, tenant?.currency)}</span>
                      <BookLinkButton to="/book" interactive={interactive} className="h-[40px] px-5 rounded-full text-white font-bold text-[13px] flex items-center justify-center shrink-0 disabled:opacity-60" style={{ backgroundColor: primaryColor }}>Book</BookLinkButton>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {team.length ? (
              <section aria-label="Therapists">
                <h2 className="m-0 mb-3 text-[18px] font-[800] text-[var(--desk-text)]">Therapists</h2>
                <ul className="list-none m-0 p-0 flex flex-wrap gap-2">
                  {team.map((t) => (
                    <li key={t.profileId}>
                      <BookLinkButton to={therapistBookHref(t)} interactive={interactive} className="inline-flex h-[40px] px-4 rounded-full bg-white border border-[var(--desk-border)] text-[13.5px] font-bold text-[var(--desk-text)] items-center disabled:opacity-60">{therapistName(t)}</BookLinkButton>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          <aside className="flex flex-col gap-4">
            {about ? (
              <section aria-label="About" className="bg-white border border-[var(--desk-border)] rounded-[20px] p-5">
                <h2 className="m-0 mb-2 text-[15px] font-black tracking-[0.08em] uppercase text-[var(--desk-text)]">About</h2>
                <p className="m-0 text-[14px] leading-[1.65] text-[var(--desk-text-body)]">{about}</p>
              </section>
            ) : null}
            {(contact.length || visitLines(tenant).length) ? (
              <section aria-label="Where and when" className="bg-white border border-[var(--desk-border)] rounded-[20px] p-5">
                <h2 className="m-0 mb-2 text-[15px] font-black tracking-[0.08em] uppercase text-[var(--desk-text)]">Where and when</h2>
                <ul className="list-none m-0 p-0 flex flex-col gap-1.5">
                  {[...new Set([...visitLines(tenant), tenant?.publicEmail ?? '', tenant?.publicPhone ?? ''])].filter(Boolean).map((line) => (<li key={line} className="text-[14px] text-[var(--desk-text-body)]">{line}</li>))}
                </ul>
              </section>
            ) : null}
            <ReviewsSection reviews={reviews} primaryColor={primaryColor} />
          </aside>
        </div>
      </main>
      <HomeFooter practiceName={practiceName} />
    </div>
  );
}
