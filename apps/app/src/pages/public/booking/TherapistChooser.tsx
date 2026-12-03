import { Link } from 'react-router-dom';
import { ANY_THERAPIST, initialsOf, therapistName, type PublicTherapist } from './team';

/**
 * Clinic teams: when more than one therapist offers the chosen service, the
 * client picks one before seeing times. Each card links to the therapist's
 * profile inside this practice's site, never to their other practices.
 */
export function TherapistChooser({
  team,
  serviceTitle,
  chosenId,
  onChoose,
  allowAny = false,
}: {
  team: PublicTherapist[];
  serviceTitle: string;
  chosenId: string | null;
  onChoose: (profileId: string) => void;
  /** The service lets the practice assign whoever is free: offered first. */
  allowAny?: boolean;
}) {
  return (
    <fieldset className="border-0 p-0 m-0 flex flex-col gap-3">
      <legend className="text-[16px] font-bold text-[var(--desk-text)] mb-1">Choose your therapist</legend>
      <p className="text-[13.5px] text-[var(--desk-text-muted)] -mt-1">
        {team.length} of our therapists offer {serviceTitle}. Choose one to see their times.
      </p>
      {allowAny ? (
        <label className="flex items-center gap-4 p-4 rounded-[18px] border border-[var(--desk-border)] bg-white cursor-pointer">
          <input type="radio" name="therapist" className="sr-only" checked={chosenId === ANY_THERAPIST} onChange={() => onChoose(ANY_THERAPIST)} />
          <span className="flex-1 min-w-0 flex flex-col gap-1">
            <span className="font-bold text-[15.5px] text-[var(--desk-text)]">Any available therapist</span>
            <span className="text-[13px] text-[var(--desk-text-muted)]">See every open time. We'll book you with a therapist who is free then.</span>
          </span>
          <span aria-hidden="true" className="rounded-full px-3 py-1 text-[11.5px] font-extrabold shrink-0 border border-[var(--desk-border-control,#7384A6)] text-[var(--desk-text-muted)]">
            Choose
          </span>
        </label>
      ) : null}
      {team.map((t) => {
        const name = therapistName(t);
        const on = t.profileId === chosenId;
        const handle = t.publicUsername || t.profileHandle;
        const tags = (t.specialties ?? []).slice(0, 3);
        return (
          <div
            key={t.profileId}
            className={`flex items-center gap-3 rounded-[18px] border ${on ? 'border-2 border-[var(--brand-primary,var(--desk-pine-600))] bg-[var(--desk-surface-alt)]' : 'border-[var(--desk-border)] bg-white'}`}
          >
            <label className="flex-1 min-w-0 flex items-center gap-4 p-4 cursor-pointer">
              <input type="radio" name="therapist" className="sr-only" checked={on} onChange={() => onChoose(t.profileId)} />
              {t.avatarUrl ? (
                <img src={t.avatarUrl} alt="" className="h-14 w-14 rounded-full object-cover shrink-0" />
              ) : (
                <span aria-hidden="true" className="h-14 w-14 rounded-full bg-[var(--desk-pine-100)] text-[var(--desk-pine-600)] font-extrabold text-[17px] flex items-center justify-center shrink-0">
                  {initialsOf(name)}
                </span>
              )}
              <span className="flex-1 min-w-0 flex flex-col gap-1">
                <span className="font-bold text-[15.5px] text-[var(--desk-text)]">{name}</span>
                {t.credentials || t.headline ? <span className="text-[13px] text-[var(--desk-text-muted)]">{t.credentials || t.headline}</span> : null}
                {tags.length ? (
                  <span className="flex flex-wrap gap-1.5 pt-0.5">
                    {tags.map((tag) => (
                      <span key={tag} className="rounded-full bg-[var(--desk-pine-100)] text-[var(--desk-pine-700,#1E3F7A)] px-2.5 py-0.5 text-[11.5px] font-bold">{tag}</span>
                    ))}
                  </span>
                ) : null}
              </span>
              <span aria-hidden="true" className={`rounded-full px-3 py-1 text-[11.5px] font-extrabold shrink-0 ${on ? 'bg-[var(--brand-primary,var(--desk-pine-600))] text-white' : 'border border-[var(--desk-border-control,#7384A6)] text-[var(--desk-text-muted)]'}`}>
                {on ? 'Chosen' : 'Choose'}
              </span>
            </label>
            {handle ? (
              <Link to={`/team/${encodeURIComponent(handle)}`} className="shrink-0 pr-4 text-[12.5px] font-bold text-[var(--brand-primary,var(--desk-pine-600))] hover:underline">
                Full profile<span className="sr-only">: {name}</span>
              </Link>
            ) : null}
          </div>
        );
      })}
    </fieldset>
  );
}
