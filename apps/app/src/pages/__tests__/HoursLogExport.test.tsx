import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../test/renderWithApp';

/**
 * The hours log exports a PDF through the export dialog: the range, how much
 * detail, and how client names appear are chosen there rather than on the page.
 */
const apiGet = vi.fn();
const apiDownload = vi.fn();
vi.mock('../../utils/apiClient', () => ({
  getSubdomainTenantSlug: () => null,
  api: {
    get: (...a: unknown[]) => apiGet(...a),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  apiDownload: (...a: unknown[]) => apiDownload(...a),
  TENANT_SLUG: 'dr-smith',
}));

const { HoursLogPage } = await import('../practice/HoursLogPage');

const LOG = {
  totals: { totalMinutes: 100, clientMinutes: 100, supervisionMinutes: 0, byCategory: {} },
  target: null,
  entries: [
    { id: '1', date: '2026-11-03T00:00:00.000Z', durationMinutes: 50, category: 'DIRECT_CLIENT', source: 'MANUAL', clientName: 'Ada Ola', clientProfileId: '40', notes: null, supervisorName: null },
    { id: '2', date: '2026-10-02T00:00:00.000Z', durationMinutes: 50, category: 'SUPERVISION', source: 'MANUAL', clientName: null, clientProfileId: null, notes: null, supervisorName: 'Dr. Bello' },
  ],
};

const today = new Date().toISOString().slice(0, 10);

beforeEach(() => {
  apiGet.mockReset().mockResolvedValue([]);
  apiGet.mockImplementation((p: string) =>
    Promise.resolve(p === '/v1/hours' ? LOG : []),
  );
  apiDownload.mockReset().mockResolvedValue(undefined);
});
afterEach(cleanup);

async function openDialog() {
  renderWithApp(<HoursLogPage />);
  fireEvent.click(await screen.findByRole('button', { name: /Export/ }));
  await screen.findByRole('dialog');
}

describe('the hours export dialog', () => {
  it('opens with the earliest entry to today as the dates', async () => {
    await openDialog();
    expect((screen.getByLabelText('From') as HTMLInputElement).value).toBe('2026-10-02');
    expect((screen.getByLabelText('To') as HTMLInputElement).value).toBe(today);
  });

  it('defaults to minimal detail and client initials', async () => {
    await openDialog();
    expect((screen.getByRole('radio', { name: /Minimal/ }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole('radio', { name: 'Initials' }) as HTMLInputElement).checked).toBe(true);
  });

  it('says the notes are confidential and the export is recorded', async () => {
    await openDialog();
    expect(screen.getByRole('radio', { name: /With signed session notes/ })).toBeTruthy();
    expect(screen.getByText(/confidential/i).textContent).toMatch(/recorded/i);
  });

  it('downloads the PDF with the default choices', async () => {
    await openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await waitFor(() =>
      expect(apiDownload).toHaveBeenCalledWith(
        `/v1/hours/export.pdf?from=2026-10-02&to=${today}&detail=minimal&names=initials`,
        expect.stringMatching(/\.pdf$/),
      ),
    );
  });

  it('sends the chosen range, detail and names', async () => {
    await openDialog();
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-01-05' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-02-01' } });
    fireEvent.click(screen.getByRole('radio', { name: /With signed session notes/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Full names' }));
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await waitFor(() =>
      expect(apiDownload).toHaveBeenCalledWith(
        '/v1/hours/export.pdf?from=2026-01-05&to=2026-02-01&detail=detailed&names=full',
        expect.stringMatching(/\.pdf$/),
      ),
    );
  });

  it('requires both dates', async () => {
    await openDialog();
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    const alert = await screen.findByText(/choose both dates/i);
    expect(alert.textContent).toMatch(/choose both dates/i);
    expect(apiDownload).not.toHaveBeenCalled();
  });

  it('refuses a From after the To', async () => {
    await openDialog();
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-05-10' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-05-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect(await screen.findByText(/on or before/i)).toBeTruthy();
    expect(apiDownload).not.toHaveBeenCalled();
  });

  it('keeps the button off while working', async () => {
    let release: () => void = () => undefined;
    apiDownload.mockImplementationOnce(() => new Promise<void>((res) => { release = res; }));
    await openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect((screen.getByRole('button', { name: /Preparing/ }) as HTMLButtonElement).disabled).toBe(true);
    release();
  });

  it('shows the API’s message in the dialog on failure', async () => {
    apiDownload.mockRejectedValueOnce(new Error('The practice cannot see this range'));
    await openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect(await screen.findByText('The practice cannot see this range')).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('closes on Escape', async () => {
    await openDialog();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('the CSV download stays', () => {
  it('downloads the CSV without detail', async () => {
    renderWithApp(<HoursLogPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'CSV' }));
    await waitFor(() =>
      expect(apiDownload).toHaveBeenCalledWith('/v1/hours/export.csv', expect.stringMatching(/\.csv$/)),
    );
  });

  it('adds names=full when the full names box is ticked', async () => {
    renderWithApp(<HoursLogPage />);
    fireEvent.click(await screen.findByLabelText('Full client names'));
    fireEvent.click(screen.getByRole('button', { name: 'CSV' }));
    await waitFor(() =>
      expect(apiDownload).toHaveBeenCalledWith('/v1/hours/export.csv?names=full', expect.stringMatching(/\.csv$/)),
    );
  });
});
