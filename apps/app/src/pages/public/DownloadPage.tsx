import React from 'react';
import { Download, Monitor } from 'lucide-react';
import { DESKTOP_INSTALLERS, MAC_APP_SIGNED, desktopPlatform, type DesktopPlatform } from '../../lib/desktop';

interface Installer {
  label: string;
  detail: string;
  href: string;
}

const MAC: Installer[] = [
  { label: 'Download for Mac (Apple chip)', detail: 'M1 or later, most Macs since 2021', href: DESKTOP_INSTALLERS.macAppleChip },
  { label: 'Download for Mac (Intel)', detail: 'Older Macs with an Intel processor', href: DESKTOP_INSTALLERS.macIntel },
];
const WINDOWS: Installer[] = [{ label: 'Download for Windows', detail: 'Windows 10 or 11, 64-bit', href: DESKTOP_INSTALLERS.windows }];
const LINUX: Installer[] = [
  { label: 'Download for Linux (AppImage)', detail: 'Runs on most distributions', href: DESKTOP_INSTALLERS.linuxAppImage },
  { label: 'Download for Linux (.deb)', detail: 'Ubuntu and Debian', href: DESKTOP_INSTALLERS.linuxDeb },
];

const NAMES: Record<DesktopPlatform, string> = { mac: 'Mac', windows: 'Windows', linux: 'Linux' };

/** Each platform's installers; the Mac's only once the app is signed by Apple (desktop.ts). */
function installersFor(platform: DesktopPlatform): Installer[] {
  if (platform === 'mac') return MAC_APP_SIGNED ? MAC : [];
  return platform === 'windows' ? WINDOWS : LINUX;
}

function InstallerLink({ installer, primary }: { installer: Installer; primary?: boolean }) {
  return (
    <a
      href={installer.href}
      className={[
        'flex items-center gap-3 rounded-[14px] px-4 py-3 text-left transition-colors',
        primary
          ? 'bg-[var(--desk-pine-600)] text-white hover:bg-[var(--desk-pine-700)]'
          : 'border border-[var(--desk-border)] text-[var(--desk-text)] hover:bg-[var(--desk-surface)]',
      ].join(' ')}
    >
      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="flex flex-col">
        <span className="text-[14px] font-bold">{installer.label}</span>
        <span className={`text-[12px] ${primary ? 'text-white/80' : 'text-[var(--desk-text-muted)]'}`}>{installer.detail}</span>
      </span>
    </a>
  );
}

/** Therapysts Desk for computers: the right installer first, then every other one. */
export function DownloadPage() {
  const platform = desktopPlatform();
  const mine = platform ? installersFor(platform) : [];
  const others = (['mac', 'windows', 'linux'] as const).filter((p) => p !== platform).flatMap(installersFor);
  const macWaiting = platform === 'mac' && !MAC_APP_SIGNED;

  return (
    <main className="min-h-screen bg-[var(--desk-surface-muted)] text-[var(--desk-text)] font-outfit flex items-center justify-center p-6">
      <div className="w-full max-w-[520px] bg-white rounded-[24px] p-8 shadow-[0_24px_80px_rgba(15,23,42,.14)] border border-[var(--desk-border)] space-y-6">
        <div className="space-y-2 text-center">
          <div className="h-[56px] w-[56px] rounded-[18px] bg-[var(--desk-pine-100)] text-[var(--desk-pine-600)] flex items-center justify-center mx-auto">
            <Monitor className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-[22px] font-extrabold leading-tight">Therapysts Desk for your computer</h1>
          <p className="text-[14px] text-[var(--desk-text-body)]">
            The full Desk in its own window, with notifications even when it is closed. It updates itself.
          </p>
        </div>

        {mine.length ? (
          <section aria-label={`For your ${NAMES[platform!]}`} className="space-y-2">
            {mine.map((installer, i) => (
              <InstallerLink key={installer.href} installer={installer} primary={i === 0} />
            ))}
          </section>
        ) : null}

        {macWaiting ? (
          <section className="rounded-[14px] bg-[var(--desk-surface)] border border-[var(--desk-border)] p-4 space-y-2 text-[13.5px] text-[var(--desk-text-body)]">
            <h2 className="text-[14px] font-bold text-[var(--desk-text)]">The Mac app is coming soon</h2>
            <p>Until then, install the Desk from your browser. It opens in its own window and sends notifications too:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Safari:</strong> open the Desk, then choose File, then Add to Dock.
              </li>
              <li>
                <strong>Chrome or Edge:</strong> open the Desk and click the install icon at the right of the address bar.
              </li>
            </ul>
          </section>
        ) : null}

        {others.length ? (
          <section aria-label="Other computers" className="space-y-2">
            <h2 className="text-[12px] font-black tracking-[0.12em] uppercase text-[var(--desk-text-subtle)]">
              {mine.length || macWaiting ? 'Other computers' : 'Choose your computer'}
            </h2>
            {others.map((installer) => (
              <InstallerLink key={installer.href} installer={installer} />
            ))}
          </section>
        ) : null}

        <p className="text-center">
          <a href="/" className="text-[13px] font-bold text-[var(--desk-text-muted)] hover:text-[var(--desk-text)]">
            Back to the Desk
          </a>
        </p>
      </div>
    </main>
  );
}
