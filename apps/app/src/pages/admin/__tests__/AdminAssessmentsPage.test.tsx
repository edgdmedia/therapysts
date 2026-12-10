import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { SWRConfig } from 'swr';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../test/renderWithApp';

const get = vi.fn();
const post = vi.fn();
const patch = vi.fn();
vi.mock('../../../utils/apiClient', async (importOriginal) => {
const real = await importOriginal<typeof import('../../../utils/apiClient')>();
return {
...real,
api: {
...real.api,
get: (...a: unknown[]) => get(...a),
post: (...a: unknown[]) => post(...a),
patch: (...a: unknown[]) => patch(...a),
},
};
});
const { AdminAssessmentsPage } = await import('../AdminAssessmentsPage');

const definition = {
key: 'mood-check',
shortName: 'MOOD',
name: 'Mood check',
items: [
{ id: 'q1', text: 'I feel calm' },
{ id: 'q2', text: 'I sleep well' },
],
scale: [
{ value: 0, label: 'Never' },
{ value: 1, label: 'Sometimes' },
{ value: 2, label: 'Often' },
],
scoring: { total: { from: 'items' }, headline: 'total', bands: [] },
rules: [],
};

function instrument(over: Record<string, unknown> = {}) {
return {
key: 'mood-check',
version: 2,
status: 'DRAFT',
builtIn: true,
access: 'FREE',
definition,
updatedAt: '2026-09-01T10:00:00Z',
...over,
};
}

function renderPage() {
return renderWithApp(
<SWRConfig value={{ fetcher: (key: string) => get(key), provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
<AdminAssessmentsPage />
</SWRConfig>,
);
}

beforeEach(() => {
get.mockReset();
post.mockReset();
patch.mockReset();
get.mockResolvedValue([instrument()]);
});
afterEach(cleanup);

describe('assessment library', () => {
it('lists the instruments from the API and opens one for editing', async () => {
renderPage();
fireEvent.click(await screen.findByRole('button', { name: /MOOD/ }));
expect(get).toHaveBeenCalledWith('/v1/admin/assessment-instruments');
expect(screen.getByText(/mood-check · v2/)).toBeTruthy();
expect(screen.getByText(/draft/)).toBeTruthy();
expect((screen.getByLabelText('Definition') as HTMLTextAreaElement).value).toContain('"key": "mood-check"');
expect(screen.getByRole('button', { name: 'Save new version' })).toBeTruthy();
});

it('shows the explanation when no instrument is chosen and none exist', async () => {
get.mockResolvedValue([]);
renderPage();
expect(await screen.findByText('Choose an instrument to view or edit, or add a new one.')).toBeTruthy();
expect(screen.getByRole('button', { name: 'New instrument' })).toBeTruthy();
});

it('checks test answers against the preview and shows the result', async () => {
post.mockResolvedValue({ errors: [], result: { total: 3, band: 'Moderate' } });
renderPage();
fireEvent.click(await screen.findByRole('button', { name: /MOOD/ }));
fireEvent.change(screen.getByLabelText(/q1: I feel calm/), { target: { value: '2' } });
fireEvent.change(screen.getByLabelText(/q2: I sleep well/), { target: { value: '1' } });
fireEvent.click(screen.getByRole('button', { name: 'Check and test' }));
await waitFor(() =>
expect(post).toHaveBeenCalledWith('/v1/admin/assessment-instruments/preview', {
definition,
answers: { q1: 2, q2: 1 },
}),
);
expect(await screen.findByText('The definition is valid.')).toBeTruthy();
expect(screen.getByText(/"total": 3/)).toBeTruthy();
});

it('saves a new instrument as a draft', async () => {
const created = instrument({ key: 'NEW_INSTRUMENT', version: 1 });
get.mockResolvedValueOnce([instrument()]).mockResolvedValue([instrument(), created]);
post.mockResolvedValue({});
renderPage();
await screen.findByRole('button', { name: /MOOD/ });
fireEvent.click(screen.getByRole('button', { name: 'New instrument' }));
expect((screen.getByLabelText('Definition') as HTMLTextAreaElement).value).toContain('"key": "NEW_INSTRUMENT"');
fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/admin/assessment-instruments', { definition: expect.objectContaining({ key: 'NEW_INSTRUMENT' }) }));
expect(await screen.findByText(/NEW_INSTRUMENT · v1/)).toBeTruthy();
});

it('publishes a draft so practices can use it', async () => {
get.mockResolvedValueOnce([instrument()]).mockResolvedValue([instrument({ status: 'PUBLISHED' })]);
patch.mockResolvedValue({});
renderPage();
fireEvent.click(await screen.findByRole('button', { name: /MOOD/ }));
fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
await waitFor(() => expect(patch).toHaveBeenCalledWith('/v1/admin/assessment-instruments/mood-check', { status: 'PUBLISHED' }));
expect(await screen.findByRole('button', { name: 'Retire' })).toBeTruthy();
expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
});

it('lists each problem when saving is refused and stays open', async () => {
patch.mockRejectedValue(new Error('Two bands overlap.'));
post.mockResolvedValue({ errors: ['Band starting at 3 overlaps the band starting at 0.'] });
renderPage();
fireEvent.click(await screen.findByRole('button', { name: /MOOD/ }));
fireEvent.click(screen.getByRole('button', { name: 'Save new version' }));
expect((await screen.findAllByText(/Band starting at 3 overlaps/)).length).toBeGreaterThan(0);
expect(screen.getByLabelText('Definition')).toBeTruthy();
});

it('disables checking and saving while the definition is not valid JSON', async () => {
renderPage();
fireEvent.click(await screen.findByRole('button', { name: /MOOD/ }));
fireEvent.change(screen.getByLabelText('Definition'), { target: { value: '{broken' } });
expect((screen.getByRole('button', { name: 'Check and test' }) as HTMLButtonElement).disabled).toBe(true);
expect((screen.getByRole('button', { name: 'Save new version' }) as HTMLButtonElement).disabled).toBe(true);
});
});
