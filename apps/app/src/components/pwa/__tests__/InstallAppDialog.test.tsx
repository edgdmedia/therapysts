import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../test/renderWithApp';

// A fresh module per test: install.ts keeps the browser's offer, and "installed", for the page's life.
async function load() {
  vi.resetModules();
  const { InstallAppDialog } = await import('../InstallAppDialog');
  const { installState } = await import('../../../lib/install');
  return { InstallAppDialog, installState };
}

const realUA = navigator.userAgent;
function setUA(ua: string, touch = 0) {
  Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true });
  Object.defineProperty(navigator, 'maxTouchPoints', { value: touch, configurable: true });
}

/** What Chrome does: fire the one-time install offer. */
function offerInstall(outcome: 'accepted' | 'dismissed') {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as any;
  event.prompt = vi.fn(() => Promise.resolve());
  event.userChoice = Promise.resolve({ outcome });
  window.dispatchEvent(event);
  return event;
}

afterEach(() => {
  cleanup();
  setUA(realUA);
});

describe('InstallAppDialog', () => {
  it('Chrome/Edge: one Install button opens the browser install window', async () => {
    const { InstallAppDialog } = await load();
    const event = offerInstall('accepted');
    expect(event.defaultPrevented).toBe(true); // the browser's own mini-bar stays quiet
    const onClose = vi.fn();
    renderWithApp(<InstallAppDialog appName="Smith Therapy" onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Install Smith Therapy' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Install' }));
    await waitFor(() => expect(event.prompt).toHaveBeenCalled());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('iPhone: written steps for Share, then Add to Home Screen', async () => {
    const { InstallAppDialog } = await load();
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1');
    renderWithApp(<InstallAppDialog appName="Smith Therapy" onClose={() => {}} />);
    expect(screen.getByText('Add to Home Screen')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Install' })).toBeNull();
  });

  it('iPad (reports as a Mac with touch) gets the iPhone steps too', async () => {
    const { installState } = await load();
    setUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', 5);
    expect(installState()).toBe('ios');
  });

  it('a browser with no install window says which browsers can', async () => {
    const { InstallAppDialog } = await load();
    setUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0');
    renderWithApp(<InstallAppDialog appName="Therapysts Desk" onClose={() => {}} />);
    expect(screen.getByText(/Firefox on a computer cannot install apps/)).toBeTruthy();
  });

  it('staff on a computer are also offered the desktop app; phones and the portal are not', async () => {
    const { InstallAppDialog } = await load();
    setUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36');
    const { unmount } = renderWithApp(<InstallAppDialog appName="Therapysts Desk" offerDesktop onClose={() => {}} />);
    const link = screen.getByRole('link', { name: 'Download the desktop app' });
    expect(link.getAttribute('href')).toBe('/download');
    unmount();
    renderWithApp(<InstallAppDialog appName="Smith Therapy" onClose={() => {}} />);
    expect(screen.queryByRole('link', { name: /desktop app/ })).toBeNull();
    cleanup();
    setUA('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36');
    renderWithApp(<InstallAppDialog appName="Therapysts Desk" offerDesktop onClose={() => {}} />);
    expect(screen.queryByRole('link', { name: /desktop app/ })).toBeNull();
  });

  it('Macs are offered the desktop app too (the download page explains the first opening)', async () => {
    const { InstallAppDialog } = await load();
    setUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36');
    renderWithApp(<InstallAppDialog appName="Therapysts Desk" offerDesktop onClose={() => {}} />);
    expect(screen.getByRole('link', { name: 'Download the desktop app' })).toBeTruthy();
  });

  it('inside the desktop app, the Desk counts as installed', async () => {
    const { installState } = await load();
    (window as any).__TAURI_INTERNALS__ = {};
    try {
      expect(installState()).toBe('installed');
    } finally {
      delete (window as any).__TAURI_INTERNALS__;
    }
  });

  it('after installing, the dialog says it is installed', async () => {
    const { InstallAppDialog } = await load();
    window.dispatchEvent(new Event('appinstalled'));
    renderWithApp(<InstallAppDialog appName="Therapysts Desk" onClose={() => {}} />);
    expect(screen.getByText(/is installed on this device/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
  });

  it('closes with Escape and with Not now', async () => {
    const { InstallAppDialog } = await load();
    const onClose = vi.fn();
    renderWithApp(<InstallAppDialog appName="Therapysts Desk" onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('InstallAppCard (client portal)', () => {
  async function loadCard(appType: 'booking' | 'app') {
    vi.resetModules();
    vi.doMock('../../../utils/apiClient', async (orig) => ({ ...(await orig<object>()), getAppType: () => appType }));
    return (await import('../InstallAppCard')).InstallAppCard;
  }
  afterEach(() => {
    vi.doUnmock('../../../utils/apiClient');
    window.localStorage.clear();
  });

  it("on the practice's address, offers to install it under the practice's name", async () => {
    const InstallAppCard = await loadCard('booking');
    renderWithApp(<InstallAppCard appName="Smith Therapy" />);
    expect(screen.getByRole('heading', { name: 'Add Smith Therapy to your home screen' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Install the app' }));
    expect(screen.getByRole('dialog', { name: 'Install Smith Therapy' })).toBeTruthy();
  });

  it('Not now hides it on this device for good', async () => {
    const InstallAppCard = await loadCard('booking');
    renderWithApp(<InstallAppCard appName="Smith Therapy" />);
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('heading', { name: /home screen/ })).toBeNull();
    cleanup();
    renderWithApp(<InstallAppCard appName="Smith Therapy" />);
    expect(screen.queryByRole('heading', { name: /home screen/ })).toBeNull();
  });

  it("is not shown on the app's own address, which would install the staff app", async () => {
    const InstallAppCard = await loadCard('app');
    renderWithApp(<InstallAppCard appName="Smith Therapy" />);
    expect(screen.queryByRole('heading', { name: /home screen/ })).toBeNull();
  });
});
