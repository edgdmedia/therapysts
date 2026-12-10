import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor, within } from '../../../../test/renderWithApp';

const get = vi.fn();
const put = vi.fn();
const patch = vi.fn();
vi.mock('../../../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../utils/apiClient')>();
  return {
    ...real,
    api: {
      ...real.api,
      get: (...a: unknown[]) => get(...a),
      put: (...a: unknown[]) => put(...a),
      patch: (...a: unknown[]) => patch(...a),
    },
  };
});
const { ServicesSettingsPage } = await import('../ServicesSettingsPage');

/** One service, open to everyone until the practice says otherwise. */
const service = (therapistIds: string[] | null) => ({
  id: '7',
  title: 'Child & adolescent therapy',
  description: null,
  durationMinutes: 50,
  priceKobo: '3000000',
  isActive: true,
  formats: [{ format: 'ONLINE', priceKobo: '3000000', isActive: true }],
  therapistIds,
});

/** Two therapists, an admin who is not one, and an invite nobody can offer a service to. */
const TEAM = [
  { kind: 'member', id: '11', firstName: 'Jane', lastName: 'Doe', role: 'THERAPIST', status: 'active', isTherapist: true, specialty: 'Child psychologist', email: 'jane@practice.ng' },
  { kind: 'member', id: '12', firstName: 'Ada', lastName: 'Brown', role: 'THERAPIST', status: 'active', isTherapist: true, specialty: 'Family therapy', email: 'ada@practice.ng' },
  { kind: 'member', id: '13', firstName: 'Sol', lastName: 'Bello', role: 'ADMIN', status: 'active', isTherapist: false, email: 'sol@practice.ng' },
  { kind: 'invite', id: 'invite-1', firstName: null, lastName: null, role: 'THERAPIST', status: 'pending', isTherapist: true, email: 'soon@practice.ng' },
];

const checked = (el: HTMLElement) => (el as HTMLInputElement).checked;

function render(therapistIds: string[] | null = null, team = TEAM) {
  get.mockImplementation((path: string) =>
    Promise.resolve(String(path).startsWith('/v1/tenant/staff') ? team : [service(therapistIds)]),
  );
  return renderWithApp(<ServicesSettingsPage />);
}

beforeEach(() => {
  get.mockReset();
  put.mockReset().mockResolvedValue({ therapistIds: ['11'] });
});
afterEach(cleanup);

