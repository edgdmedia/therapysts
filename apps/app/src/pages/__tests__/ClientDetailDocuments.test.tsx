import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../test/renderWithApp';

/** The documents area on the client page: care summary and parent summary dialogs. */
const apiGet = vi.fn();
const apiPost = vi.fn();
const apiDownload = vi.fn();
vi.mock('../../utils/apiClient', () => ({
  getSubdomainTenantSlug: () => null,
  api: {
    get: (...a: unknown[]) => apiGet(...a),
    post: (...a: unknown[]) => apiPost(...a),
    patch: vi.fn(),
  },
  apiDownload: (...a: unknown[]) => apiDownload(...a),
  TENANT_SLUG: 'dr-smith',
}));

// Clinical staff with clinical.record
let profile: unknown = { id: '6', email: 'segun@practice.ng', permissions: ['clinical.record'], role: 'THERAPIST', status: 'active' };
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ profile, logout: vi.fn(), refreshProfile: vi.fn(), isLoading: false, isAuthenticated: true }),
  useOptionalAuth: () => ({}),
}));

const { ClientDetailPage } = await import('../practice/ClientDetailPage');

const CLIENT = {
  id: '40', name: 'Ada Ola', email: 'ada@example.com', care: 'Individual Therapy', sessions: '2',
  next: 'None scheduled', status: 'Active', initials: 'AO', phone: '0801', since: 'Sept 2026',
  emergency: '', notes: [], intake: [], intakeSummary: null, emergencyContact: null,
};
const SESSIONS = [
  { id: '900', startsAt: '2026-08-01T09:00:00.000Z', endsAt: '2026-08-01T09:50:00.000Z', status: 'COMPLETED', paymentMethod: 'PAYSTACK', amountKobo: '3500000', holdExpiresAt: null, bookedBy: null, client: { id: '40', name: 'Ada Ola' }, serviceTitle: 'Individual Therapy', provider: { id: '6', name: 'Segun' }, channel: 'VIDEO' },
];

function renderPage(withProfile?: unknown) {
  profile = withProfile ?? { id: '6', email: 'segun@practice.ng', permissions: ['clinical.record'], role: 'THERAPIST', status: 'active' };
  apiGet.mockImplementation((p: string) => {
    if (p.includes('/sessions')) return Promise.resolve(SESSIONS);
    if (p === '/v1/tenant/clients/40') return Promise.resolve(CLIENT);
    return Promise.resolve([]);
  });
  apiPost.mockReset().mockResolvedValue(undefined);
  apiDownload.mockReset().mockResolvedValue(undefined);
  return renderWithApp(
    <Routes>
      <Route path="/dashboard/clients/:id" element={<ClientDetailPage clients={[CLIENT] as any} setClients={() => undefined} />} />
    </Routes>,
    { route: '/dashboard/clients/40' },
  );
}

beforeEach(() => {
  profile = { id: '6', email: 'segun@practice.ng', permissions: ['clinical.record'], role: 'THERAPIST', status: 'active' };
});
afterEach(cleanup);

