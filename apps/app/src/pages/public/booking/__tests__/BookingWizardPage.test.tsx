import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor, within } from '../../../../test/renderWithApp';

const get = vi.fn();
const post = vi.fn();
vi.mock('../../../../utils/apiClient', () => ({
  api: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
  apiRequest: vi.fn(),
  API_BASE: 'https://api.x',
  getSubdomainTenantSlug: () => 'smith',
}));
const logout = vi.fn().mockResolvedValue(undefined);
let me: Record<string, unknown> | null;
vi.mock('../../../../context/AuthContext', () => ({
  useAuth: () => ({ profile: me, isAuthenticated: !!me, logout, login: vi.fn() }),
}));
const { BookingWizardPage } = await import('../BookingWizardPage');

const practice = { id: '27', name: 'Smith Therapy & Wellness', logoUrl: null, primaryColor: '#24614F', secondaryColor: '#8A5A3C', publicEmail: 'hi@smith.ng', publicPhone: '080', address: null, city: 'Lagos', cancellationHours: 24 };
const twoServices = [
  { id: '1', title: 'Initial consultation', durationMinutes: 30, priceKobo: '1500000' },
  { id: '2', title: 'Individual therapy', durationMinutes: 50, priceKobo: '3500000' },
];
// Thursday 1 Oct 2026 is "today"; the slot is Tue 6 Oct, 11:30 WAT.
const slot = { id: '5', serviceId: null, therapistName: 'Sarah Smith', therapistTitle: 'PhD, LCSW', startsAt: '2026-10-06T10:30:00Z', endsAt: '2026-10-06T11:20:00Z', channel: 'VIDEO' };
const booked = { bookingId: '900', icalToken: 'tok', startsAt: slot.startsAt, endsAt: slot.endsAt, therapistName: 'Sarah Smith', serviceTitle: 'Individual therapy', status: 'PENDING_PAYMENT', paymentUrl: 'https://checkout.paystack.com/x', accessCode: 'ac_123', reference: 'booking-900-1', manualPayment: null };

const CLIENT_NOTICE = {
  key: 'client',
  version: '2026-12-01',
  heading: 'Your information and where it is kept.',
  body: 'Smith Therapy & Wellness uses Therapysts to manage bookings and records.',
  checkboxes: [
    { type: 'health_client', label: 'I consent to Smith Therapy & Wellness recording health information about me to provide my care.' },
    { type: 'transfer_client', label: 'I consent to my information being stored and processed outside Nigeria as described above.' },
  ],
  footer: 'You can withdraw consent at any time by contacting Smith Therapy & Wellness.',
  hash: 'h',
};

function network({ services = twoServices, slots = [slot], bankTransfer = true, slotsAfterReload, consentMissing = [], therapists }: { services?: unknown[]; slots?: unknown[]; bankTransfer?: boolean; slotsAfterReload?: unknown[]; consentMissing?: string[]; therapists?: unknown[] } = {}) {
  let availabilityCalls = 0;
  get.mockImplementation(async (url: string) => {
    if (url === '/v1/consents/mine') return { missing: consentMissing, notice: consentMissing.length ? CLIENT_NOTICE : null };
    if (url === '/v1/tenant/public/info/smith') return practice;
    if (url === '/v1/consult/public/services') return services;
    if (url === '/v1/consult/public/availability') {
      availabilityCalls += 1;
      return availabilityCalls > 1 && slotsAfterReload ? slotsAfterReload : slots;
    }
    if (url === '/v1/intake/public/reviews') return { averageRating: 4.9, count: 32 };
    if (url === '/v1/consult/public/therapists' && therapists) return therapists;
    if (url === '/v1/consult/public/payment-options') return { online: true, bankTransfer };
    throw new Error(`unexpected ${url}`);
  });
}

// Paystack's script is the network boundary for payments.
function paystack(outcome: 'onSuccess' | 'onCancel') {
  const resume = vi.fn((_code: string, cb: Record<string, () => void>) => cb[outcome]());
  (window as any).PaystackPop = vi.fn(() => ({ resumeTransaction: resume }));
  return resume;
}

const cta = (name: RegExp | string) => screen.getByRole('button', { name });

