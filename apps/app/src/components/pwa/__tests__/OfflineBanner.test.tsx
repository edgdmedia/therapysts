import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, renderWithApp, screen } from '../../../test/renderWithApp';
import { OfflineBanner } from '../OfflineBanner';

function goOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { value: online, configurable: true });
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  });
}

afterEach(() => {
  goOnline(true);
  cleanup();
});

describe('OfflineBanner', () => {
  it('appears when the connection drops and goes when it returns', () => {
    renderWithApp(<OfflineBanner />);
    expect(screen.queryByText(/You are offline/)).toBeNull();
    goOnline(false);
    expect(screen.getByText(/You are offline/).closest('[role="status"]')).toBeTruthy();
    goOnline(true);
    expect(screen.queryByText(/You are offline/)).toBeNull();
  });
});
