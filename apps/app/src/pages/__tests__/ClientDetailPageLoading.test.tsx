import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { cleanup, renderWithApp, screen } from '../../test/renderWithApp';

const apiGet = vi.fn();
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ profile: { id: '6', permissions: ['clinical.record'] }, logout: vi.fn(), refreshProfile: vi.fn() }), useOptionalAuth: () => ({}) }));
vi.mock('../../utils/apiClient', () => ({ api: { get: (...a: unknown[]) => apiGet(...a), post: vi.fn(), patch: vi.fn() } }));

const { ClientDetailPage } = await import('../practice/ClientDetailPage');

const client = (id: string, name: string) => ({
  id, name, email: `${id}@example.com`, care: 'Individual Therapy', sessions: '2', next: 'None scheduled', status: 'Active',
  initials: 'XX', phone: '0801', since: 'Sept 2026', emergency: '', notes: [], intake: [],
});
const OTHER = client('41', 'Someone Else');

beforeEach(() => apiGet.mockReset());
afterEach(cleanup);

function open(clients: any[], loading: boolean, fetched: Promise<unknown>) {
  apiGet.mockImplementation((p: string) => (p === '/v1/tenant/clients/40' ? fetched : Promise.resolve([])));
  return renderWithApp(
    <Routes>
      <Route path="/dashboard/clients/:id" element={<ClientDetailPage clients={clients} loading={loading} setClients={() => undefined} />} />
    </Routes>,
    { route: '/dashboard/clients/40' },
  );
}

describe('opening a client directly', () => {
  it('while the client list is still loading: a skeleton, not a crash, then the client', async () => {
    let resolve!: (v: unknown) => void;
    open([], true, new Promise((r) => (resolve = r)));
    expect(screen.getByText('Loading client')).toBeTruthy();
    resolve({ ...client('40', 'Ada Ola'), emergencyContact: null, intakeSummary: null });
    expect((await screen.findAllByRole('heading', { name: 'Ada Ola' })).length).toBeGreaterThan(0);
  });

  it('never shows another client in the meantime', async () => {
    open([OTHER], false, new Promise(() => undefined));
    expect(screen.queryByText('Someone Else')).toBeNull();
    expect(screen.getByText('Loading client')).toBeTruthy();
  });

  it('says so when the client is not there', async () => {
    open([OTHER], false, Promise.reject(new Error('404')));
    expect(await screen.findByRole('heading', { name: 'Client not found' })).toBeTruthy();
    expect(screen.queryByText('Someone Else')).toBeNull();
  });
});
