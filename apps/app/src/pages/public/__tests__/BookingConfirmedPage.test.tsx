import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { cleanup, fireEvent, renderWithApp, screen } from '../../../test/renderWithApp';

const post = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../utils/apiClient')>();
  return { ...real, api: { ...real.api, post: (...a: unknown[]) => post(...a) } };
});

const { BookingConfirmedPage } = await import('../BookingConfirmedPage');

function Where() {
  const location = useLocation();
  return <p>{`${location.pathname} ${JSON.stringify(location.state ?? {})}`}</p>;
}

function renderConfirmed(state: unknown) {
  return renderWithApp(
    <Routes>
      <Route path="/" element={<Navigate to="/booking/confirmed" replace state={state} />} />
      <Route path="/booking/confirmed" element={<BookingConfirmedPage />} />
      <Route path="/client/create-account" element={<Where />} />
      <Route path="/login" element={<Where />} />
    </Routes>,
    { route: '/' },
  );
}

const paidBooking = {
  bookingId: '900',
  icalToken: 'tok',
  startsAt: '2099-10-06T10:30:00Z',
  endsAt: '2099-10-06T11:20:00Z',
  serviceTitle: 'Individual therapy',
  therapistName: 'Sarah Smith',
  format: 'ONLINE',
  status: 'CONFIRMED',
};

const manualPayment = {
  bankName: 'GTBank',
  accountName: 'Smith Therapy',
  accountNumber: '0123456789',
  amountKobo: '3500000',
  reference: 'UD-900',
  holdExpiresAt: '2099-10-03T10:00:00Z',
  instructions: null,
};

beforeEach(() => {
  post.mockReset();
  post.mockResolvedValue({});
});

afterEach(cleanup);

describe('the booking confirmed page', () => {
  it('shows the booked session, its reference, and the calendar and sign in actions', async () => {
    renderConfirmed({ booking: paidBooking, fullName: 'Ada Obi', email: 'ada@example.com' });
    expect(await screen.findByRole('heading', { name: 'Your session is booked' })).toBeTruthy();
    expect(screen.getByText(/Now create your client account so you can sign in/)).toBeTruthy();
    expect(screen.getByText('Sarah Smith')).toBeTruthy();
    expect(screen.getByText('Individual therapy')).toBeTruthy();
    expect(screen.getByText('CONFIRMED')).toBeTruthy();
    expect(screen.getByText('900')).toBeTruthy();
    const date = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(paidBooking.startsAt));
    const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(paidBooking.startsAt));
    expect(screen.getByText(date)).toBeTruthy();
    expect(screen.getByText(time)).toBeTruthy();
    const calendar = screen.getByRole('link', { name: /Add to Calendar/ });
    expect(calendar.getAttribute('href')).toContain('/v1/calendar/bookings/900/ical?token=tok');
    const signIn = screen.getByRole('link', { name: /Already have an account\? Sign in/ });
    expect(signIn.getAttribute('href')).toBe('/login');
    expect(screen.getByRole('button', { name: /Opens at/ })).toBeTruthy();
  });

  it('creates the client account route with the name and email from the booking', async () => {
    renderConfirmed({ booking: paidBooking, fullName: 'Ada Obi', email: 'ada@example.com' });
    fireEvent.click(await screen.findByRole('button', { name: /Create client account/ }));
    const where = await screen.findByText(/\/client\/create-account/);
    expect(where.textContent).toBe('/client/create-account {"fullName":"Ada Obi","email":"ada@example.com"}');
  });

  it('holds a transfer booking and records that the transfer was sent', async () => {
    renderConfirmed({ booking: { ...paidBooking, manualPayment }, fullName: 'Ada Obi', email: 'ada@example.com' });
    expect(await screen.findByRole('heading', { name: 'Your time is held' })).toBeTruthy();
    expect(screen.getByText(/Send the transfer below to confirm it/)).toBeTruthy();
    expect(screen.getByText('AWAITING TRANSFER')).toBeTruthy();
    expect(screen.getByText('GTBank')).toBeTruthy();
    expect(screen.getByText('0123456789')).toBeTruthy();
    expect(screen.getByText(/35,000/)).toBeTruthy();
    expect(screen.getByText('UD-900')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'I have sent the transfer' }));
    expect(await screen.findByText('You told the practice you have paid. They will confirm your session when it arrives.')).toBeTruthy();
    expect(post).toHaveBeenCalledWith('/v1/consult/public/bookings/900/transfer-sent', { email: 'ada@example.com' });
  });

  it('shows the refusal when the transfer report cannot be recorded', async () => {
    post.mockRejectedValue(new Error('We could not record that.'));
    renderConfirmed({ booking: { ...paidBooking, manualPayment }, fullName: 'Ada Obi', email: 'ada@example.com' });
    fireEvent.click(await screen.findByRole('button', { name: 'I have sent the transfer' }));
    expect(await screen.findByText('We could not record that.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'I have sent the transfer' })).toBeTruthy();
  });

  it('offers no join button for an in person session', async () => {
    renderWithApp(<BookingConfirmedPage preview={{ ...paidBooking, format: 'IN_PERSON' }} />);
    expect(await screen.findByRole('heading', { name: 'Your session is booked' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Opens at/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Join session/ })).toBeNull();
  });

  it('says plainly that no booking confirmation was found', async () => {
    renderConfirmed({});
    expect(await screen.findByText('No booking confirmation found.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Create client account/ })).toBeNull();
  });
});
