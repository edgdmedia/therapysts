import { afterEach, describe, expect, it } from 'vitest';
import React from 'react';
import { cleanup, renderWithApp, screen, within } from '../../../test/renderWithApp';
import { DownloadPage } from '../DownloadPage';

const realUA = navigator.userAgent;
function setUA(ua: string, touch = 0) {
  Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true });
  Object.defineProperty(navigator, 'maxTouchPoints', { value: touch, configurable: true });
}

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';
const LATEST = 'https://github.com/edgdmedia/therapysts/releases/latest/download/';

afterEach(() => {
  cleanup();
  setUA(realUA);
});

describe('DownloadPage', () => {
  it('Windows: the Windows installer first, Linux under Other computers, no Mac yet', () => {
    setUA(WINDOWS);
    renderWithApp(<DownloadPage />);
    const mine = screen.getByRole('region', { name: 'For your Windows' });
    expect(within(mine).getByRole('link', { name: /Download for Windows/ }).getAttribute('href')).toBe(`${LATEST}Therapysts-Desk-windows.exe`);
    const others = screen.getByRole('region', { name: 'Other computers' });
    expect(within(others).getByRole('link', { name: /Linux \(AppImage\)/ }).getAttribute('href')).toBe(`${LATEST}Therapysts-Desk-linux.AppImage`);
    expect(screen.queryByRole('link', { name: /Download for Mac/ })).toBeNull();
  });

  it('Mac: says the Mac app is coming and how to install from the browser meanwhile', () => {
    setUA(MAC);
    renderWithApp(<DownloadPage />);
    expect(screen.getByRole('heading', { name: 'The Mac app is coming soon' })).toBeTruthy();
    expect(screen.getByText(/Add to Dock/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Download for Mac/ })).toBeNull();
    expect(screen.getByRole('link', { name: /Download for Windows/ })).toBeTruthy();
  });

  it('a phone gets every installer to choose from', () => {
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1');
    renderWithApp(<DownloadPage />);
    expect(screen.getByRole('heading', { name: 'Choose your computer' })).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /Download for/ })).toHaveLength(3);
  });
});
