import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderWithApp, screen, waitFor, within } from '../../test/renderWithApp';
import type { Release } from '../../lib/changelog';

const post = vi.fn((..._args: unknown[]) => Promise.resolve({}));
const refreshProfile = vi.fn(() => Promise.resolve());
const state = vi.hoisted(() => ({ seen: null as string | null }));
vi.mock('../../utils/apiClient', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../utils/apiClient')>();
  return { ...real, api: { ...real.api, post: (...a: unknown[]) => post(...a) } };
});
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ profile: { id: '5', firstName: 'Ada', whatsNewSeenVersion: state.seen }, refreshProfile }),
}));
const { WhatsNewPage } = await import('../practice/WhatsNewPage');

// The app runs 1.0.0 in tests (vitest.config.ts).
const RELEASES: Release[] = [
  {
    version: '1.0.0',
    date: '2026-12-09',
    summary: 'The first numbered release.',
    groups: [
      { kind: 'New', notes: '- **Custom domains** finish on their own\n- See [the guide](https://example.com/guide)' },
      { kind: 'Fixed', notes: '- <img src=x onerror=alert(1)> Sidebar stays closed' },
    ],
  },
  { version: '0.9.0', date: '2026-11-01', summary: '', groups: [{ kind: 'Security', notes: '- HTTPS everywhere' }] },
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  state.seen = null;
});

describe("What's new", () => {
  it('shows every release, newest first, with its date, summary and labelled notes', () => {
    state.seen = '1.0.0';
    renderWithApp(<WhatsNewPage releases={RELEASES} />);
    const sections = screen.getAllByRole('region');
    expect(sections.map((s) => within(s).getByRole('heading').textContent)).toEqual(['Version 1.0.0', 'Version 0.9.0']);
    const latest = within(sections[0]);
    expect(latest.getByText('9 December 2026')).toBeTruthy();
    expect(latest.getByText('The first numbered release.')).toBeTruthy();
    expect(latest.getByText('Latest')).toBeTruthy();
    expect(latest.getByText('Custom domains').tagName).toBe('STRONG');
    const link = latest.getByRole('link', { name: 'the guide' });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noreferrer');
    expect(within(sections[1]).getByText('Security')).toBeTruthy();
    expect(screen.getByText(/You are on version 1\.0\.0/)).toBeTruthy();
  });

  it('never renders HTML from the notes', () => {
    state.seen = '1.0.0';
    const { container } = renderWithApp(<WhatsNewPage releases={RELEASES} />);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(/Sidebar stays closed/)).toBeTruthy();
  });

  it('records the running version as read, then refreshes the profile', async () => {
    state.seen = '0.9.0';
    renderWithApp(<WhatsNewPage releases={RELEASES} />);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/auth/me/whats-new-seen', { version: '1.0.0' }));
    await waitFor(() => expect(refreshProfile).toHaveBeenCalled());
    // Releases after what was read are marked; older ones are not.
    const [latest, older] = screen.getAllByRole('region');
    expect(within(latest).getByText('New to you')).toBeTruthy();
    expect(within(older).queryByText('New to you')).toBeNull();
  });

  it('does not record anything when the running version was already read', async () => {
    state.seen = '1.0.0';
    renderWithApp(<WhatsNewPage releases={RELEASES} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(post).not.toHaveBeenCalled();
  });

  it('first visit: records it, without marking every release as new', async () => {
    renderWithApp(<WhatsNewPage releases={RELEASES} />);
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(screen.queryByText('New to you')).toBeNull();
  });
});
