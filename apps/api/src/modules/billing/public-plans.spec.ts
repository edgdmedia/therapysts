import { describe, expect, it } from 'vitest';
import { PRACTICE_ENTITLEMENTS, TIERS } from '../entitlements/entitlements';
import { publicPlans } from './public-plans';
import { SUBSCRIPTION_PLANS } from './subscription-plans';

const INSTRUMENTS = [
  { shortName: 'PHQ-9', access: 'FREE' },
  { shortName: 'GAD-7', access: 'FREE' },
  { shortName: 'BDI-II', access: 'PREMIUM' },
  { shortName: 'BAI', access: 'PREMIUM' },
  { shortName: 'MMPI', access: 'PREMIUM' },
];

describe('public plans (pricing page)', () => {
  it('lists every tier, Free first, with the price that is charged and the limits that are enforced', () => {
    const plans = publicPlans(INSTRUMENTS);
    expect(plans.map((p) => p.tier)).toEqual(TIERS);
    expect(plans[0]).toMatchObject({ tier: 'FREE', monthlyKobo: 0, monthlyPrice: '₦0' });
    for (const p of plans) {
      if (p.tier === 'FREE') continue;
      expect(p.monthlyKobo).toBe(SUBSCRIPTION_PLANS[p.tier].amountKobo);
      expect(p.monthlyBookingLimit).toBe(PRACTICE_ENTITLEMENTS[p.tier].monthlyBookingLimit);
      expect(p.platformFeePercent).toBe(PRACTICE_ENTITLEMENTS[p.tier].platformFeeBps / 100);
    }
  });

  it('offers Free as the profile alone: no Desk, no bookings, no assessments', () => {
    expect(publicPlans(INSTRUMENTS)[0]).toMatchObject({
      desk: false,
      monthlyBookingLimit: 0,
      bankTransferPayments: false,
      googleCalendarSync: false,
      assessments: [],
      premiumAssessments: 0,
    });
  });

  it('gives every Desk plan the free assessments; Starter 2 premium, Pro and Clinic all', () => {
    const [, starter, pro, clinic] = publicPlans(INSTRUMENTS);
    for (const p of [starter, pro, clinic]) expect(p.assessments).toEqual(['PHQ-9', 'GAD-7']);
    expect(starter).toMatchObject({ desk: true, monthlyBookingLimit: 20, premiumAssessments: 2, premiumAssessmentsAll: false });
    expect(pro).toMatchObject({ premiumAssessments: 3, premiumAssessmentsAll: true });
    expect(clinic).toMatchObject({ premiumAssessments: 3, premiumAssessmentsAll: true, unbrandedDocuments: true });
    expect(pro.unbrandedDocuments).toBe(false);
  });

  it('never promises more premium assessments than exist', () => {
    expect(publicPlans([{ shortName: 'PHQ-9', access: 'FREE' }])[1].premiumAssessments).toBe(0);
  });

  it('says nothing about Paystack plan codes', () => {
    expect(JSON.stringify(publicPlans(INSTRUMENTS))).not.toMatch(/PLN_|planCode/);
  });
});
