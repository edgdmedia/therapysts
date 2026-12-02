import { Link } from 'react-router-dom';
import { initialsOf, offersService, therapistName, type PublicTherapist } from './booking/team';
import type { PublicService } from './booking/useBookingData';

/**
 * Clinic teams: "Our therapists" on a practice's page, shown when more than
 * one therapist can be booked. "Full profile" stays inside this practice's
 * site (/team/<handle>), so a client the practice brought in isn't sent to
 * the therapist's other practices.
 */
export function TeamSection({ therapists, services }: { therapists: PublicTherapist[]; services: PublicService[] }) {
  if (therapists.length < 2) return null;
  return (
    <section id="team" aria-labelledby="team-title" className="bg-[var(--desk-surface-alt)] px-4 py-12 md:px-16">
      <div className="max-w-[1180px] mx-auto flex flex-col gap-7">
        <div className="flex flex-col gap-2">
          <p className="text-[12.5px] font-bold tracking-[0.14em] text-[var(--brand-primary,var(--desk-pine-600))]">OUR THERAPISTS</p>
          <h2 id="team-title" className="m-0 text-[30px] md:text-[38px] font-bold tracking-[-0.03em] text-[var(--desk-text)]">Find the right person for you</h2>
          <p className="m-0 max-w-[560px] text-[15px] text-[var(--desk-text-muted)]">Each therapist lists the services they offer. Book with someone directly, or read their full profile first.</p>
        </div>
        <ul className="list-none m-0 p-0 grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>
          {therapists.map((t) => {
            const name = therapistName(t);
            const first = t.firstName?.trim() || name.split(' ')[0];
            const handle = t.publicUsername || t.profileHandle;
            const offered = services.filter((s) => offersService(s, t.profileId));
            return (
              <li key={t.profileId} className="bg-white border border-[var(--desk-border)] rounded-[22px] p-5 flex flex-col gap-3.5">
                {t.avatarUrl ? (
                  <img src={t.avatarUrl} alt="" className="h-[72px] w-[72px] rounded-full object-cover" />
                ) : (
                  <span aria-hidden="true" className="h-[72px] w-[72px] rounded-full bg-[var(--desk-pine-100)] text-[var(--desk-pine-600)] font-extrabold text-[21px] flex items-center justify-center">{initialsOf(name)}</span>
                )}
                <div className="flex flex-col gap-1">
                  <h3 className="m-0 text-[19px] font-bold text-[var(--desk-text)]">{name}</h3>
                  {t.credentials || t.headline ? <p className="m-0 text-[13.5px] text-[var(--desk-text-muted)]">{t.credentials || t.headline}</p> : null}
                </div>
                {offered.length ? (
                  <div className="flex flex-col gap-1.5">
                    <p className="m-0 text-[11px] font-bold tracking-[0.1em] text-[var(--desk-text-muted)]">OFFERS</p>
                    <ul className="list-none m-0 p-0 flex flex-col gap-1 text-[13.5px] text-[var(--desk-text)]">
                      {offered.map((s) => (
                        <li key={s.id} className="flex items-center gap-2">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true" className="text-[var(--brand-primary,var(--desk-pine-600))] shrink-0"><path d="m5 12 5 5L20 7" /></svg>
                          {s.title}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <div className="mt-auto pt-1.5 flex flex-col gap-2">
                  <Link
                    to={handle ? `/book?therapist=${encodeURIComponent(handle)}` : '/book'}
                    className="h-[44px] rounded-full bg-[var(--brand-primary,var(--desk-pine-600))] text-white font-bold text-[14px] flex items-center justify-center"
                  >
                    Book with {first}
                  </Link>
                  {handle ? (
                    <Link
                      to={`/team/${encodeURIComponent(handle)}`}
                      className="h-[40px] rounded-full border border-[var(--desk-border-control,#7384A6)] text-[var(--desk-text)] font-bold text-[14px] flex items-center justify-center"
                    >
                      Full profile<span className="sr-only">: {name}</span>
                    </Link>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
