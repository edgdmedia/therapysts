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
  it('Windows: the Windows installer first, Mac and Linux under Other computers', () => {
    setUA(WINDOWS);
    renderWithApp(<DownloadPage />);
    const mine = screen.getByRole('region', { name: 'For your Windows' });
    expect(within(mine).getByRole('link', { name: /Download for Windows/ }).getAttribute('href')).toBe(`${LATEST}Therapysts-Desk-windows.exe`);
    const others = screen.getByRole('region', { name: 'Other computers' });
    expect(within(others).getByRole('link', { name: /Linux \(AppImage\)/ }).getAttribute('href')).toBe(`${LATEST}Therapysts-Desk-linux.AppImage`);
    expect(within(others).getByRole('link', { name: /Mac \(Apple chip\)/ })).toBeTruthy();
    // The first-opening steps are for Mac visitors only.
    expect(screen.queryByRole('region', { name: 'Opening it the first time' })).toBeNull();
  });

  it('Mac: both Mac installers, Apple chip first, and the one-time Open Anyway steps', () => {
    setUA(MAC);
    renderWithApp(<DownloadPage />);
    const mine = screen.getByRole('region', { name: 'For your Mac' });
    const links = within(mine).getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual([`${LATEST}Therapysts-Desk-mac-apple-chip.dmg`, `${LATEST}Therapysts-Desk-mac-intel.dmg`]);
    const steps = screen.getByRole('region', { name: 'Opening it the first time' });
    expect(within(steps).getByText('Open Anyway')).toBeTruthy();
    expect(within(steps).getByText('Privacy & Security')).toBeTruthy();
  });

  it('a phone gets every installer to choose from', () => {
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1');
    renderWithApp(<DownloadPage />);
    expect(screen.getByRole('heading', { name: 'Choose your computer' })).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /Download for/ })).toHaveLength(5);
  });
});
