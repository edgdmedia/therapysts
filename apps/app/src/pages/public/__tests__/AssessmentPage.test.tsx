import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../test/renderWithApp';

const get = vi.fn();
const post = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } };
});

const { AssessmentPage } = await import('../AssessmentPage');

const practice = { name: 'Smith Therapy', logoUrl: null, primaryColor: '#0F3A53', secondaryColor: null };

const opened = {
  status: 'OPEN',
  practice,
  firstName: 'Ada',
  message: 'Please answer honestly.',
  assessment: {
    key: 'phq9',
    name: 'Patient Health Questionnaire',
    shortName: 'PHQ-9',
    measures: 'Depression symptoms',
    instructions: 'Over the last 2 weeks, how often have you been bothered by any of the following problems?',
    estimatedMinutes: 2,
    scale: [
      { value: 0, label: 'Not at all' },
      { value: 1, label: 'Several days' },
      { value: 2, label: 'More than half the days' },
      { value: 3, label: 'Nearly every day' },
    ],
    items: [
      { id: 'q1', text: 'Little interest or pleasure in doing things' },
      { id: 'q2', text: 'Feeling down, depressed, or hopeless' },
    ],
  },
};

function renderAt(token = 'tok123') {
  return renderWithApp(
    <Routes>
      <Route path="/assessment/:token" element={<AssessmentPage />} />
    </Routes>,
    { route: `/assessment/${token}` },
  );
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  vi.stubGlobal('scrollTo', vi.fn());
  Object.defineProperty(Element.prototype, 'scrollIntoView', { value: vi.fn(), configurable: true, writable: true });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the emailed assessment link', () => {
  it('loads the open questionnaire for the client from the API', async () => {
    get.mockResolvedValue(opened);
    renderAt();
    expect(await screen.findByRole('heading', { name: 'Hi Ada, here is the Patient Health Questionnaire' })).toBeTruthy();
    expect(get).toHaveBeenCalledWith('/v1/assessments/public/tok123');
    expect(screen.getByText('Smith Therapy')).toBeTruthy();
    expect(screen.getByText('Please answer honestly.')).toBeTruthy();
    expect(screen.getByText(/Little interest or pleasure/)).toBeTruthy();
    expect(screen.getByText(/Feeling down, depressed/)).toBeTruthy();
    expect(screen.getByText('0 of 2 answered')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send my answers' })).toBeTruthy();
  });

  it('asks for every question to be answered before sending', async () => {
    get.mockResolvedValue(opened);
    renderAt();
    fireEvent.click(await screen.findByRole('button', { name: 'Send my answers' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Please answer every question.')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it('sends the answers and shows the thank you result', async () => {
    get.mockResolvedValue(opened);
    post.mockResolvedValue({
      result: {
        show: 'score_and_summary',
        headline: 'Mild symptoms',
        summary: 'Your practitioner will talk this through with you.',
        score: 1,
        maxScore: 6,
        messages: [],
      },
    });
    renderAt();
    await screen.findByRole('button', { name: 'Send my answers' });
    fireEvent.click(screen.getAllByLabelText('Several days')[0]);
    fireEvent.click(screen.getAllByLabelText('Not at all')[1]);
    expect(screen.getByText('2 of 2 answered')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Send my answers' }));
    expect(await screen.findByRole('heading', { name: 'Thank you' })).toBeTruthy();
    expect(post).toHaveBeenCalledWith('/v1/assessments/public/tok123', { answers: { q1: 1, q2: 0 } });
    expect(screen.getByText('Your answers have gone to Smith Therapy.')).toBeTruthy();
    expect(screen.getByText('Mild symptoms')).toBeTruthy();
    expect(screen.getByText('Score: 1 out of 6')).toBeTruthy();
  });

  it('shows the refusal when the answers cannot be sent, and keeps the questions', async () => {
    get.mockResolvedValue(opened);
    post.mockRejectedValue(new Error('This link has expired.'));
    renderAt();
    await screen.findByRole('button', { name: 'Send my answers' });
    fireEvent.click(screen.getAllByLabelText('Not at all')[0]);
    fireEvent.click(screen.getAllByLabelText('Not at all')[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Send my answers' }));
    expect(await screen.findByText('This link has expired.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send my answers' })).toBeTruthy();
    expect(screen.getByText(/Little interest or pleasure/)).toBeTruthy();
  });

  it('says the link is already completed and offers sign in', async () => {
    get.mockResolvedValue({ status: 'COMPLETED', practice, shortName: 'PHQ-9', completedAt: '2026-10-01T09:00:00Z' });
    renderAt();
    expect(await screen.findByRole('heading', { name: 'You have already completed this' })).toBeTruthy();
    expect(screen.getByText(/Your practitioner has your answers/)).toBeTruthy();
    const signIn = screen.getByRole('link', { name: 'Sign in' });
    expect(signIn.getAttribute('href')).toBe('/login');
    expect(screen.queryByRole('button', { name: 'Send my answers' })).toBeNull();
  });

  it('says the assessment was withdrawn', async () => {
    get.mockResolvedValue({ status: 'CANCELLED', practice });
    renderAt();
    expect(await screen.findByRole('heading', { name: 'This assessment was withdrawn' })).toBeTruthy();
    expect(screen.getByText(/Ask Smith Therapy if you think this is a mistake/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Send my answers' })).toBeNull();
  });

  it('explains a broken or expired link instead of breaking', async () => {
    get.mockRejectedValue(new Error('This assessment link has expired.'));
    renderAt('bad-token');
    expect(await screen.findByRole('heading', { name: 'This link is not working' })).toBeTruthy();
    expect(screen.getByText(/This assessment link has expired/)).toBeTruthy();
    expect(screen.getByText(/Ask your practitioner to send a new one/)).toBeTruthy();
    await waitFor(() => expect(get).toHaveBeenCalledWith('/v1/assessments/public/bad-token'));
  });
});
