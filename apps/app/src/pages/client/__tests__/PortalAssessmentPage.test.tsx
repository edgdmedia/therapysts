import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { fireEvent, renderWithApp, screen, waitFor, cleanup } from '../../../test/renderWithApp';

const apiGet = vi.fn();
const apiPost = vi.fn();
vi.mock('../../../utils/apiClient', () => ({
  getSubdomainTenantSlug: () => null,
  api: {
    get: (...a: unknown[]) => apiGet(...a),
    post: (...a: unknown[]) => apiPost(...a),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    baseUrl: '',
  },
  apiRequest: vi.fn(),
  getBookingUrl: (slug: string) => `https://${slug}.unclutterdesk.com`,
  getAppType: () => 'booking',
  TENANT_SLUG: 'dr-smith',
  API_BASE: '',
}));

const { PortalAssessmentPage } = await import('../PortalAssessmentPage');

const PRACTICE = { name: 'Jane Smith Practice', logoUrl: null, primaryColor: null, secondaryColor: null };
const DEFINITION = {
  key: 'RSES',
  name: 'Rosenberg Self-Esteem Scale (RSES)',
  shortName: 'Rosenberg',
  measures: 'Self-esteem',
  instructions: 'Below is a list of statements about how you feel about yourself in general.',
  estimatedMinutes: 3,
  scale: [
    { value: 3, label: 'Strongly agree' },
    { value: 2, label: 'Agree' },
    { value: 1, label: 'Disagree' },
    { value: 0, label: 'Strongly disagree' },
  ],
  items: [
    { id: 'rses_1', text: 'On the whole, I am satisfied with myself.' },
    { id: 'rses_2', text: 'I feel that I have a number of good qualities.' },
  ],
};
const OPEN = {
  status: 'OPEN',
  practice: PRACTICE,
  firstName: 'Ada',
  message: 'Please answer honestly; there is no rush.',
  assessment: DEFINITION,
};
const RESULT = {
  show: 'score_and_summary',
  headline: 'Generally positive',
  summary: 'Your answers suggest a generally positive view of yourself.',
  score: 24,
  maxScore: 30,
  messages: [],
};

let opened: Record<string, unknown> = OPEN;

function renderAssessment() {
  return renderWithApp(
    <Routes>
      <Route path="/portal/assessments/:id" element={<PortalAssessmentPage />} />
      <Route path="/portal" element={<p>portal home</p>} />
    </Routes>,
    { route: '/portal/assessments/71' },
  );
}

beforeEach(() => {
  apiGet.mockReset();
  apiPost.mockReset();
  opened = OPEN;
  apiGet.mockImplementation((path: string) => {
    if (path === '/v1/assessments/mine/71') return Promise.resolve(opened);
    return Promise.resolve([]);
  });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('an assessment in the portal', () => {
  it('opens the questionnaire with her practitioner note and her questions', async () => {
    renderAssessment();
    expect(await screen.findByRole('heading', { name: 'Hi Ada, here is the Rosenberg Self-Esteem Scale (RSES)' })).toBeTruthy();
    expect(screen.getByText('Jane Smith Practice')).toBeTruthy();
    expect(screen.getByText('Please answer honestly; there is no rush.')).toBeTruthy();
    expect(screen.getByText('On the whole, I am satisfied with myself.')).toBeTruthy();
    expect(screen.getByText('I feel that I have a number of good qualities.')).toBeTruthy();
    expect(screen.getByText('0 of 2 answered')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Portal' }).getAttribute('href')).toBe('/portal');
    expect(apiGet).toHaveBeenCalledWith('/v1/assessments/mine/71');
  });

  it('sends her answers and thanks her with her result', async () => {
    apiPost.mockResolvedValue({ result: RESULT });
    renderAssessment();
    const agree = await screen.findAllByLabelText('Agree');
    fireEvent.click(agree[0]);
    fireEvent.click(agree[1]);
    expect(screen.getByText('2 of 2 answered')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Send my answers' }));
    expect(await screen.findByRole('heading', { name: 'Thank you' })).toBeTruthy();
    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/v1/assessments/mine/71', { answers: { rses_1: 2, rses_2: 2 } }));
    expect(screen.getByText('Your answers have gone to Jane Smith Practice.')).toBeTruthy();
    expect(screen.getByText('Generally positive')).toBeTruthy();
    expect(screen.getByText('Score: 24 out of 30')).toBeTruthy();
  });

  it('asks her to answer every question before anything is sent', async () => {
    renderAssessment();
    fireEvent.click(await screen.findByRole('button', { name: 'Send my answers' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Please answer every question.');
    expect(apiPost).not.toHaveBeenCalled();
  });

  it('explains when her answers could not be sent and lets her try again', async () => {
    apiPost.mockRejectedValueOnce(new Error('Your connection was lost.'));
    renderAssessment();
    const choices = await screen.findAllByLabelText('Agree');
    fireEvent.click(choices[0]);
    fireEvent.click(choices[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Send my answers' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Your connection was lost.');
    expect(screen.getByRole('button', { name: 'Send my answers' })).toBeTruthy();
  });

  it('shows her own result when she opens one she already finished', async () => {
    opened = {
      status: 'COMPLETED',
      practice: PRACTICE,
      shortName: 'Rosenberg',
      completedAt: '2026-09-21T09:00:00.000Z',
      result: RESULT,
    };
    renderAssessment();
    expect(await screen.findByText('Generally positive')).toBeTruthy();
    expect(screen.getByText(/Rosenberg · 21 Sept 2026/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Send my answers' })).toBeNull();
  });

  it('says so plainly when her practitioner withdrew it', async () => {
    opened = { status: 'CANCELLED', practice: PRACTICE };
    renderAssessment();
    expect(await screen.findByRole('heading', { name: 'This assessment was withdrawn' })).toBeTruthy();
    expect(screen.getByText('Your practitioner cancelled it.')).toBeTruthy();
  });

  it('explains when the assessment cannot be opened', async () => {
    apiGet.mockRejectedValue(new Error('This assessment is not yours to open.'));
    renderAssessment();
    expect(await screen.findByRole('heading', { name: 'Not available' })).toBeTruthy();
    expect(screen.getByText('This assessment is not yours to open.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Portal' }).getAttribute('href')).toBe('/portal');
  });
});
