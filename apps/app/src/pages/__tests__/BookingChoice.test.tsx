import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../test/renderWithApp';

/* §6.9: choosing how clients book from the profile. Only the network is stubbed. */
let booking: any;
const get = vi.fn(async (..._a: unknown[]) => booking);
const put = vi.fn();
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) } };
});
let auth: any = null;
vi.mock('../../context/AuthContext', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../context/AuthContext')>();
  return { ...real, useOptionalAuth: () => auth };
});
const { BookingChoice } = await import('../practice/profile/BookingChoice');

const info = (over = {}) => ({ mode: 'NONE', externalBookingUrl: null, deskReady: false, deskMissing: ['service', 'availability'], deskSlug: null, deskBookingUrl: null, ...over });

afterEach(() => {
  cleanup();
  put.mockReset();
});

describe('how clients book', () => {
  it('lists booking through Therapysts first, as recommended, then own link and contact only', async () => {
    booking = info();
    auth = { profile: { onboardingIntent: 'PRACTICE' } };
    renderWithApp(<BookingChoice />);
    const radios = await screen.findAllByRole('radio');
    expect(radios.map((r) => (r as HTMLInputElement).value)).toEqual(['DESK', 'EXTERNAL', 'NONE']);
    expect(screen.getByText('Recommended')).toBeTruthy();
    expect((screen.getByRole('radio', { name: /Contact only/ }) as HTMLInputElement).checked).toBe(true);
  });

  it('offers the set-up instead of saving while the practice cannot take bookings', async () => {
    booking = info({ deskMissing: ['availability'] });
    auth = { profile: { onboardingIntent: 'PRACTICE' } };
    renderWithApp(
      <Routes>
        <Route path="/" element={<BookingChoice />} />
        <Route path="/dashboard/settings/availability" element={<p>Open times</p>} />
      </Routes>,
    );
    fireEvent.click(await screen.findByRole('radio', { name: /Clients book through Therapysts/ }));
    expect(screen.getByText('To take bookings here, add the times you are open.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Save booking choice' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Set up booking · takes about 5 minutes' }));
    expect(await screen.findByText('Open times')).toBeTruthy();
  });

  it('saves the profile before leaving for set-up, and stays when that save fails', async () => {
    booking = info({ deskMissing: ['availability'] });
    auth = { profile: { onboardingIntent: 'PRACTICE' } };
    const saveFirst = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    renderWithApp(
      <Routes>
        <Route path="/" element={<BookingChoice saveFirst={saveFirst} />} />
        <Route path="/dashboard/settings/availability" element={<p>Open times</p>} />
      </Routes>,
    );
    fireEvent.click(await screen.findByRole('radio', { name: /Clients book through Therapysts/ }));
    const setUp = screen.getByRole('button', { name: 'Set up booking · takes about 5 minutes' });

    fireEvent.click(setUp);
    await waitFor(() => expect(saveFirst).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Open times')).toBeNull();

    fireEvent.click(setUp);
    expect(await screen.findByText('Open times')).toBeTruthy();
  });

  it('saves an own booking link', async () => {
    booking = info();
    auth = { profile: { onboardingIntent: 'PRACTICE' } };
    put.mockResolvedValue(info({ mode: 'EXTERNAL', externalBookingUrl: 'https://cal.example/f' }));
    renderWithApp(<BookingChoice />);
    fireEvent.click(await screen.findByRole('radio', { name: /Use my own booking link/ }));
    fireEvent.change(screen.getByLabelText(/Your booking link/), { target: { value: 'https://cal.example/f' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save booking choice' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/v1/practitioner-profile/me/booking', { mode: 'EXTERNAL', externalBookingUrl: 'https://cal.example/f' }));
  });

  it('saves booking through Therapysts once ready, and shows where the Book button goes', async () => {
    booking = info({ deskReady: true, deskMissing: [] });
    auth = { profile: { onboardingIntent: 'PRACTICE' } };
    put.mockResolvedValue(info({ mode: 'DESK', deskReady: true, deskMissing: [], deskBookingUrl: 'https://folake.example.test/book' }));
    renderWithApp(<BookingChoice />);
    fireEvent.click(await screen.findByRole('radio', { name: /Clients book through Therapysts/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save booking choice' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/v1/practitioner-profile/me/booking', { mode: 'DESK' }));
    expect(await screen.findByRole('link', { name: 'https://folake.example.test/book' })).toBeTruthy();
  });

  describe('confirm or rename the booking address (§6.2)', () => {
    it('shows the current address when booking through Therapysts is chosen', async () => {
      booking = info({ deskReady: true, deskMissing: [], deskSlug: 'folake' });
      auth = { profile: { onboardingIntent: 'PRACTICE' } };
      renderWithApp(<BookingChoice />);
      fireEvent.click(await screen.findByRole('radio', { name: /Clients book through Therapysts/ }));
      const field = (await screen.findByLabelText(/Your booking address/)) as HTMLInputElement;
      expect(field.value).toBe('folake');
      expect(screen.getByText(/folake\.therapysts\.app\/book/)).toBeTruthy();
    });

    it('sends the new address with the DESK switch', async () => {
      booking = info({ deskReady: true, deskMissing: [], deskSlug: 'folake' });
      auth = { profile: { onboardingIntent: 'PRACTICE' } };
      put.mockResolvedValue(
        info({ mode: 'DESK', deskReady: true, deskMissing: [], deskSlug: 'folake-therapy', deskBookingUrl: 'https://folake-therapy.therapysts.app/book' }),
      );
      renderWithApp(<BookingChoice />);
      fireEvent.click(await screen.findByRole('radio', { name: /Clients book through Therapysts/ }));
      fireEvent.change(await screen.findByLabelText(/Your booking address/), { target: { value: 'folake-therapy' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save booking choice' }));
      await waitFor(() =>
        expect(put).toHaveBeenCalledWith('/v1/practitioner-profile/me/booking', { mode: 'DESK', slug: 'folake-therapy' }),
      );
    });

    it('says the old address keeps working when the address is changed', async () => {
      booking = info({ deskReady: true, deskMissing: [], deskSlug: 'folake' });
      auth = { profile: { onboardingIntent: 'PRACTICE' } };
      renderWithApp(<BookingChoice />);
      fireEvent.click(await screen.findByRole('radio', { name: /Clients book through Therapysts/ }));
      fireEvent.change(await screen.findByLabelText(/Your booking address/), { target: { value: 'folake-therapy' } });
      expect(screen.getByText(/the old address keeps working/)).toBeTruthy();
    });

    it('shows the server error when the new address is taken', async () => {
      booking = info({ deskReady: true, deskMissing: [], deskSlug: 'folake' });
      auth = { profile: { onboardingIntent: 'PRACTICE' } };
      put.mockRejectedValue(new Error('That booking address is taken. Please choose another.'));
      renderWithApp(<BookingChoice />);
      fireEvent.click(await screen.findByRole('radio', { name: /Clients book through Therapysts/ }));
      fireEvent.change(await screen.findByLabelText(/Your booking address/), { target: { value: 'taken' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save booking choice' }));
      expect(await screen.findByText(/That booking address is taken/)).toBeTruthy();
    });
  });

  describe('the practice clients book through (All practices)', () => {
    const two = (over = {}) =>
      info({
        deskReady: true,
        deskMissing: [],
        deskSlug: 'folake',
        practice: { profileId: '70', name: 'Folake Therapy', role: 'OWNER' },
        practices: [
          { profileId: '70', name: 'Folake Therapy', role: 'OWNER' },
          { profileId: '71', name: 'Calm Clinic', role: 'THERAPIST' },
        ],
        canRenameSlug: true,
        ...over,
      });

    it('asks which practice, checks that one, and saves it; a therapist there cannot rename its address', async () => {
      booking = two();
      auth = { profile: { id: '70', onboardingIntent: 'PRACTICE' } };
      put.mockResolvedValue(two({ mode: 'DESK', practice: { profileId: '71', name: 'Calm Clinic', role: 'THERAPIST' }, deskSlug: 'calm', canRenameSlug: false }));
      renderWithApp(<BookingChoice />);
      fireEvent.click(await screen.findByRole('radio', { name: /Clients book through Therapysts/ }));
      booking = two({ practice: { profileId: '71', name: 'Calm Clinic', role: 'THERAPIST' }, deskSlug: 'calm', canRenameSlug: false });
      fireEvent.change(screen.getByLabelText(/Clients book you through/), { target: { value: '71' } });
      await waitFor(() => expect(get).toHaveBeenCalledWith('/v1/practitioner-profile/me/booking?practice=71'));
      expect(await screen.findByText(/Clients book you at calm\./)).toBeTruthy();
      expect(screen.queryByText(/owner/)).toBeNull();
      expect(screen.queryByLabelText(/Your booking address/)).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Save booking choice' }));
      await waitFor(() => expect(put).toHaveBeenCalledWith('/v1/practitioner-profile/me/booking', { mode: 'DESK', practice: '71' }));
    });

    it('sets up booking at the chosen practice, switching there', async () => {
      booking = two({ deskReady: false, deskMissing: ['availability'], practice: { profileId: '71', name: 'Calm Clinic', role: 'THERAPIST' }, canRenameSlug: false });
      auth = { profile: { id: '70', onboardingIntent: 'PRACTICE' } };
      renderWithApp(
        <Routes>
          <Route path="/" element={<BookingChoice />} />
          <Route path="/dashboard/settings/availability" element={<p>Open times</p>} />
        </Routes>,
      );
      fireEvent.click(await screen.findByRole('radio', { name: /Clients book through Therapysts/ }));
      expect(screen.getByText(/To take bookings at Calm Clinic, add the times you are open/)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: /Set up booking/ }));
      expect(await screen.findByText('Open times')).toBeTruthy();
    });
  });
});
