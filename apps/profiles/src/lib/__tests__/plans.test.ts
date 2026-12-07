import { describe, expect, it, vi } from 'vitest';
import { profilesConfig } from '../config';
import {
  COMPARE_INCLUDED,
  COMPARE_NOT_INCLUDED,
  fetchPlans,
  planComparison,
  planFeatures,
  planHighlights,
  type Plan,
} from '../plans';

const base: Plan = {
  tier: 'FREE', name: 'Free', monthlyKobo: 0, monthlyPrice: '₦0', monthlyBookingLimit: 10, platformFeePercent: 5,
  bankTransferPayments: false, customDomain: false, staffRoles: [], googleCalendarSync: false, profilePdf: false,
};

describe('plans', () => {
  it('describes a plan from its entitlements only', () => {
    expect(planFeatures({ ...base, assessments: ['PHQ-9', 'GAD-7'] })).toEqual([
      'Professional profile, link and QR code', 'Up to 10 bookings a month', 'Paystack payments (5% platform fee)', 'Notes, intake, PHQ-9 and GAD-7',
    ]);
    const clinic = planFeatures({ ...base, tier: 'CLINIC', monthlyBookingLimit: null, platformFeePercent: 0, bankTransferPayments: true, customDomain: true, staffRoles: ['ADMIN', 'RECEPTIONIST', 'THERAPIST'], googleCalendarSync: true, profilePdf: true });
    expect(clinic).toContain('Unlimited bookings');
    expect(clinic).toContain('0% platform fee');
    expect(clinic).toContain('Therapist logins, each with their own bookings, hours and calendar');
    expect(clinic).not.toContain("Documents under your practice's name alone");
    expect(planFeatures({ ...base, tier: 'CLINIC', unbrandedDocuments: true })).toContain("Documents under your practice's name alone");
    expect(clinic).toContain('Admin and reception staff');
  });

  it('lists each plan as "Everything in <the plan before>" plus only what it adds', () => {
    const free = { ...base, assessments: ['PHQ-9', 'GAD-7'] };
    const starter: Plan = { ...free, tier: 'STARTER', name: 'Starter', monthlyBookingLimit: 30, platformFeePercent: 0, bankTransferPayments: true, profilePdf: true, introVideo: true };
    const pro: Plan = { ...starter, tier: 'PRO', name: 'Pro', monthlyBookingLimit: null, customDomain: true, staffRoles: ['ADMIN', 'RECEPTIONIST'], assessments: ['PHQ-9', 'GAD-7', 'PCL-5', 'DASS-21'] };
    const [f, s, p] = planHighlights([free, starter, pro]);
    expect(f).toEqual(planFeatures(free));
    expect(s).toEqual(['Everything in Free', 'Up to 30 bookings a month', '0% platform fee', 'Bank transfer payments', 'Profile PDF and intro video']);
    expect(p).toEqual(['Everything in Starter', 'Unlimited bookings', 'Your own domain', 'Admin and reception staff', 'PCL-5 and DASS-21']);
  });

  it('shows Free as the profile alone once Desk is paid, and the premium assessments each plan gets', () => {
    const free: Plan = { ...base, desk: false, monthlyBookingLimit: 0, assessments: [], premiumAssessments: 0 };
    const starter: Plan = { ...base, tier: 'STARTER', name: 'Starter', desk: true, monthlyBookingLimit: 20, platformFeePercent: 0, bankTransferPayments: true, assessments: ['PHQ-9', 'GAD-7'], premiumAssessments: 2, premiumAssessmentsAll: false };
    const pro: Plan = { ...starter, tier: 'PRO', name: 'Pro', monthlyBookingLimit: null, customDomain: true, staffRoles: ['ADMIN', 'RECEPTIONIST'], premiumAssessments: 3, premiumAssessmentsAll: true };
    expect(planFeatures(free)).toEqual(['Professional profile, link and QR code', 'Your contact and booking links', 'Try Desk free for 14 days']);
    expect(planFeatures(starter)).toContain('Up to 20 bookings a month');
    expect(planFeatures(starter)).toContain('2 premium assessments');
    const [, s, p] = planHighlights([free, starter, pro]);
    expect(s[0]).toBe('Everything in Free');
    expect(s).toContain('Up to 20 bookings a month');
    expect(p).toContain('Every premium assessment');

    const rows = planComparison([free, starter, pro]);
    const row = (label: string) => rows.find((r) => r.label === label)!.cells;
    expect(row('Desk: bookings, clients and notes')).toEqual([{ kind: 'absent' }, { kind: 'included' }, { kind: 'included' }]);
    expect(row('Bookings a month')).toEqual([{ kind: 'absent' }, { kind: 'value', text: '20' }, { kind: 'value', text: 'Unlimited' }]);
    expect(row('Premium assessments')).toEqual([{ kind: 'absent' }, { kind: 'value', text: '2' }, { kind: 'value', text: 'All' }]);
  });

  it('reads the plans from the API with no credentials, and fails loudly on a bad answer', async () => {
    const config = profilesConfig({ API_URL: 'https://api.example.test' });
    const ok = vi.fn().mockResolvedValue(new Response(JSON.stringify([base]), { status: 200 }));
    await expect(fetchPlans(config, ok)).resolves.toEqual([base]);
    expect(ok.mock.calls[0][0]).toBe('https://api.example.test/v1/billing/public-plans');
    expect(ok.mock.calls[0][1].credentials).toBeUndefined();
    await expect(fetchPlans(config, vi.fn().mockResolvedValue(new Response('[]', { status: 200 })))).rejects.toThrow();
    await expect(fetchPlans(config, vi.fn().mockResolvedValue(new Response('', { status: 500 })))).rejects.toThrow();
  });
});

