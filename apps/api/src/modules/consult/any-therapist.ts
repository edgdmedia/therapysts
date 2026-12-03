/**
 * "Any available therapist" (docs/plans/2026-12-02-person-diary.md, decision 9):
 * of the therapists free at the chosen time, a returning client gets their own;
 * anyone else gets the one with the fewest sessions that week. Ties go to the
 * first in the list, so the choice is the same every time.
 */
export function pickTherapist(free: string[], own: string | null, sessionsThisWeek: Map<string, number>): string | null {
  if (own && free.includes(own)) return own;
  let best: string | null = null;
  for (const id of free) {
    if (best === null || (sessionsThisWeek.get(id) ?? 0) < (sessionsThisWeek.get(best) ?? 0)) best = id;
  }
  return best;
}
