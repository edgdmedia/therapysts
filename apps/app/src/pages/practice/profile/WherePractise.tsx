import { useEffect, useState } from 'react';
import { Toggle, useToast } from '@therapysts/ui';
import { profileApi } from './profileApi';

type Place = { id: string; name: string; showOnProfile: boolean };

/**
 * Clinic teams: someone who works at more than one practice chooses which
 * ones their public profile lists under "Where I practise".
 */
export function WherePractise() {
  const toast = useToast();
  const [places, setPlaces] = useState<Place[]>([]);

  useEffect(() => {
    profileApi.places().then((rows) => setPlaces(rows ?? [])).catch(() => setPlaces([]));
  }, []);

  if (places.length < 2) return null;

  const flip = async (place: Place, next: boolean) => {
    setPlaces((all) => all.map((p) => (p.id === place.id ? { ...p, showOnProfile: next } : p)));
    try {
      await profileApi.setPlaceShown(place.id, next);
    } catch {
      setPlaces((all) => all.map((p) => (p.id === place.id ? { ...p, showOnProfile: !next } : p)));
      toast.error(`We couldn't update ${place.name}. Please try again.`);
    }
  };

  return (
    <div className="flex flex-col gap-2.5 mb-4">
      <p className="m-0 text-[14px] font-bold text-[var(--desk-text)]">Where I practise</p>
      <p className="m-0 text-[13px] text-[var(--desk-text-muted)]">Choose which practices your profile lists, each with a Book with me link.</p>
      <ul className="list-none m-0 p-0 flex flex-col gap-2">
        {places.map((place) => (
          <li key={place.id} className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--desk-border)] bg-white px-4 py-3">
            <span className="text-[14px] font-semibold text-[var(--desk-text)]">{place.name}</span>
            <Toggle width={48} checked={place.showOnProfile} onChange={(next: boolean) => void flip(place, next)} aria-label={`Show ${place.name} on my profile`} />
          </li>
        ))}
      </ul>
    </div>
  );
}
