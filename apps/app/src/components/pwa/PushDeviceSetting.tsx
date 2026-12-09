import React, { useEffect, useState } from 'react';
import { disablePush, enablePush, pushState, type PushState } from '../../lib/push';

const NOTE: Record<PushState, string> = {
  desktop: 'The desktop app shows a notice for bookings and session reminders while it is open or in the menu bar.',
  unsupported: 'This browser cannot show notifications.',
  'needs-install': 'On iPhone and iPad, install the app first (Share, then Add to Home Screen), then turn this on from the app.',
  unavailable: 'Notifications to devices are not available right now.',
  blocked: 'Notifications are blocked for this site. Allow them in your browser settings, then come back here.',
  off: 'Get a notice on this device for bookings and session reminders, even when the app is closed.',
  on: 'This device shows a notice for bookings and session reminders, even when the app is closed.',
};

/**
 * Notifications on this device: asks the browser for permission and
 * registers the device, or removes it. Each device is set separately.
 */
export function PushDeviceSetting() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    pushState()
      .then((s) => live && setState(s))
      .catch(() => live && setState('unavailable'));
    return () => {
      live = false;
    };
  }, []);

  async function toggle() {
    if (busy || (state !== 'on' && state !== 'off')) return;
    setBusy(true);
    setError(null);
    try {
      if (state === 'on') {
        await disablePush();
        setState('off');
      } else {
        setState(await enablePush());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change notifications on this device');
    } finally {
      setBusy(false);
    }
  }

  if (!state) return null;
  const switchable = state === 'on' || state === 'off';
  const on = state === 'on';

  return (
    <div className="flex items-start gap-3">
      <div className="flex-1">
        <div className="text-[13px] font-bold text-[var(--desk-text)]">Notifications on this device</div>
        <p className="text-[11.5px] text-[var(--desk-text-subtle)] font-medium">{NOTE[state]}</p>
        {error && (
          <p role="alert" className="mt-1 text-[11.5px] font-medium text-[var(--desk-danger)]">
            {error}
          </p>
        )}
      </div>
      {switchable && (
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Notifications on this device"
          disabled={busy}
          onClick={toggle}
          className="relative rounded-full transition-colors cursor-pointer shrink-0 disabled:opacity-60"
          style={{ width: 48, height: 28, backgroundColor: on ? '#15803D' : '#CBD5E1' }}
        >
          <span
            className="absolute top-1/2 -translate-y-1/2 rounded-full bg-white transition-transform duration-[180ms]"
            style={{ width: 20, height: 20, left: 4, transform: `translate(${on ? 20 : 0}px, -50%)` }}
          />
        </button>
      )}
    </div>
  );
}
