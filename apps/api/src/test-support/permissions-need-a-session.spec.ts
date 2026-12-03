import { describe, expect, it } from 'vitest';
import { allRoutes } from './routes';

/**
 * A route that names a permission must also check the session: without
 * JwtAuthGuard nobody is identified, so the permission is never tested and
 * the route can only fail (My week and My hours answered 404 this way).
 */
describe('routes with permissions', () => {
  it('all check who is signed in', () => {
    const unguarded = allRoutes().filter((r) => r.permissions.length > 0 && !r.authenticated && !r.platformAdmin);
    expect(unguarded.map((r) => r.target)).toEqual([]);
  });
});
