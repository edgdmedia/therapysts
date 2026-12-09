import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, Download, IdCard, Loader2, LogOut, Settings, ShieldCheck, Sparkles } from 'lucide-react';
import { compareVersions } from '../../lib/version';
import { useInstallState } from '../../lib/install';
import { InstallAppDialog } from '../pwa/InstallAppDialog';
import { useAuth } from '../../context/AuthContext';
import { AdminSwitchDialog } from '../AdminSwitchDialog';

/*
 * B1: the practice dashboard's account menu, in the header bar beside the
 * notification bell. Same sign-out handler and admin-switch pattern as
 * AccountMenu.tsx (the sidebar variant); kept separate so each can be styled
 * for its own position without one component carrying two sets of classes.
 *
 * Accessible menu pattern (WCAG 2.1.1, APG menu button):
 *   - The trigger button has aria-haspopup="menu" and aria-expanded.
 *   - The menu div has role="menu" and each item has role="menuitem".
 *   - Escape closes the menu and returns focus to the trigger button.
 *   - ArrowDown / ArrowUp wrap focus between items.
 *   - Links and buttons activate natively on Enter / Space.
 *   - Clicking an item closes the menu before navigating.
 *   - Focus moves to the first item when the menu opens.
 *
 * Mobile (≤ 640 px): the avatar and a chevron still show; the name label is
 * hidden so the button stays compact inside the header bar. The dropdown opens
 * below the button, aligned to the right edge.
 */

const ITEM =
  'flex items-center gap-2 w-full px-3 py-2 text-[13.5px] font-semibold rounded-[8px] text-[var(--desk-text)] hover:bg-[var(--desk-pine-100)] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--desk-pine-600)]';
const SIGN_OUT_ITEM =
  'flex items-center gap-2 w-full px-3 py-2 text-[13px] font-semibold rounded-[8px] text-[var(--desk-danger)] hover:bg-[var(--desk-danger-bg)] disabled:opacity-50 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--desk-danger)]';

export function HeaderAccountMenu() {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [adminSwitchOpen, setAdminSwitchOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const installed = useInstallState() === 'installed';
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close when a click lands outside both the trigger and the menu.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!btnRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  // Focus the first menuitem when the menu opens.
  useEffect(() => {
    if (!open) return;
    const first = menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]');
    first?.focus();
  }, [open]);

  const handleSignOut = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? []);
    const idx = items.indexOf(document.activeElement as HTMLElement);

    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      btnRef.current?.focus();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(idx + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  const firstName = profile?.firstName ?? '';
  const lastName = (profile as { lastName?: string } | null)?.lastName ?? '';
  const displayName = [firstName, lastName].filter(Boolean).join(' ') || profile?.email || 'Account';
  // A release this person has not opened the notes for yet.
  const unread = profile != null && compareVersions(profile.whatsNewSeenVersion, __APP_VERSION__) < 0;
  const initials = displayName.split(' ').slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('');

  return (
    <div className="relative">
      <button
        ref={btnRef}
        type="button"
        data-tour="account-menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu: ${displayName}${unread ? ', new release notes' : ''}`}
        onClick={() => setOpen((v) => !v)}
        className="relative flex items-center gap-2 px-2 py-1.5 rounded-[10px] cursor-pointer hover:bg-[var(--desk-pine-100)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--desk-pine-600)]"
      >
        {profile?.avatarUrl ? (
          <img
            src={profile.avatarUrl}
            alt=""
            className="h-7 w-7 rounded-[8px] object-cover shrink-0"
          />
        ) : (
          <div className="h-7 w-7 rounded-[8px] bg-[var(--desk-pine-600)] text-white flex items-center justify-center font-extrabold text-[11px] shrink-0">
            {initials}
          </div>
        )}
        {/* Name visible on sm screens and above; hidden on very narrow phones. */}
        <span className="hidden sm:block max-w-[120px] truncate text-[13px] font-semibold text-[var(--desk-text)] leading-none">
          {displayName}
        </span>
        {unread ? (
          <span
            data-testid="whats-new-dot"
            aria-hidden="true"
            className="absolute left-[30px] top-[4px] h-2.5 w-2.5 rounded-full bg-[var(--desk-danger)] ring-2 ring-[var(--desk-card)]"
          />
        ) : null}
        <ChevronDown
          aria-hidden="true"
          className={`hidden sm:block h-3.5 w-3.5 text-[var(--desk-text-muted)] shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Account menu for ${displayName}`}
          onKeyDown={onKeyDown}
          className="absolute right-0 top-full mt-1 z-50 w-[224px] rounded-[14px] bg-[var(--desk-card)] border border-[var(--desk-border)] shadow-[0_8px_30px_rgba(15,27,51,.14)] p-1.5 space-y-0.5"
        >
          {/* Name and practice shown as a header block — not a menu item */}
          <div className="px-3 py-2 border-b border-[var(--desk-border)] mb-1">
            <p className="text-[13px] font-bold text-[var(--desk-text)] truncate leading-snug">{displayName}</p>
            {profile?.practiceName ? (
              <p className="text-[11px] text-[var(--desk-text-muted)] truncate leading-snug">{profile.practiceName}</p>
            ) : null}
          </div>

          <Link
            to="/dashboard/profile"
            role="menuitem"
            onClick={() => setOpen(false)}
            className={ITEM}
          >
            <IdCard className="h-4 w-4 shrink-0" aria-hidden="true" />
            My profile
          </Link>

          <Link
            to="/dashboard/settings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className={ITEM}
          >
            <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
            Settings
          </Link>

          <Link
            to="/dashboard/whats-new"
            role="menuitem"
            onClick={() => setOpen(false)}
            className={ITEM}
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            What's new
            {unread ? (
              <span className="ml-auto rounded-full bg-[var(--desk-pine-600)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                New
              </span>
            ) : null}
          </Link>

          {installed ? null : (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setInstallOpen(true);
              }}
              className={ITEM}
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              Install app
            </button>
          )}

          {profile?.platformAdmin && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setAdminSwitchOpen(true);
              }}
              className={ITEM}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              Switch to admin
            </button>
          )}

          <div className="h-px bg-[var(--desk-border)] my-1" aria-hidden="true" />

          <button
            type="button"
            role="menuitem"
            onClick={handleSignOut}
            disabled={loggingOut}
            className={SIGN_OUT_ITEM}
          >
            {loggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            Log out
          </button>

          <p className="px-3 pt-1 text-[11px] text-[var(--desk-text-muted)]">Version {__APP_VERSION__}</p>
        </div>
      )}

      {adminSwitchOpen && <AdminSwitchDialog onClose={() => setAdminSwitchOpen(false)} />}
      {installOpen && <InstallAppDialog appName="Therapysts Desk" offerDesktop onClose={() => setInstallOpen(false)} />}
    </div>
  );
}
