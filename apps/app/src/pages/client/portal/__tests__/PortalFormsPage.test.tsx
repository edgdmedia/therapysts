import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { renderWithApp, screen, waitFor, cleanup } from '../../../../test/renderWithApp';

const apiGet = vi.fn();
const authState = vi.hoisted(() => ({
  isAuthenticated: true as boolean,
  profile: { email: 'ada@example.com', type: 'user', firstName: 'Ada', lastName: 'O' } as Record<string, string> | null,
}));
vi.mock('../../../../utils/apiClient', () => ({
  getSubdomainTenantSlug: () => null,
  api: { get: (...a: unknown[]) => apiGet(...a), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn(), baseUrl: '' },
  apiRequest: vi.fn(),
  getBookingUrl: (slug: string) => `https://${slug}.unclutterdesk.com`,
  getAppType: () => 'booking',
  TENANT_SLUG: 'dr-smith',
  API_BASE: '',
}));
vi.mock('../../../../context/AuthContext', () => ({
  useAuth: () => ({ isAuthenticated: authState.isAuthenticated, profile: authState.profile, logout: vi.fn() }),
  useOptionalAuth: () => ({ isAuthenticated: authState.isAuthenticated, profile: authState.profile, logout: vi.fn() }),
}));

const { PortalFormsPage } = await import('../PortalFormsPage');
const { PortalDataProvider } = await import('../PortalDataContext');

const SENT_ASSESSMENT = {
  id: '5', shortName: 'PHQ-9', name: 'Patient Health Questionnaire (PHQ-9)', measures: 'Depression',
  estimatedMinutes: 4, status: 'SENT', message: 'Please fill this in before Thursday.',
  sentAt: '2026-09-20T08:00:00Z', completedAt: null, result: null,
};
const DONE_ASSESSMENT = {
  id: '6', shortName: 'DAR-5', name: 'Dimensions of Anger Reactions (DAR-5)', measures: 'Anger',
  estimatedMinutes: 2, status: 'COMPLETED', message: null,
  sentAt: '2026-09-18T08:00:00Z', completedAt: '2026-09-21T08:00:00Z',
  result: { show: 'summary', summary: 'Your practitioner will talk this through with you.', messages: [] },
};

let forms: unknown[] = [];
let assessments: unknown[] = [];

function mockApi() {
  apiGet.mockImplementation((path: string) => {
    if (path === '/v1/intake/mine/forms') return Promise.resolve(forms);
    if (path === '/v1/assessments/mine') return Promise.resolve(assessments);
    if (path === '/v1/consult/portal') return Promise.resolve({ clientName: 'Ada Obi', upcoming: [], past: [] });
    return Promise.resolve([]);
  });
}

function renderForms() {
  return renderWithApp(
    <PortalDataProvider><PortalFormsPage /></PortalDataProvider>,
    { route: '/portal/forms' },
  );
}

beforeEach(() => {
  apiGet.mockReset();
  authState.isAuthenticated = true;
  authState.profile = { email: 'ada@example.com', type: 'user', firstName: 'Ada', lastName: 'O' };
  forms = [];
  assessments = [];
  mockApi();
});
afterEach(cleanup);

describe('forms and assessments', () => {
  it('loads the form to fill in and the assessment sent to her', async () => {
    forms = [{ id: '1', title: 'Client intake' }];
    assessments = [SENT_ASSESSMENT];
    renderForms();
    const formLink = await screen.findByRole('link', { name: /Client intake/ });
    expect(formLink.getAttribute('href')).toBe('/forms/1');
    expect(formLink.textContent).toContain('Fill in');
    const assessmentLink = await screen.findByRole('link', { name: /PHQ-9/ });
    expect(assessmentLink.getAttribute('href')).toBe('/portal/assessments/5');
    expect(assessmentLink.textContent).toContain('Depression');
    expect(assessmentLink.textContent).toContain('Please fill this in before Thursday.');
    expect(assessmentLink.textContent).toContain('Sent 20 Sept 2026');
    expect(assessmentLink.textContent).toContain('To do');
    expect(apiGet).toHaveBeenCalledWith('/v1/intake/mine/forms');
    expect(apiGet).toHaveBeenCalledWith('/v1/assessments/mine');
  });

  it('shows a finished assessment as done, with its result summary', async () => {
    assessments = [DONE_ASSESSMENT];
    renderForms();
    const link = await screen.findByRole('link', { name: /DAR-5/ });
    expect(link.getAttribute('href')).toBe('/portal/assessments/6');
    expect(link.textContent).toContain('Done');
    expect(link.textContent).toContain('Your practitioner will talk this through with you.');
    expect(link.textContent).toContain('Completed 21 Sept 2026');
  });

  it('says there is nothing to fill in when nothing was sent', async () => {
    renderForms();
    expect(await screen.findByText('Nothing to fill in. Your practitioner will send forms here when they need them.')).toBeTruthy();
    expect(screen.getByText('Your practitioner has not sent you any assessments.')).toBeTruthy();
  });

  it('still loads, empty, when the forms and assessments requests fail', async () => {
    apiGet.mockImplementation((path: string) => {
      if (path === '/v1/intake/mine/forms' || path === '/v1/assessments/mine') return Promise.reject(new Error('offline'));
      return Promise.resolve([]);
    });
    renderForms();
    expect(await screen.findByText('Nothing to fill in. Your practitioner will send forms here when they need them.')).toBeTruthy();
    expect(screen.getByText('Your practitioner has not sent you any assessments.')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Forms & assessments' })).toBeTruthy();
  });

  it('asks for nothing when signed out, and does not fetch her private lists', async () => {
    authState.isAuthenticated = false;
    authState.profile = null;
    renderForms();
    expect(await screen.findByText('Nothing to fill in. Your practitioner will send forms here when they need them.')).toBeTruthy();
    expect(screen.getByText('Your practitioner has not sent you any assessments.')).toBeTruthy();
    await waitFor(() => expect(apiGet).not.toHaveBeenCalledWith('/v1/intake/mine/forms'));
    expect(apiGet).not.toHaveBeenCalledWith('/v1/assessments/mine');
  });
});