describe('who offers a service', () => {
  it('offers it to everyone by default, and says so on the service', async () => {
    render(null);
    await screen.findByText('Child & adolescent therapy');
    expect(checked(screen.getByRole('radio', { name: /everyone in the practice/i }))).toBe(true);
    expect(checked(screen.getByRole('radio', { name: /chosen therapists/i }))).toBe(false);
    expect(screen.getByText('Everyone')).toBeTruthy();
  });

  it('shows the chosen therapists by name on the service', async () => {
    render(['11', '12']);
    await screen.findByText('Child & adolescent therapy');
    expect(screen.getByText('Jane Doe, Ada Brown')).toBeTruthy();
    expect(checked(screen.getByRole('radio', { name: /chosen therapists/i }))).toBe(true);
  });

  it('saves the ids of the therapists ticked', async () => {
    render(null);
    fireEvent.click(await screen.findByRole('radio', { name: /chosen therapists/i }));
    // The therapist list arrives after the choice; on a busy machine, later.
    fireEvent.click(await screen.findByRole('checkbox', { name: /Jane Doe/i }));
    expect(screen.getByText('One therapist: clients go straight to their times.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith('/v1/consult/services/7/therapists', { therapistIds: ['11'] }),
    );
    // Saved, so there is nothing left to save.
    await waitFor(() => expect(screen.queryByRole('button', { name: /^save$/i })).toBeNull());
  });

  it('sends an empty list for everyone', async () => {
    put.mockResolvedValue({ therapistIds: null });
    render(['11', '12']);
    fireEvent.click(await screen.findByRole('radio', { name: /everyone in the practice/i }));
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/v1/consult/services/7/therapists', { therapistIds: [] }));
    await waitFor(() => expect(screen.getByText('Everyone')).toBeTruthy());
  });

  it('explains what the choice means for the client', async () => {
    render(null);
    fireEvent.click(await screen.findByRole('radio', { name: /chosen therapists/i }));
    // The therapist list arrives after the choice; on a busy machine, later.
    fireEvent.click(await screen.findByRole('checkbox', { name: /Jane Doe/i }));
    expect(screen.getByText('One therapist: clients go straight to their times.')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: /Ada Brown/i }));
    expect(screen.getByText('2 therapists: clients choose one when they book.')).toBeTruthy();
  });

  it('disables Save while no therapist is chosen', async () => {
    render(null);
    fireEvent.click(await screen.findByRole('radio', { name: /chosen therapists/i }));
    expect(screen.getByText('Choose at least one therapist, or offer it to everyone.')).toBeTruthy();
    expect((screen.getByRole('button', { name: /^save$/i }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(await screen.findByRole('checkbox', { name: /Jane Doe/i }));
    expect((screen.getByRole('button', { name: /^save$/i }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('hides the control when the practice has only one therapist', async () => {
    render(null, TEAM.slice(0, 1));
    await screen.findByText('Child & adolescent therapy');
    expect(screen.queryByText('Who offers this')).toBeNull();
    expect(screen.queryByRole('radio', { name: /everyone in the practice/i })).toBeNull();
  });

  it('lists the practice’s therapists, not its admins or pending invites', async () => {
    render(['11']);
    await screen.findByRole('radio', { name: /chosen therapists/i });
    expect(await screen.findByRole('checkbox', { name: /Jane Doe/i })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Ada Brown/i })).toBeTruthy();
    expect(within(screen.getByRole('group', { name: 'Therapists in your practice' })).getAllByRole('checkbox')).toHaveLength(2);
  });

  // Decision 9: off by default, saved as soon as it is ticked.
  it('turns on "Any available therapist" for a service', async () => {
    render(null);
    const box = (await screen.findByRole('checkbox', { name: /Any available therapist/ })) as HTMLInputElement;
    expect(box.checked).toBe(false);
    patch.mockResolvedValue({ ...service(null), anyTherapist: true });
    fireEvent.click(box);
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/v1/consult/services/7', { anyTherapist: true }));
    await waitFor(() => expect((screen.getByRole('checkbox', { name: /Any available therapist/ }) as HTMLInputElement).checked).toBe(true));
  });

  it('shows the API’s own message when the save fails', async () => {
    put.mockRejectedValue(new Error('Choose therapists from your practice.'));
    render(null);
    fireEvent.click(await screen.findByRole('radio', { name: /chosen therapists/i }));
    // The therapist list arrives after the choice; on a busy machine, later.
    fireEvent.click(await screen.findByRole('checkbox', { name: /Jane Doe/i }));
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));
    const alerts = await screen.findAllByText('Choose therapists from your practice.');
    expect(alerts.length).toBeGreaterThan(0);
    // Nothing was saved: the service is still offered to everyone, and the
    // attempt is still on screen to retry.
    expect(screen.getByText('Everyone')).toBeTruthy();
    expect((screen.getByRole('button', { name: /^save$/i }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('stays busy until the save answers', async () => {
    let resolve!: (v: { therapistIds: string[] | null }) => void;
    put.mockImplementation(() => new Promise((r) => { resolve = r; }));
    render(['11', '12']);
    fireEvent.click(await screen.findByRole('checkbox', { name: /Ada Brown/i }));
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));
    expect((screen.getByRole('button', { name: /saving/i }) as HTMLButtonElement).disabled).toBe(true);
    resolve({ therapistIds: ['11'] });
    await waitFor(() => expect(screen.queryByRole('button', { name: /^cancel$/i })).toBeNull());
    expect(put).toHaveBeenCalledWith('/v1/consult/services/7/therapists', { therapistIds: ['11'] });
  });
});