// A4: the Desk home's comparison table. One column per plan, one row per
// feature, and every value from the plan's own entitlements — the table can
// never state a price or a limit the API doesn't.
describe('planComparison', () => {
  const plans: Plan[] = [
    { ...base, assessments: ['PHQ-9', 'GAD-7'] },
    { ...base, tier: 'STARTER', name: 'Starter', monthlyKobo: 1_500_000, monthlyPrice: '₦1,500', monthlyBookingLimit: 40, platformFeePercent: 3, bankTransferPayments: true, googleCalendarSync: true, profilePdf: true, staffRoles: ['THERAPIST'] },
    { ...base, tier: 'CLINIC', name: 'Clinic', monthlyKobo: 7_500_000, monthlyPrice: '₦7,500', monthlyBookingLimit: null, platformFeePercent: 1, bankTransferPayments: true, googleCalendarSync: true, profilePdf: true, customDomain: true, staffRoles: ['THERAPIST', 'RECEPTIONIST', 'ADMIN'], assessments: ['PHQ-9', 'GAD-7', 'PCL-5'] },
  ];
  const row = (label: string) => planComparison(plans).find((r) => r.label === label)!;

  it('gives every row one cell per plan, in the plans’ own order', () => {
    const rows = planComparison(plans);
    expect(rows.length).toBeGreaterThan(6);
    for (const r of rows) expect(r.cells).toHaveLength(plans.length);
  });

  it('states price, limit and fee as values, not as a tick', () => {
    expect(row('Monthly price').cells).toEqual([
      { kind: 'value', text: '₦0' },
      { kind: 'value', text: '₦1,500' },
      { kind: 'value', text: '₦7,500' },
    ]);
    expect(row('Bookings a month').cells).toEqual([
      { kind: 'value', text: '10' },
      { kind: 'value', text: '40' },
      { kind: 'value', text: 'Unlimited' },
    ]);
    expect(row('Platform fee on payments').cells.map((c) => c.kind === 'value' && c.text)).toEqual(['5%', '3%', '1%']);
  });

  it('names what a plan has, and marks what it has not as absent', () => {
    expect(row('Bank transfer payments').cells).toEqual([{ kind: 'absent' }, { kind: 'included' }, { kind: 'included' }]);
    expect(row('Bookings in your Google Calendar').cells[0].kind).toBe('absent');
    expect(row('Staff and roles').cells[0].kind).toBe('absent');
    expect(row('Staff and roles').cells[2]).toEqual({ kind: 'value', text: 'Therapist, Reception and Admin' });
    expect(row('Scored assessments').cells[0]).toEqual({ kind: 'value', text: 'PHQ-9 and GAD-7' });
    expect(row('Scored assessments').cells[2]).toEqual({ kind: 'value', text: 'PHQ-9, GAD-7 and PCL-5' });
  });

  it('says Included and Not included in words a screen reader can read out', () => {
    expect(COMPARE_INCLUDED).toBe('Included');
    expect(COMPARE_NOT_INCLUDED).toBe('Not included');
    expect(COMPARE_INCLUDED).not.toBe(COMPARE_NOT_INCLUDED);
  });

  it('leaves out a row no plan declares, instead of filling it with dashes', () => {
    const labels = planComparison(plans).map((r) => r.label);
    expect(labels).toContain('Your own domain'); // Clinic declares it
    expect(labels).not.toContain('Intro video');
    expect(labels).not.toContain('Your own brand colour');
    expect(labels).not.toContain('Documents without Therapysts branding');
    const branded = planComparison([plans[0], { ...plans[2], unbrandedDocuments: true }]);
    expect(branded.find((r) => r.label === 'Documents without Therapysts branding')!.cells).toEqual([{ kind: 'absent' }, { kind: 'included' }]);
    const withVideo = planComparison([...plans, { ...plans[1], tier: 'PRO', name: 'Pro', introVideo: true, customBrandColor: true }]);
    expect(withVideo.map((r) => r.label)).toEqual(expect.arrayContaining(['Intro video', 'Your own brand colour']));
  });

  it('follows the data: a different price from the API is a different cell', () => {
    const rows = planComparison([{ ...base, monthlyPrice: '₦1,234', monthlyBookingLimit: 3, staffRoles: [] }]);
    expect(rows.find((r) => r.label === 'Monthly price')!.cells[0]).toEqual({ kind: 'value', text: '₦1,234' });
    expect(rows.find((r) => r.label === 'Bookings a month')!.cells[0]).toEqual({ kind: 'value', text: '3' });
  });
});
