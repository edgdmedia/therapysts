import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageSkeleton } from '@therapysts/ui';
import { api } from '../../utils/apiClient';
import { PROFILE_PUBLIC_ORIGIN } from '../../config/domains';
import { findTherapist, initialsOf, offersService, therapistName, type PublicTherapist } from './booking/team';
import type { PublicService } from './booking/useBookingData';

const naira = (kobo: string) => `₦${Math.round(Number(kobo) / 100).toLocaleString('en-NG')}`;

/**
 * Clinic teams: a therapist's profile inside this practice's site,
 * `/team/<handle>`. The same facts as their public profile page, but only
 * this practice's services and booking, never their other practices. Search
 * engines are pointed at that public profile page (canonical).
 */
export function TeamMemberPage() {
  const { handle = '' } = useParams();
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'missing'; therapist?: PublicTherapist; services?: PublicService[] }>({ status: 'loading' });

  useEffect(() => {
    let live = true;
    Promise.all([api.get<PublicTherapist[]>('/v1/consult/public/therapists'), api.get<PublicService[]>('/v1/consult/public/services')])
      .then(([team, services]) => {
        if (!live) return;
        const therapist = findTherapist(team ?? [], handle);
        setState(therapist ? { status: 'ready', therapist, services: services ?? [] } : { status: 'missing' });
      })
      .catch(() => live && setState({ status: 'missing' }));
    return () => {
      live = false;
    };
  }, [handle]);

  // Search engines index the therapist's own page, so they don't compete with themselves.
  const canonical = state.therapist?.profileHandle ? `${PROFILE_PUBLIC_ORIGIN}/${state.therapist.profileHandle}` : null;
  useEffect(() => {
    if (!canonical) return;
    const link = document.createElement('link');
    link.rel = 'canonical';
    link.href = canonical;
    document.head.appendChild(link);
    return () => link.remove();
  }, [canonical]);

  if (state.status === 'loading') return <PageSkeleton tiles={0} rows={4} label="Loading profile" />;
  if (state.status === 'missing' || !state.therapist) {
    return (
      <main className="max-w-[720px] mx-auto px-4 py-16 flex flex-col gap-3">
        <h1 className="m-0 text-[24px] font-bold text-[var(--desk-text)]">Therapist not found</h1>
        <p className="m-0 text-[15px] text-[var(--desk-text-muted)]">This person isn't on this practice's team.</p>
        <Link to="/" className="text-[14px] font-bold text-[var(--brand-primary,var(--desk-pine-600))] hover:underline">See the practice</Link>
      </main>
    );
  }

  const t = state.therapist;
  const name = therapistName(t);
  const first = t.firstName?.trim() || name.split(' ')[0];
  const handleForBooking = t.publicUsername || t.profileHandle || handle;
  const offered = (state.services ?? []).filter((s) => offersService(s, t.profileId));
  const tags = [...(t.specialties ?? []), ...(t.modalities ?? [])].slice(0, 8);

  return (
    <main className="max-w-[1180px] w-full mx-auto px-4 py-6 md:px-16 md:py-10 flex flex-col gap-4">
      <nav aria-label="Breadcrumb" className="text-[13px] text-[var(--desk-text-muted)]">
        <Link to="/#team" className="font-bold text-[var(--brand-primary,var(--desk-pine-600))] hover:underline">Our therapists</Link>
        <span aria-hidden="true"> › </span>
        <span>{name}</span>
      </nav>
      <div className="grid gap-6 items-start" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))' }}>
        <section className="bg-white border border-[var(--desk-border)] rounded-[26px] p-6 md:p-8 flex flex-col gap-5" style={{ gridColumn: 'span 1' }}>
          <div className="flex items-center gap-5">
            {t.avatarUrl ? (
              <img src={t.avatarUrl} alt="" className="h-24 w-24 rounded-full object-cover shrink-0" />
            ) : (
              <span aria-hidden="true" className="h-24 w-24 rounded-full bg-[var(--desk-pine-100)] text-[var(--desk-pine-600)] font-extrabold text-[28px] flex items-center justify-center shrink-0">{initialsOf(name)}</span>
            )}
            <div className="flex flex-col gap-1">
              <h1 className="m-0 text-[28px] md:text-[32px] font-bold tracking-[-0.02em] text-[var(--desk-text)]">{name}</h1>
              {t.credentials ? <p className="m-0 text-[15px] text-[var(--desk-text-muted)]">{t.credentials}</p> : null}
            </div>
          </div>
          {t.headline ? <p className="m-0 text-[17px] font-semibold text-[var(--desk-text)]">{t.headline}</p> : null}
          {t.about ? <p className="m-0 text-[16px] leading-[1.65] text-[var(--desk-text-muted)] whitespace-pre-line">{t.about}</p> : null}
          {tags.length ? (
            <ul className="list-none m-0 p-0 flex flex-wrap gap-2" aria-label="Specialties">
              {tags.map((tag) => (
                <li key={tag} className="rounded-full bg-[var(--desk-pine-100)] text-[var(--desk-pine-700,#1E3F7A)] px-3 py-1 text-[12.5px] font-bold">{tag}</li>
              ))}
            </ul>
          ) : null}
          {t.languages?.length ? <p className="m-0 text-[14px] text-[var(--desk-text-muted)]">Languages: {t.languages.join(', ')}</p> : null}
        </section>

        <aside aria-labelledby="book-title" className="bg-white border-2 border-[var(--brand-primary,var(--desk-pine-600))] rounded-[26px] p-6 flex flex-col gap-4">
          <h2 id="book-title" className="m-0 text-[21px] font-extrabold tracking-[-0.02em] text-[var(--desk-text)]">Book with {first}</h2>
          {offered.length ? (
            <ul className="list-none m-0 p-0 flex flex-col gap-2.5">
              {offered.map((s) => (
                <li key={s.id} className="border border-[var(--desk-border)] rounded-[14px] px-4 py-3 flex items-center justify-between gap-3">
                  <span className="flex flex-col gap-0.5">
                    <span className="font-bold text-[14.5px] text-[var(--desk-text)]">{s.title}</span>
                    <span className="text-[12.5px] text-[var(--desk-text-muted)]">{s.durationMinutes} min</span>
                  </span>
                  <span className="font-extrabold text-[var(--desk-text)]">{naira(s.priceKobo)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-[14px] text-[var(--desk-text-muted)]">No services to book with {first} at the moment.</p>
          )}
          {offered.length ? (
            <Link
              to={`/book?therapist=${encodeURIComponent(handleForBooking)}`}
              className="h-[50px] rounded-full bg-[var(--brand-primary,var(--desk-pine-600))] text-white font-bold text-[15px] flex items-center justify-center"
            >
              See {first}'s times
            </Link>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
