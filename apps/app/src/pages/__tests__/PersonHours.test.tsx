import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../test/renderWithApp';

const get = vi.fn();
const put = vi.fn();
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) } };
});
const { PersonHours } = await import('../practice/settings/PersonHours');

const payload = {
  practices: [
    { tenantId: '1', profileId: '10', name: 'Ada Practice', cancellationHours: 24, sessionLengthMinutes: 50, gapMinutes: 10, offersOnline: true, offersInPerson: true, locations: [{ id: '4', name: 'Lekki' }] },
    { tenantId: '2', profileId: '20', name: 'Calm Clinic', cancellationHours: 48, sessionLengthMinutes: 60, gapMinutes: 0, offersOnline: true, offersInPerson: false, locations: [] },
  ],
  hours: [{ weekday: 0, start: '09:00', end: '13:00', tenantId: null, formats: ['ONLINE'], locationId: null }],
};

afterEach(() => {
  cleanup();
  get.mockReset();
  put.mockReset();
});

describe('Availability, all practices: one diary', () => {
  it('sets hours for any practice or one practice, with in person only where that practice allows it', async () => {
    get.mockResolvedValue(payload);
    put.mockImplementation(async (_url: string, body: any) => ({ ...payload, hours: body.hours }));
    renderWithApp(<PersonHours />);

    const where = (await screen.findByLabelText('Monday 09:00 where')) as HTMLSelectElement;
    expect(where.value).toBe('');
    expect(screen.queryByLabelText('In person')).toBeNull(); // "any practice" is online only

    fireEvent.click(screen.getByText((_, el) => el?.tagName === 'BUTTON' && el.textContent?.trim() === 'Add hours on Tuesday'));
    fireEvent.change(screen.getByLabelText('Tuesday 09:00 where'), { target: { value: '1' } });
    fireEvent.click(screen.getByLabelText('In person'));
    expect((screen.getByLabelText('Tuesday 09:00 location') as HTMLSelectElement).value).toBe('4');

    fireEvent.click(screen.getByRole('button', { name: /Save hours/ }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put.mock.calls[0][0]).toBe('/v1/consult/me/hours');
    expect(put.mock.calls[0][1].hours[1]).toEqual({ weekday: 1, start: '09:00', end: '13:00', tenantId: '1', formats: ['ONLINE', 'IN_PERSON'], locationId: '4' });
    expect(screen.getByText('60 min sessions')).toBeTruthy();
  });

  it('shows each practice’s booking rules, to change at that practice', async () => {
    get.mockResolvedValue(payload);
    renderWithApp(<PersonHours />);
    const link = await screen.findByRole('link', { name: 'Change at Calm Clinic' });
    expect(link.getAttribute('href')).toBe('/dashboard/settings/availability?practice=20');
    expect(screen.getByText('48 hours notice')).toBeTruthy();
  });
});
