import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@therapysts/ui';
import { useOptionalAuth } from '../../../context/AuthContext';
import { api } from '../../../utils/apiClient';

/**
 * "Set up booking" from the profile (§6.8, §6.9). A profile-first account is
 * switched to the full practice view and taken through the set-up steps;
 * an account already in practice mode goes straight to the first missing
 * piece (a service, then open times).
 */
/** `saveFirst`: the profile editor's save, so leaving for set-up never drops what was typed; false stays put. */
export function useStartBookingSetup(saveFirst?: () => Promise<boolean>) {
  const auth = useOptionalAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  /** `practice`: set it up at that practice (a profile id of mine), switching there first. */
  async function start(missing: ('service' | 'availability')[] = ['service', 'availability'], practice?: string) {
    if (saveFirst && !(await saveFirst())) return;
    if (auth?.profile?.onboardingIntent !== 'PROFILE') {
      const page = missing[0] === 'availability' ? '/dashboard/settings/availability' : '/dashboard/settings/services';
      navigate(practice && practice !== String(auth?.profile?.id ?? '') ? `${page}?practice=${practice}` : page);
      return;
    }
    setBusy(true);
    try {
      await api.post('/v1/tenant/switch-on-booking', {});
      await auth?.refreshProfile();
      navigate('/onboarding');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not switch on booking');
      setBusy(false);
      // 402: the trial has been used, so booking needs a plan first.
      if ((err as { status?: number })?.status === 402) navigate('/dashboard/settings/subscription');
    }
  }

  return { start, busy };
}
