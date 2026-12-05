/**
 * Someone can belong to several practices: one they own and others they work
 * at. Signing in lands them in one; the switcher moves them between the rest.
 */

type Candidate = {
  emailVerified?: boolean | null;
  status: string;
  role: string | null;
  createdAt: Date;
  tenant: { isActive: boolean };
};

const usable = (p: Candidate) => p.status === 'active' && p.tenant.isActive;

/**
 * The practice sign-in lands in: a verified, working membership first, and
 * among those the practice they own, then the most recent. Before, it was
 * simply the most recent, so an owner who later joined a clinic landed there.
 */
export function signInOrder<T extends Candidate>(profiles: T[]): T[] {
  return [...profiles].sort(
    (a, b) =>
      Number(Boolean(b.emailVerified)) - Number(Boolean(a.emailVerified)) ||
      Number(usable(b)) - Number(usable(a)) ||
      Number(b.role === 'OWNER') - Number(a.role === 'OWNER') ||
      b.createdAt.getTime() - a.createdAt.getTime(),
  );
}

/** A login's client records: one per practice they see, verified and in an active practice. */
export function clientPractices<T extends Candidate>(profiles: T[]): T[] {
  return signInOrder(profiles).filter((p) => p.emailVerified && usable(p) && p.role === 'CLIENT');
}

/** Memberships the switcher offers: working, verified staff ones in active practices. */
export function switchable<T extends Candidate>(profiles: T[]): T[] {
  return signInOrder(profiles).filter((p) => p.emailVerified && usable(p) && p.role !== 'CLIENT');
}
