import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../test/renderWithApp';

/** Decision 9: the front desk can move a session to another therapist who offers the service. */
const apiGet = vi.fn();
const apiPost = vi.fn();
vi.mock('../../utils/apiClient', () => ({ api: { get: (...a: unknown[]) => apiGet(...a), post: (...a: unknown[]) => apiPost(...a) }, TENANT_SLUG: 'clinic' }));
const auth = { profile: { id: '9', role: 'RECEPTIONIST', tenantSlug: 'clinic', permissions: ['sessions.view-all'] as string[] } };
vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth, useOptionalAuth: () => auth }));

const { MoveSessionPanel } = await import('../booking/MoveSessionPanel');

const at = new Date(Date.now() + 3 * 86_400_000);
at.setUTCHours(10, 0, 0, 0);
const slotOf = (id: string) => ({ id, startsAt: at.toISOString(), endsAt: new Date(at.getTime() + 50 * 60_000).toISOString() });
const SESSION = { id: '50', serviceId: '2', serviceTitle: 'Individual Therapy', startsAt: new Date(at.getTime() + 86_400_000).toISOString(), format: 'ONLINE', client: { name: 'Ada Ola' }, provider: { id: '6', name: 'Segun Ade' } };

beforeEach(() => {
  apiGet.mockReset();
  apiPost.mockReset();
  apiGet.mockImplementation((p: string) => {
    if (p === '/v1/consult/public/therapists') return Promise.resolve([{ profileId: '6', firstName: 'Segun', lastName: 'Ade' }, { profileId: '7', firstName: 'Bisi', lastName: 'Okon' }, { profileId: '8', firstName: 'Kunle', lastName: 'Eze' }]);
    if (p === '/v1/consult/public/services') return Promise.resolve([{ id: '2', therapistIds: ['6', '7'] }]);
    if (p.includes('providerProfileId=7')) return Promise.resolve([slotOf('702')]);
    return Promise.resolve([slotOf('602')]);
  });
});
afterEach(cleanup);

describe('moving a session to another therapist', () => {
  it('lists only therapists who offer the service and books one of their open times', async () => {
    renderWithApp(<MoveSessionPanel session={SESSION} onMoved={vi.fn()} />);
    const select = (await screen.findByRole('combobox', { name: 'Therapist' })) as HTMLSelectElement;
    expect([...select.options].map((o) => o.text)).toEqual(['Segun Ade', 'Bisi Okon']);
    fireEvent.change(select, { target: { value: '7' } });
    expect(screen.queryByRole('radio', { name: 'Custom time' })).toBeNull();
    fireEvent.click((await screen.findByTestId('slot-702')).querySelector('input')!);
    apiPost.mockResolvedValue({ startsAt: at.toISOString() });
    fireEvent.click(screen.getByRole('button', { name: /^Move to / }));
    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/v1/consult/practice/sessions/50/reschedule', { availabilityId: '702' }));
  });

  it('is not offered to a therapist moving their own session', async () => {
    auth.profile.permissions = [];
    renderWithApp(<MoveSessionPanel session={SESSION} onMoved={vi.fn()} />);
    await screen.findByTestId('slot-602');
    expect(screen.queryByRole('combobox', { name: 'Therapist' })).toBeNull();
    auth.profile.permissions = ['sessions.view-all'];
  });
});
