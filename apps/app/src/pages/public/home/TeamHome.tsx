import { Link } from 'react-router-dom';
import type { HomeProps } from './types';
import { BookButton, BookLinkButton, HomeFooter, HomeHeader, ReviewsSection, VisitSection, formatSlotDate, formatSlotTime, serviceFee, teamOf, therapistBookHref, therapistHandle, therapistName, therapistSpecialty, initialsOf } from './shared';
import { offersService } from '../booking/team';

export function TeamHome(props: HomeProps) {
  const { tenant, therapist, slots, interactive = false, signedIn = false, primaryColor, practiceName, services = [], reviews } = props;
  const team = teamOf(props);
  const headline = tenant?.welcomeTitle || tenant?.tagline || therapist?.tagline || practiceName;
  const hasSlots = slots.length > 0;

  const nextFor = (profileId: string): string | null => {
    const mine = slots.filter((s) => s.providerProfileId).filter((s) => s.providerProfileId === profileId);
    if (!mine.length) return null;
    const first = [...mine].sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0]!;
    return `Next available: ${formatSlotDate(first.startsAt)} at ${formatSlotTime(first.startsAt)}`;
  };

  return (
    <div className="min-h-screen bg-[var(--desk-surface)] flex flex-col font-sans">
      <HomeHeader tenant={tenant} practiceName={practiceName} primaryColor={primaryColor} signedIn={signedIn} />
      <main className="flex-1">
        <section className="px-4 py-10 md:py-16 md:px-10">
          <div className="max-w-[1100px] mx-auto grid gap-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-start">
            <div className="flex flex-col gap-3">
              <p className="m-0 text-[12px] font-black tracking-[0.22em] uppercase" style={{ color: primaryColor }}>{tenant?.category || therapist?.specialty || 'Our team'}</p>
              <h1 className="m-0 text-[30px] md:text-[44px] leading-[1.1] font-[800] tracking-[-0.03em] text-[var(--desk-text)]">{headline}</h1>
              {tenant?.tagline && tenant.welcomeTitle ? <p className="m-0 text-[15px] text-[var(--desk-text-muted)]">{tenant.tagline}</p> : null}
              {hasSlots ? <p className="m-0 text-[14px] font-bold" style={{ color: primaryColor }}>Book with anyone available</p> : null}
              <div className="pt-2"><BookButton interactive={interactive} color={primaryColor}>Book a session</BookButton></div>
            </div>
            <div />
          </div>
        </section>

        {team.length ? (
          <section aria-label="Therapists" className="px-4 pb-12 md:px-10">
            <div className="max-w-[1100px] mx-auto flex flex-col gap-4">
              <h2 className="m-0 text-[22px] font-[800] text-[var(--desk-text)]">Find the right person for you</h2>
              <ul className="list-none m-0 p-0 flex flex-col gap-3">
                {team.map((t) => {
                  const name = therapistName(t);
                  const first = t.firstName?.trim() || name.split(' ')[0];
                  const handle = therapistHandle(t);
                  const next = nextFor(t.profileId);
                  const offered = services.filter((s) => offersService(s, t.profileId));
                  return (
                    <li key={t.profileId} className="bg-white border border-[var(--desk-border)] rounded-[20px] p-5 flex flex-col gap-3 md:flex-row md:items-center">
                      {t.avatarUrl ? <img src={t.avatarUrl} alt="" className="h-[64px] w-[64px] rounded-full object-cover shrink-0" /> : <span aria-hidden className="h-[64px] w-[64px] rounded-full flex items-center justify-center font-extrabold text-white shrink-0" style={{ backgroundColor: primaryColor }}>{initialsOf(name)}</span>}
                      <div className="flex flex-col gap-1 flex-1 min-w-0">
                        <h3 className="m-0 text-[18px] font-bold text-[var(--desk-text)]">{name}</h3>
                        {therapistSpecialty(t) ? <p className="m-0 text-[13.5px] text-[var(--desk-text-muted)]">{therapistSpecialty(t)}</p> : null}
                        {offered.length ? <p className="m-0 text-[13px] text-[var(--desk-text-body)]">Offers: {offered.map((s) => s.title).join(', ')}</p> : null}
                        {next ? <p className="m-0 text-[13px] font-bold" style={{ color: primaryColor }}>{next}</p> : null}
                      </div>
                      <div className="flex flex-col gap-2 shrink-0">
                        <BookLinkButton to={therapistBookHref(t)} interactive={interactive} className="h-[44px] px-5 rounded-full text-white font-bold text-[14px] flex items-center justify-center disabled:opacity-60" style={{ backgroundColor: primaryColor }}>Book with {first}</BookLinkButton>
                        {handle ? (interactive ? <Link to={`/team/${encodeURIComponent(handle)}`} className="h-[40px] px-5 rounded-full border border-[var(--desk-border)] text-[var(--desk-text)] font-bold text-[14px] flex items-center justify-center">Profile</Link> : <span className="h-[40px] px-5 rounded-full border border-[var(--desk-border)] font-bold text-[14px] flex items-center justify-center opacity-60">Profile</span>) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        ) : null}

        {services.length ? (
          <section aria-label="Sessions and fees" className="px-4 pb-12 md:px-10">
            <div className="max-w-[1100px] mx-auto bg-white border border-[var(--desk-border)] rounded-[20px] p-5 flex flex-wrap gap-x-8 gap-y-3">
              {services.map((s) => (<span key={s.id} className="text-[14px] text-[var(--desk-text-body)]"><strong className="text-[var(--desk-text)]">{s.title}</strong> · {s.durationMinutes} min · <span style={{ color: primaryColor }} className="font-bold">{serviceFee(s, tenant?.currency)}</span></span>))}
            </div>
          </section>
        ) : null}

        <ReviewsSection reviews={reviews} primaryColor={primaryColor} />
        <VisitSection tenant={tenant} primaryColor={primaryColor} />
      </main>
      <HomeFooter practiceName={practiceName} />
    </div>
  );
}
