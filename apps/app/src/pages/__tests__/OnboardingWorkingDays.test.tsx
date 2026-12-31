import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, renderWithApp, screen } from '../../test/renderWithApp';

const get = vi.fn();
const post = vi.fn();
const patch = vi.fn();
vi.mock('../../utils/apiClient', () => ({
  getSubdomainTenantSlug: () => null,
  api: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a), patch: (...a: unknown[]) => patch(...a) },
  getBookingUrl: (slug: string) => `https://${slug}.unclutterdesk.com`,
  practiceBookingUrl: (slug: string) => `https://${slug}.unclutterdesk.com`,
}));
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: '55', type: 'therapist', role: 'OWNER', status: 'active', tenantId: '27', practiceName: 'Smith Therapy', email: 'a@smith.ng' },
    isLoading: false,
    logout: vi.fn(),
  }),
}));
const { OnboardingWizardPage } = await import('../practice/OnboardingWizardPage');

const DRAFT = 'unclutter_onboarding_v1:27';

/**
 * The working-day toggles in setup step 3. Screen readers need more than the
 * single letter on the face of the button — two "T"s and two "S"s are
 * indistinguishable — and they need to say whether the day is on.
 */
describe('setup: working day buttons', () => {
  beforeEach(() => {
    get.mockReset(); post.mockReset(); patch.mockReset();
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem(DRAFT, JSON.stringify({ stepIndex: 2 }));
    get.mockImplementation(async (url: string) => {
      if (url === '/v1/tenant/brand') return { name: 'Smith Therapy', slug: 'smith-therapy', primaryColor: '#0F3A53', secondaryColor: '#E3B341' };
      if (url === '/v1/tenant/locations') return [];
      if (url === '/v1/consult/services') return [];
      if (url === '/v1/consult/manual-payments/settings') return { enabled: false, details: null, onPlan: false, holdHours: 48 };
      return {};
    });
    post.mockResolvedValue({ id: '20' });
    patch.mockResolvedValue({});
  });
  afterEach(cleanup);

  it('names every day in full, so the two T and two S buttons are distinct', async () => {
    renderWithApp(<OnboardingWizardPage />, { route: '/onboarding' });
    await screen.findByRole('button', { name: 'Monday' });
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) {
      expect(screen.getByRole('button', { name: day })).toBeTruthy();
    }
  });

  it('the letter stays on screen while the name is the full day', async () => {
    renderWithApp(<OnboardingWizardPage />, { route: '/onboarding' });
    await screen.findByRole('button', { name: 'Monday' });
    const monday = screen.getByRole('button', { name: 'Monday' });
    expect(monday.textContent).toContain('M');
  });

  // The defaults are Monday–Friday on, Saturday and Sunday off.
  it('says whether each day is on with aria-pressed', async () => {
    renderWithApp(<OnboardingWizardPage />, { route: '/onboarding' });
    await screen.findByRole('button', { name: 'Monday' });
    expect(screen.getByRole('button', { name: 'Monday' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Saturday' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('toggling a day flips its aria-pressed', async () => {
    renderWithApp(<OnboardingWizardPage />, { route: '/onboarding' });
    await screen.findByRole('button', { name: 'Monday' });
    fireEvent.click(screen.getByRole('button', { name: 'Saturday' }));
    expect(screen.getByRole('button', { name: 'Saturday' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Monday' }));
    expect(screen.getByRole('button', { name: 'Monday' }).getAttribute('aria-pressed')).toBe('false');
  });
});
