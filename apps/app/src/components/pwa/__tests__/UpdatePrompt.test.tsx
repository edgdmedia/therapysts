import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, renderWithApp, screen } from '../../../test/renderWithApp';

const sw = vi.hoisted(() => ({
  needRefresh: false,
  setNeedRefresh: (v: boolean) => {
    sw.needRefresh = v;
  },
  update: (_reload?: boolean) => Promise.resolve(),
  options: null as any,
}));
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: (options: unknown) => {
    sw.options = options;
    return {
      needRefresh: [sw.needRefresh, (v: boolean) => sw.setNeedRefresh(v)],
      offlineReady: [false, () => {}],
      updateServiceWorker: (reload?: boolean) => sw.update(reload),
    };
  },
}));
const { UpdatePrompt } = await import('../UpdatePrompt');

afterEach(() => {
  cleanup();
  sw.needRefresh = false;
  vi.useRealTimers();
});

describe('UpdatePrompt', () => {
  it('shows nothing until a new version is waiting', () => {
    renderWithApp(<UpdatePrompt />);
    expect(screen.queryByText('A new version is ready')).toBeNull();
  });

  it('asks before reloading, and Reload activates the new version', () => {
    sw.needRefresh = true;
    sw.update = vi.fn(() => Promise.resolve());
    renderWithApp(<UpdatePrompt />);
    expect(screen.getByText('A new version is ready').closest('[role="status"]')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(sw.update).toHaveBeenCalledWith(true);
  });

  it('Later puts it away without reloading', () => {
    sw.needRefresh = true;
    sw.update = vi.fn(() => Promise.resolve());
    const setSpy = vi.spyOn(sw, 'setNeedRefresh');
    renderWithApp(<UpdatePrompt />);
    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(setSpy).toHaveBeenCalledWith(false);
    expect(sw.update).not.toHaveBeenCalled();
  });

  it('checks for a new version every half hour and when the app comes back into view', async () => {
    vi.useFakeTimers();
    const registration = { installing: null, update: vi.fn(() => Promise.resolve()) };
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 200 }));
    renderWithApp(<UpdatePrompt />);
    sw.options.onRegisteredSW('/sw.js', registration);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30 * 60 * 1000);
    });
    expect(fetchSpy).toHaveBeenCalledWith('/sw.js', { cache: 'no-store' });
    expect(registration.update).toHaveBeenCalledTimes(1);
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(registration.update).toHaveBeenCalledTimes(2);
    fetchSpy.mockRestore();
  });
});
