import { api, getBookingUrl } from '../../../utils/apiClient';

/** A practice where this login is a client, with its upcoming session times only. */
export interface ClientPractice {
  profileId: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  current: boolean;
  upcoming: { id: string; serviceTitle: string; therapistName: string; startsAt: string; endsAt: string; status: string }[];
}

export const loadClientPractices = () => api.get<ClientPractice[]>('/v1/consult/portal/all');

/** Into the client's portal at another practice: the session moves there, then its own branded portal opens. */
export async function openClientPractice(practice: Pick<ClientPractice, 'profileId' | 'slug'>, path = '/portal') {
  await api.post('/v1/auth/switch/client', { profileId: practice.profileId });
  window.location.assign(`${getBookingUrl(practice.slug)}${path}`);
}
