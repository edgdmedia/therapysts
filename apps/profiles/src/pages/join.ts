import type { APIRoute } from 'astro';
import { config } from '../lib/env';
import { joinUrl } from '../lib/profiles';

// Entry point for profile-first signup (§6.8); ?handle= comes from a not-found page.
export const GET: APIRoute = ({ url }) => Response.redirect(joinUrl(config().appOrigin, url.searchParams.get('handle')), 302);
