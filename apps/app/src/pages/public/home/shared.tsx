import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Star } from 'lucide-react';
import { PracticeLogo } from '../../../components/public/PracticeLogo';
import { naira } from '../booking/BookingShell';
import { initialsOf, therapistName, type PublicTherapist as TeamTherapist } from '../booking/team';
import type { PublicService } from '../booking/useBookingData';
import type { HomeProps, HomeTenantInfo } from './types';

export function formatSlotDate(value: string) {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(value));
}
export function formatSlotTime(value: string) {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

export const btnPrimary = 'h-[48px] px-7 rounded-[16px] border-none text-white text-[14px] font-[700] shadow-[0_10px_26px_rgba(0,0,0,0.12)] cursor-pointer inline-flex items-center justify-center disabled:cursor-not-allowed disabled:opacity-60';
export const btnSecondary = 'h-[48px] px-7 rounded-[16px] bg-white border border-[var(--desk-pine-200)] text-[14px] font-[700] cursor-pointer inline-flex items-center justify-center disabled:cursor-not-allowed disabled:opacity-60';

export function BookButton({ href = '/book', interactive, color, children, className = '' }: { href?: string; interactive?: boolean; color: string; children: React.ReactNode; className?: string }) {
  if (!interactive) return <button type="button" disabled className={`${btnPrimary} ${className}`} style={{ backgroundColor: color }}>{children}</button>;
  return <a href={href} className={`${btnPrimary} ${className}`} style={{ backgroundColor: color }}>{children}</a>;
}

export function BookLinkButton({ to, interactive, className, style, children }: { to: string; interactive?: boolean; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  if (!interactive) return <button type="button" disabled className={className} style={style}>{children}</button>;
  return <Link to={to} className={className} style={style}>{children}</Link>;
}

export function HomeHeader({ tenant, practiceName, primaryColor, signedIn, dark = false }: { tenant: HomeTenantInfo | null; practiceName: string; primaryColor: string; signedIn?: boolean; dark?: boolean }) {
  return (
    <header className={`sticky top-0 z-50 h-[56px] md:h-[64px] px-4 md:px-10 flex items-center justify-between backdrop-blur-[18px] border-b ${dark ? 'bg-black/20 border-white/15' : 'bg-white/95 border-[var(--desk-border)]'}`}>
      <div className="flex items-center gap-2.5 min-w-0">
        <PracticeLogo name={practiceName || 'Therapysts'} logoUrl={tenant?.logoUrl} size={34} color={primaryColor} />
        <span className={`text-[15px] font-bold tracking-[-0.01em] truncate ${dark ? 'text-white' : 'text-[var(--desk-text)]'}`}>{practiceName || 'Therapysts'}</span>
      </div>
      <a href={signedIn ? '/portal' : '/login'} className="h-[36px] md:h-[40px] px-3 md:px-4 rounded-[10px] md:rounded-[12px] bg-white border border-[var(--desk-pine-200)] text-[12px] md:text-[13px] font-bold flex items-center" style={{ color: primaryColor }}>
        {signedIn ? 'My sessions' : 'Log in'}
      </a>
    </header>
  );
}

export function HomeFooter({ practiceName }: { practiceName: string }) {
  return <footer className="bg-[var(--desk-sidebar)] p-5 md:p-[40px] text-center text-[11px] md:text-[12px] text-[var(--desk-text-subtle)] border-t border-white/10">© 2026 {practiceName}. Powered by <span className="text-[var(--desk-pine-300)]">Therapysts</span>.</footer>;
}

export function ReviewsSection({ reviews, primaryColor }: { reviews: HomeProps['reviews']; primaryColor: string }) {
  if (!reviews || reviews.count <= 0) return null;
  const items = reviews.reviews ?? [];
  return (
    <section aria-label="Client reviews" className="px-4 py-10 md:px-10 bg-white border-t border-[var(--desk-border)]">
      <div className="max-w-[960px] mx-auto flex flex-col gap-4">
        <div className="flex items-center gap-1.5 text-[14px] font-bold" style={{ color: primaryColor }}>
          <Star className="h-4 w-4 fill-[var(--desk-pending-dot)] stroke-[var(--desk-pending-dot)]" aria-hidden />
          {reviews.averageRating !== null ? <>{reviews.averageRating.toFixed(1)} ({reviews.count} client review{reviews.count === 1 ? '' : 's'})</> : `${reviews.count} client review${reviews.count === 1 ? '' : 's'}`}
        </div>
        {items.length ? (
          <ul className="list-none m-0 p-0 grid gap-3 md:grid-cols-2">
            {items.map((r, i) => (
              <li key={r.id ?? i} className="border border-[var(--desk-border)] rounded-[16px] p-4 flex flex-col gap-1.5">
                {r.testimonial ? <p className="m-0 text-[14px] text-[var(--desk-text-body)]">“{r.testimonial}”</p> : null}
                <p className="m-0 text-[12.5px] text-[var(--desk-text-muted)]">{r.displayName ?? 'Client'}{r.rating != null ? ` · ${r.rating}/5` : ''}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

export function visitLines(tenant: HomeTenantInfo | null): string[] {
  const placeRows = tenant?.locations ?? [];
  const fmts = tenant?.formats ?? [];
  return placeRows.length
    ? [...placeRows.map((l) => (l.city ? `${l.name} · ${l.city}` : l.name)), ...(fmts.includes('ONLINE') ? ['Online via secure video'] : [])]
    : ([tenant?.address || tenant?.city || null, fmts.length ? `Sessions: ${fmts.map((f) => (f === 'IN_PERSON' ? 'in person' : 'online')).join(' & ')}` : 'Online via secure video'].filter(Boolean) as string[]);
}

export function VisitSection({ tenant, primaryColor }: { tenant: HomeTenantInfo | null; primaryColor: string }) {
  const lines = visitLines(tenant).filter(Boolean);
  const extras = [tenant?.publicEmail, tenant?.publicPhone].filter(Boolean) as string[];
  if (!lines.length && !extras.length) return null;
  return (
    <section aria-label="Visit us" className="px-4 py-8 md:px-10 bg-[var(--desk-surface)] border-t border-[var(--desk-border)]">
      <div className="max-w-[960px] mx-auto flex flex-col gap-2.5">
        <div className="text-[11px] md:text-[12px] font-black tracking-[0.12em] uppercase text-[var(--desk-text-subtle)]">Visit us</div>
        {[...lines, ...extras].map((loc) => (
          <div key={loc} className="flex items-start gap-2 text-[14px] text-[var(--desk-text-body)]"><MapPin className="w-4 h-4 mt-0.5 shrink-0" style={{ color: primaryColor }} />{loc}</div>
        ))}
      </div>
    </section>
  );
}

export function serviceFee(service: PublicService, currency?: string | null): string {
  const base = naira(service.priceKobo);
  return currency && currency !== 'NGN' ? `${base} ${currency}` : base;
}
export function formatLabel(f: string) { return f === 'IN_PERSON' ? 'In person' : 'Online'; }
export function serviceFormatsLabel(service: PublicService): string | null {
  const active = (service.formats ?? []).filter((f) => f.isActive).map((f) => formatLabel(f.format));
  return active.length ? active.join(' · ') : null;
}

/** Therapist rows source: clinic team when passed, otherwise the single featured therapist as a team-shaped entry. */
export function teamOf(props: HomeProps): TeamTherapist[] {
  const team = props.team ?? props.teamTherapists ?? props.therapists ?? [];
  if (team.length) return team;
  if (props.therapist) {
    const t = props.therapist;
    return [{ profileId: t.profileId, firstName: t.firstName, lastName: t.lastName, displayName: t.displayName, avatarUrl: t.avatarUrl, specialty: t.specialty, specialties: t.specialty ? [t.specialty] : undefined, credentials: t.credentials, headline: t.tagline, about: t.welcomeMessage, modalities: t.modalities, languages: t.languages } as TeamTherapist];
  }
  return [];
}

export function therapistHandle(t: TeamTherapist): string | null { return t.publicUsername || t.profileHandle || null; }
export function therapistBookHref(t: TeamTherapist): string {
  const handle = therapistHandle(t);
  return handle ? `/book?therapist=${encodeURIComponent(handle)}` : `/book?therapist=${encodeURIComponent(t.profileId)}`;
}
export function therapistSpecialty(t: TeamTherapist): string | null {
  return t.headline || t.credentials || ((t as unknown as { specialty?: string | null }).specialty ?? null) || (t.specialties?.length ? t.specialties.join(', ') : null) || (t.modalities?.length ? t.modalities.join(', ') : null);
}
export { initialsOf, therapistName };