async function reachPay() {
  fireEvent.click(await screen.findByRole('button', { name: /Individual therapy/ }));
  fireEvent.click(cta('Continue'));
  fireEvent.click(await screen.findByRole('button', { name: /Tue, 6 Oct/ }));
  fireEvent.click(screen.getByRole('button', { name: /11:30 AM/ }));
  fireEvent.click(cta('Continue'));
  await screen.findByRole('heading', { name: 'Your details' });
  fireEvent.click(cta('Continue to payment'));
  await screen.findByRole('heading', { name: 'Review and pay' });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-01T08:00:00Z'));
  get.mockReset();
  post.mockReset();
  logout.mockClear();
  me = { id: '40', type: 'user', role: 'CLIENT', firstName: 'Ada', lastName: 'Okafor', email: 'ada@x.com', phone: '0801' };
  delete (window as any).PaystackPop;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('BookingWizardPage', () => {
  it('books and pays online, end to end', async () => {
    network();
    const resume = paystack('onSuccess');
    post.mockImplementation(async (url: string) => {
      if (url === '/v1/consult/public/bookings') return booked;
      if (url === '/v1/consult/public/bookings/900/confirm-payment') return { status: 'CONFIRMED' };
      throw new Error(`unexpected ${url}`);
    });
    renderWithApp(<BookingWizardPage />, { route: '/book' });
    expect(await screen.findByText('Smith Therapy & Wellness')).toBeTruthy();
    await reachPay();
    fireEvent.click(cta('Pay ₦35,000'));
    expect(await screen.findByRole('heading', { name: "You're booked" })).toBeTruthy();
    expect(post).toHaveBeenCalledWith('/v1/consult/public/bookings', expect.objectContaining({ serviceId: '2', availabilityId: '5', phone: '0801' }));
    expect(resume).toHaveBeenCalledWith('ac_123', expect.any(Object));
    expect(post).toHaveBeenCalledWith('/v1/consult/public/bookings/900/confirm-payment', {});
  });

  // GAID Art. 18(1): asked once per practice, before any payment starts.
  it('asks a new client for both consents, separately, before paying', async () => {
    network({ consentMissing: ['health_client', 'transfer_client'] });
    paystack('onSuccess');
    post.mockImplementation(async (url: string) => {
      if (url === '/v1/consult/public/bookings') return booked;
      if (url === '/v1/consult/public/bookings/900/confirm-payment') return { status: 'CONFIRMED' };
      throw new Error(`unexpected ${url}`);
    });
    renderWithApp(<BookingWizardPage />, { route: '/book' });
    await reachPay();
    const health = (await screen.findByLabelText(/recording health information/)) as HTMLInputElement;
    const transfer = screen.getByLabelText(/outside Nigeria/) as HTMLInputElement;
    expect([health.checked, transfer.checked]).toEqual([false, false]);
    expect((cta('Pay ₦35,000') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(health);
    expect((cta('Pay ₦35,000') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(transfer);
    fireEvent.click(cta('Pay ₦35,000'));
    expect(await screen.findByRole('heading', { name: "You're booked" })).toBeTruthy();
    expect(post).toHaveBeenCalledWith('/v1/consult/public/bookings', expect.objectContaining({
      consent: { version: '2026-12-01', accepted: ['health_client', 'transfer_client'] },
    }));
  });

  it('does not ask a client who already consented at this practice', async () => {
    network({ consentMissing: [] });
    renderWithApp(<BookingWizardPage />, { route: '/book' });
    await reachPay();
    expect(screen.queryByLabelText(/recording health information/)).toBeNull();
  });

  // Launch audit 10: a free session waits for the client to confirm their email.
  it('asks for the emailed code on a free session, then books it', async () => {
    network({ services: [{ id: '2', title: 'Individual therapy', durationMinutes: 50, priceKobo: '0' }] });
    let bookingCalls = 0;
    post.mockImplementation(async (url: string) => {
      if (url === '/v1/consult/public/bookings') {
        bookingCalls += 1;
        if (bookingCalls === 1) throw Object.assign(new Error('Confirm your email to book this free session.'), { code: 'EMAIL_CODE_REQUIRED' });
        return { ...booked, status: 'CONFIRMED', accessCode: null };
      }
      if (url === '/v1/auth/booking-code') return { sent: true };
      if (url === '/v1/auth/booking-code/verify') return { verified: true };
      throw new Error(`unexpected ${url}`);
    });
    renderWithApp(<BookingWizardPage />, { route: '/book' });
    expect(await screen.findByRole('heading', { name: 'Pick a time' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /11:30 AM/ }));
    fireEvent.click(cta('Continue'));
    await screen.findByRole('heading', { name: 'Your details' });
    fireEvent.click(cta('Continue'));
    await screen.findByRole('heading', { name: 'Review and confirm' });
    fireEvent.click(cta('Confirm booking'));

    expect(await screen.findByText('Confirm your email to book')).toBeTruthy();
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/auth/booking-code', {}));
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
    fireEvent.click(cta('Confirm and book'));
    expect(await screen.findByRole('heading', { name: "You're booked" })).toBeTruthy();
    expect(post).toHaveBeenCalledWith('/v1/auth/booking-code/verify', { code: '123456' });
    expect(bookingCalls).toBe(2);
  });

  it('opens on the times when the practice has one service, with no way to change it', async () => {
    network({ services: [twoServices[1]] });
    renderWithApp(<BookingWizardPage />, { route: '/book' });
    expect(await screen.findByRole('heading', { name: 'Pick a time' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Change' })).toBeNull();
  });

  it('sends the client back to the times when their time goes before Continue', async () => {
    network({ slotsAfterReload: [] });
    renderWithApp(<BookingWizardPage />, { route: '/book' });
    fireEvent.click(await screen.findByRole('button', { name: /Individual therapy/ }));
    fireEvent.click(cta('Continue'));
    fireEvent.click(await screen.findByRole('button', { name: /Tue, 6 Oct/ }));
    fireEvent.click(screen.getByRole('button', { name: /11:30 AM/ }));
    fireEvent.click(cta('Continue'));
    expect(await screen.findByText('That time was just booked')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Pick a time' })).toBeTruthy();
  });

  it('sends the client back to the times when the booking finds the time gone', async () => {
    network();
    post.mockRejectedValue(new Error('The selected time slot is no longer available'));
    renderWithApp(<BookingWizardPage />, { route: '/book' });
    await reachPay();
    fireEvent.click(cta('Pay ₦35,000'));
    expect(await screen.findByText('That time was just booked')).toBeTruthy();
  });

  it('keeps the booking when the pop-up is closed, and retries it rather than booking twice', async () => {
    network();
    paystack('onCancel');
    post.mockImplementation(async (url: string) => {
      if (url === '/v1/consult/public/bookings') return booked;
      if (url === '/v1/consult/public/bookings/900/pay') return { paymentUrl: 'u', accessCode: 'ac_456', reference: 'booking-900-2' };
      throw new Error(`unexpected ${url}`);
    });
    renderWithApp(<BookingWizardPage />, { route: '/book' });
    await reachPay();
    fireEvent.click(cta('Pay ₦35,000'));
    expect(await screen.findByText("Your payment didn't go through")).toBeTruthy();
    const retry = cta('Try again · ₦35,000');
    paystack('onCancel');
    fireEvent.click(retry);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/consult/public/bookings/900/pay', { email: 'ada@x.com' }));
    expect(post.mock.calls.filter(([url]) => url === '/v1/consult/public/bookings')).toHaveLength(1);
  });

  it('holds the time for a bank transfer and shows the reference', async () => {
    network();
    post.mockResolvedValue({ ...booked, status: 'PENDING_PAYMENT', paymentUrl: null, accessCode: null, manualPayment: { bankName: 'GTBank', accountName: 'Smith Therapy', accountNumber: '0123456789', reference: 'UD-900', amountKobo: '3500000', holdExpiresAt: '2026-10-03T08:00:00Z' } });
    renderWithApp(<BookingWizardPage />, { route: '/book' });
    await reachPay();
    fireEvent.click(screen.getByRole('radio', { name: /Bank transfer/ }));
    fireEvent.click(cta('Hold my time'));
    expect(await screen.findByRole('heading', { name: 'Your time is held' })).toBeTruthy();
    expect(screen.getByText('UD-900')).toBeTruthy();
    expect(post).toHaveBeenCalledWith('/v1/consult/public/bookings', expect.objectContaining({ paymentMethod: 'MANUAL' }));
  });

  it('asks a signed-out client to sign in before going on', async () => {
    me = null;
    network();
    renderWithApp(<BookingWizardPage />, { route: '/book' });
    fireEvent.click(await screen.findByRole('button', { name: /Individual therapy/ }));
    fireEvent.click(cta('Continue'));
    fireEvent.click(await screen.findByRole('button', { name: /Tue, 6 Oct/ }));
    fireEvent.click(screen.getByRole('button', { name: /11:30 AM/ }));
    fireEvent.click(cta('Continue'));
    await screen.findByRole('heading', { name: 'Your details' });
    expect(screen.getByRole('button', { name: 'Create account' })).toBeTruthy();
    // The account form's own button is the only way on: no second, disabled Continue.
    expect(screen.queryByRole('button', { name: 'Continue to payment' })).toBeNull();
  });

  it('opens at the start when the address asks for a later step it cannot show yet', async () => {
    network();
    renderWithApp(<BookingWizardPage />, { route: '/book?step=pay' });
    expect(await screen.findByRole('heading', { name: 'Choose a session' })).toBeTruthy();
  });

  it('shows the practice brand and rating in the header', async () => {
    network();
    renderWithApp(<BookingWizardPage />, { route: '/book' });
    const header = (await screen.findByText('Smith Therapy & Wellness')).closest('header')!;
    expect(within(header).getByText('ST')).toBeTruthy();
    expect(within(header).getByRole('link', { name: /4.9 · 32 reviews/ })).toBeTruthy();
  });

  it('shows how long the time is held once the booking exists (BKG-09)', async () => {
    network();
    post.mockResolvedValue({ ...booked, holdExpiresAt: '2026-10-01T08:35:00Z' });
    paystack('onCancel');
    renderWithApp(<BookingWizardPage />);
    await reachPay();
    fireEvent.click(cta('Pay ₦35,000'));
    expect((await screen.findByRole('timer')).textContent).toBe('35:00');
  });

  it('a late payment that was refunded returns to the times and says why (BKG-09)', async () => {
    network();
    post.mockImplementation(async (url: string) =>
      url.endsWith('/confirm-payment') ? { status: 'REFUNDED', forms: [] } : { ...booked, holdExpiresAt: '2026-10-01T08:35:00Z' },
    );
    paystack('onSuccess');
    renderWithApp(<BookingWizardPage />);
    await reachPay();
    fireEvent.click(cta('Pay ₦35,000'));
    expect(await screen.findByText(/arrived after this time was taken/i)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Pick a time' })).toBeTruthy();
  });

  // Clinic teams: the client chooses a therapist only when more than one offers the service.
  describe('with a team', () => {
    const kids = { id: '3', title: 'Child & adolescent therapy', durationMinutes: 50, priceKobo: '3000000', therapistIds: ['70', '80'] };
    const adults = { id: '2', title: 'Individual therapy', durationMinutes: 50, priceKobo: '3500000', therapistIds: ['90'] };
    const team = [
      { profileId: '70', firstName: 'Adaeze', lastName: 'Nwosu', credentials: 'Clinical psychologist', publicUsername: 'adaeze', specialties: ['Anxiety'] },
      { profileId: '80', firstName: 'Tobi', lastName: 'Bankole', credentials: 'Counsellor', publicUsername: 'tobi', specialties: [] },
      { profileId: '90', firstName: 'Kunle', lastName: 'Eze', credentials: 'Psychologist', publicUsername: 'kunle', specialties: [] },
    ];
    const at = (id: string, provider: string, iso: string, name: string) => ({ ...slot, id, providerProfileId: provider, therapistName: name, startsAt: iso, endsAt: new Date(new Date(iso).getTime() + 50 * 60_000).toISOString() });
    const slots = [
      at('11', '70', '2026-10-06T10:30:00Z', 'Adaeze Nwosu'),
      at('12', '80', '2026-10-07T10:30:00Z', 'Tobi Bankole'),
      at('13', '90', '2026-10-06T10:30:00Z', 'Kunle Eze'),
    ];

    it('asks who, then shows only that therapist’s times; never a therapist who doesn’t offer it', async () => {
      network({ services: [kids, adults], slots, therapists: team });
      renderWithApp(<BookingWizardPage />, { route: '/book' });
      fireEvent.click(await screen.findByRole('button', { name: /Child & adolescent therapy/ }));
      fireEvent.click(cta('Continue'));
      const group = await screen.findByRole('group', { name: 'Choose your therapist' });
      expect(within(group).getAllByRole('radio')).toHaveLength(2);
      expect(within(group).queryByText('Kunle Eze')).toBeNull();
      // Full profile stays inside this practice's site.
      expect(within(group).getAllByRole('link').map((l) => [l.textContent, l.getAttribute('href')])).toEqual([
        ['Full profile: Adaeze Nwosu', '/team/adaeze'],
        ['Full profile: Tobi Bankole', '/team/tobi'],
      ]);
      fireEvent.click(within(group).getByLabelText(/Adaeze Nwosu/));
      expect(await screen.findByText(/Times with/)).toBeTruthy();
      expect(screen.getByRole('button', { name: /Tue, 6 Oct/ })).toBeTruthy();
      // Tobi's day has no times with Adaeze.
      const wed = screen.getByRole('button', { name: /Wed, 7 Oct/ }) as HTMLButtonElement;
      expect(wed.disabled || wed.getAttribute('aria-disabled') === 'true').toBe(true);
    });

    // Decision 9: the client picks a time; the practice assigns who.
    it('"Any available therapist" shows everyone’s times once each and leaves the choice to the practice', async () => {
      network({ services: [{ ...kids, anyTherapist: true }, adults], slots: [...slots, at('14', '80', '2026-10-06T10:30:00Z', 'Tobi Bankole')], therapists: team });
      paystack('onSuccess');
      post.mockImplementation(async (url: string) => {
        if (url === '/v1/consult/public/bookings') return { ...booked, therapistName: 'Tobi Bankole' };
        if (url === '/v1/consult/public/bookings/900/confirm-payment') return { status: 'CONFIRMED' };
        throw new Error(`unexpected ${url}`);
      });
      renderWithApp(<BookingWizardPage />, { route: '/book' });
      fireEvent.click(await screen.findByRole('button', { name: /Child & adolescent therapy/ }));
      fireEvent.click(cta('Continue'));
      const group = await screen.findByRole('group', { name: 'Choose your therapist' });
      fireEvent.click(within(group).getByLabelText(/Any available therapist/));
      expect((await screen.findByText(/Times with/)).textContent).toContain('any available therapist');
      expect((screen.getByRole('button', { name: /Wed, 7 Oct/ }) as HTMLButtonElement).disabled).toBe(false);
      fireEvent.click(screen.getByRole('button', { name: /Tue, 6 Oct/ }));
      expect(screen.getAllByRole('button', { name: /11:30 AM/ })).toHaveLength(1);
      fireEvent.click(screen.getByRole('button', { name: /11:30 AM/ }));
      fireEvent.click(cta('Continue'));
      await screen.findByRole('heading', { name: 'Your details' });
      fireEvent.click(cta('Continue to payment'));
      await screen.findByRole('heading', { name: 'Review and pay' });
      fireEvent.click(cta('Pay ₦30,000'));
      expect(await screen.findByRole('heading', { name: "You're booked" })).toBeTruthy();
      expect(post).toHaveBeenCalledWith('/v1/consult/public/bookings', expect.objectContaining({ serviceId: '3', availabilityId: '11', anyTherapist: true }));
    });

    it('goes straight to the times when only one therapist offers the service', async () => {
      network({ services: [kids, adults], slots, therapists: team });
      renderWithApp(<BookingWizardPage />, { route: '/book' });
      fireEvent.click(await screen.findByRole('button', { name: /Individual therapy/ }));
      fireEvent.click(cta('Continue'));
      expect(await screen.findByRole('button', { name: /Tue, 6 Oct/ })).toBeTruthy();
      expect(screen.queryByRole('group', { name: 'Choose your therapist' })).toBeNull();
    });

    it('?therapist= arrives with that therapist chosen; an unknown one is ignored', async () => {
      network({ services: [kids, adults], slots, therapists: team });
      renderWithApp(<BookingWizardPage />, { route: '/book?therapist=tobi' });
      fireEvent.click(await screen.findByRole('button', { name: /Child & adolescent therapy/ }));
      fireEvent.click(cta('Continue'));
      expect((await screen.findByText(/Times with/)).textContent).toContain('Tobi Bankole');
      cleanup();
      network({ services: [kids, adults], slots, therapists: team });
      renderWithApp(<BookingWizardPage />, { route: '/book?therapist=nobody' });
      fireEvent.click(await screen.findByRole('button', { name: /Child & adolescent therapy/ }));
      fireEvent.click(cta('Continue'));
      expect(await screen.findByRole('group', { name: 'Choose your therapist' })).toBeTruthy();
    });
  });
});