describe('the documents area', () => {
  it('shows the Documents button for clinical staff', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Documents' })).toBeTruthy());
  });

  it('is hidden when the staff has no clinical.record permission', async () => {
    renderPage({ id: '9', email: 'reception@practice.ng', permissions: ['practice.staff'], role: 'RECEPTIONIST', status: 'active' });
    await waitFor(() => screen.getByRole('button', { name: 'Export file' }));
    expect(screen.queryByRole('button', { name: 'Documents' })).toBeNull();
  });

  it('opens the Summary of care dialog', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Documents' }));
    fireEvent.click(await screen.findByText('Summary of care…'));
    expect((await screen.findByRole('dialog')).textContent).toMatch(/Summary of care/i);
  });

  it('opens the Parent summary dialog', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Documents' }));
    fireEvent.click(await screen.findByText('Parent summary…'));
    expect((await screen.findByRole('dialog')).textContent).toMatch(/Parent summary/i);
  });

  it('closes on Escape', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Documents' }));
    fireEvent.click(await screen.findByText('Summary of care…'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('the Summary of care dialog', () => {
  async function openDialog() {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Documents' }));
    fireEvent.click(await screen.findByText('Summary of care…'));
    await screen.findByRole('dialog');
  }

  it('calls the right endpoint with the form data', async () => {
    await openDialog();
    // Fill in the required fields
    fireEvent.change(screen.getByLabelText('Reason for coming'), { target: { value: 'Anxiety at work' } });
    fireEvent.change(screen.getAllByLabelText('Goal')[0], { target: { value: 'Sleep better' } });
    fireEvent.change(screen.getByLabelText('Where things stand'), { target: { value: 'Improving with CBT techniques' } });
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await waitFor(() => {
      expect(apiDownload).toHaveBeenCalledWith(
        '/v1/documents/clients/40/summary.pdf',
        expect.stringMatching(/\.pdf$/),
        {
          body: expect.objectContaining({
            reason: 'Anxiety at work',
            goals: expect.arrayContaining([expect.objectContaining({ text: 'Sleep better', status: 'IN_PROGRESS' })]),
            standing: 'Improving with CBT techniques',
          }),
        },
      );
    });
  });

  it('requires reason and where things stand', async () => {
    await openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/reason/i);
    expect(apiDownload).not.toHaveBeenCalled();
  });

  it('goals are optional', async () => {
    await openDialog();
    fireEvent.change(screen.getByLabelText('Reason for coming'), { target: { value: 'Worry at work' } });
    fireEvent.change(screen.getByLabelText('Where things stand'), { target: { value: 'Improving' } });
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await waitFor(() => expect(apiDownload).toHaveBeenCalled());
    expect(apiDownload.mock.calls[0][2].body.goals).toEqual([]);
  });

  it('shows the API error on failure', async () => {
    await openDialog();
    fireEvent.change(screen.getByLabelText('Reason for coming'), { target: { value: 'x' } });
    fireEvent.change(screen.getAllByLabelText('Goal')[0], { target: { value: 'y' } });
    fireEvent.change(screen.getByLabelText('Where things stand'), { target: { value: 'z' } });
    apiDownload.mockRejectedValueOnce(new Error('The session is not yet complete'));
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/The session is not yet complete/i);
  });
});

describe('the Parent summary dialog', () => {
  async function openDialog() {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Documents' }));
    fireEvent.click(await screen.findByText('Parent summary…'));
    await screen.findByRole('dialog');
  }

  it('calls the right endpoint with the form data', async () => {
    await openDialog();
    fireEvent.change(screen.getByLabelText('Prepared for'), { target: { value: 'Mrs. Adebayo, parent' } });
    fireEvent.change(screen.getByLabelText('Progress'), { target: { value: 'Doing well overall' } });
    fireEvent.change(screen.getByLabelText('Tip 1'), { target: { value: 'Do the breathing exercise nightly' } });
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await waitFor(() => {
      expect(apiDownload).toHaveBeenCalledWith(
        '/v1/documents/clients/40/parent-summary.pdf',
        expect.stringMatching(/\.pdf$/),
        {
          body: expect.objectContaining({
            recipient: 'Mrs. Adebayo, parent',
            progress: 'Doing well overall',
            tips: expect.arrayContaining(['Do the breathing exercise nightly']),
          }),
        },
      );
    });
  });

  it('validates that from ≤ to and both dates are present', async () => {
    await openDialog();
    fireEvent.change(screen.getByLabelText('Prepared for'), { target: { value: 'Mrs. A' } });
    fireEvent.change(screen.getByLabelText('Progress'), { target: { value: 'Good' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/end date/i);
    expect(apiDownload).not.toHaveBeenCalled();
  });
});
