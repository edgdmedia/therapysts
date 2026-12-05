import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ConsentNotice, consentComplete, useMyConsents, type GivenConsent } from '../../../components/consent/ConsentNotice';
import { useSearchParams } from 'react-router-dom';
import { Button, tenantBrandStyle } from '@therapysts/ui';
import { API_BASE, api, getSubdomainTenantSlug } from '../../../utils/apiClient';
import { useAuth } from '../../../context/AuthContext';
import { STEP_PARAM, canContinue, initialState, stepFromUrl, wizardReducer, type Step } from './bookingWizard';
import { slotFormats, formatOf, whenLabel } from './bookingSlots';
import { useBookingData } from './useBookingData';
import { payInPopup } from './paystackPopup';
import {
  AlertBanner,
  BookingHeader,
  BookingProgress,
  PoweredBy,
  StepCard,
  StickyActionBar,
  SummaryCard,
  naira,
  useBookingLayout,
} from './BookingShell';
import { ServiceStep } from './ServiceStep';
import { TimeStep } from './TimeStep';
import { TherapistChooser } from './TherapistChooser';
import { ANY_THERAPIST, anyTherapistSlots, anyTimeId, findTherapist, offersService, teamFor, teamSlots, therapistName as teamMemberName } from './team';
import { DetailsStep, type BookingClient } from './DetailsStep';
import { ReviewPayStep, totalKobo } from './ReviewPayStep';
import { ConfirmationStep, type ConfirmedBooking } from './ConfirmationStep';
import { EmailCodePanel } from './EmailCodePanel';

type BookingResponse = ConfirmedBooking & {
  status: string;
  paymentUrl?: string | null;
  accessCode?: string | null;
  reference?: string | null;
  holdExpiresAt?: string | null;
};

const TITLES: Record<1 | 2 | 3 | 4, string> = { 1: 'Choose a session', 2: 'Pick a time', 3: 'Your details', 4: 'Review and pay' };

/**
 * The client booking flow at a practice's booking link: service, time,
 * details, pay, then the confirmation. Replaces the old one-page form.
 * `previewSlug` renders a practice from outside its own host (Brand settings).
 */
/** BKG-07: the practice's real cities and formats, from its public info. */
export function practiceHeaderLine(practice: { locations?: Array<{ city: string }>; formats?: Array<'ONLINE' | 'IN_PERSON'> } | null | undefined): string | null {
  if (!practice) return null;
  const cities = [...new Set((practice.locations ?? []).map((l) => l.city).filter(Boolean))];
  const fmts = (practice.formats ?? []).map((f) => (f === 'IN_PERSON' ? 'in person' : 'online'));
  if (!cities.length && !fmts.length) return null;
  return [fmts.length ? fmts.join(' & ') : null, cities.length ? `in ${cities.join(', ')}` : null].filter(Boolean).join(' · ');
}

export function BookingWizardPage({ previewSlug }: { previewSlug?: string } = {}) {
  const slug = previewSlug || getSubdomainTenantSlug() || '';
  const data = useBookingData(slug, previewSlug);
  const practice = data.practice;
  const style = useMemo(
    () => tenantBrandStyle(practice?.primaryColor || '#0F3A53', practice?.secondaryColor || '#E3B341') as React.CSSProperties,
    [practice?.primaryColor, practice?.secondaryColor],
  );

  return (
    <div className="desk-tenant min-h-screen h-screen flex flex-col bg-[var(--desk-surface)] font-outfit text-[var(--desk-text)]" style={style}>
      <BookingHeader
        name={practice?.name || 'Booking'}
        logoUrl={practice?.logoUrl}
        rating={{ average: data.reviews.averageRating ?? 0, count: data.reviews.count }}
        profileHref="/"
        subtitle={practiceHeaderLine(data.practice)}
      />
      {data.status === 'ready' && practice && data.takingBookings && !data.fullyBooked ? (
        <Wizard data={data} />
      ) : (
        <div className="flex-1 overflow-y-auto px-4 py-4 min-[601px]:px-8 min-[601px]:py-7">
          <div className="max-w-[640px] mx-auto">
            {data.status === 'error' ? (
              <AlertBanner title="We couldn't load this practice's booking page">Check your connection and refresh the page.</AlertBanner>
            ) : data.status === 'ready' && !data.takingBookings ? (
              <NotTakingBookings name={practice?.name} />
            ) : data.status === 'ready' && data.fullyBooked ? (
              <FullyBooked name={practice?.name} />
            ) : (
              <StepCard step={1} title={TITLES[1]}>
                <ServiceStep status="loading" services={[]} slots={[]} selectedId={null} onChoose={() => {}} />
              </StepCard>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Not an error: the practice has taken all the online bookings its plan allows this month. */
function FullyBooked({ name }: { name?: string }) {
  return (
    <div role="status" className="rounded-[20px] bg-white border border-[var(--desk-border)] px-5 py-6 text-center">
      <h2 className="text-[18px] font-bold text-[var(--desk-text)]">Fully booked this month</h2>
      <p className="mt-1.5 text-[14px] text-[var(--desk-text-body)]">
        {name || 'This practice'} isn't taking new online bookings until next month. Please check back then, or contact the practice directly.
      </p>
    </div>
  );
}

/** Not an error: the practice's plan doesn't include online booking at the moment. */
function NotTakingBookings({ name }: { name?: string }) {
  return (
    <div role="status" className="rounded-[20px] bg-white border border-[var(--desk-border)] px-5 py-6 text-center">
      <h2 className="text-[18px] font-bold text-[var(--desk-text)]">Not taking online bookings</h2>
      <p className="mt-1.5 text-[14px] text-[var(--desk-text-body)]">
        {name || 'This practice'} isn't taking online bookings at the moment. Please contact the practice directly.
      </p>
    </div>
  );
}

function Wizard({ data }: { data: ReturnType<typeof useBookingData> }) {
  const practice = data.practice!;
  const layout = useBookingLayout();
  const { profile, logout } = useAuth();
  const [params, setParams] = useSearchParams();
  const today = useMemo(() => new Date(), []);
  const single = data.services.length === 1 ? data.services[0].id : null;
  const [state, dispatch] = useReducer(wizardReducer, undefined, () => {
    const s = initialState({ singleServiceId: single });
    // Nothing is chosen yet on arrival, so this lands on the first step whatever the address asks for.
    return { ...s, step: stepFromUrl(params.get('step'), s) };
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A free booking was refused until the client confirms their email (EmailCodePanel).
  const [needsCode, setNeedsCode] = useState(false);
  const [confirmed, setConfirmed] = useState<{ booking: ConfirmedBooking; mode: 'paid' | 'transfer' } | null>(null);
  const lastBooking = useRef<BookingResponse | null>(null);

  // Keep the address in step with the wizard, without a history entry per step.
  useEffect(() => {
    if (params.get('step') !== STEP_PARAM[state.step]) {
      const next = new URLSearchParams(params);
      next.set('step', STEP_PARAM[state.step]);
      setParams(next, { replace: true });
    }
  }, [state.step, params, setParams]);

  // Only a client account can book; staff signed in on the same browser are asked to sign in as a client.
  const me: BookingClient | null =
    profile && (profile.role === 'CLIENT' || profile.type === 'user')
      ? { firstName: profile.firstName, lastName: profile.lastName, email: profile.email, phone: (profile as { phone?: string | null }).phone ?? null }
      : null;
  // GAID Art. 18(1): health data and transfers abroad, asked once per practice, before payment.
  const consents = useMyConsents(Boolean(me));
  const [consent, setConsent] = useState<GivenConsent | null>(null);
  const consentNeeded = consents.missing.length > 0;
  const consentReady = !consentNeeded || consentComplete(consents.notice, consent, consents.missing);
  const service = data.services.find((s) => s.id === state.serviceId) ?? null;
  // Clinic teams: the therapists who offer this service and have times; the
  // client chooses only when there is more than one.
  const team = useMemo(() => (service ? teamFor(service, data.therapists, data.slots) : []), [service, data.therapists, data.slots]);
  const choosing = team.length > 1;
  // Decision 9: the service may let the client pick a time and leave the person to the practice.
  const anyAllowed = choosing && Boolean(service?.anyTherapist);
  const anyChosen = anyAllowed && state.therapistId === ANY_THERAPIST;
  const chosenTherapist = choosing ? team.find((t) => t.profileId === state.therapistId) ?? null : null;
  const timeSlots = useMemo(() => {
    if (!service) return data.slots;
    const mine = teamSlots(data.slots, service, chosenTherapist?.profileId ?? null);
    return anyChosen ? anyTherapistSlots(mine) : mine;
  }, [service, data.slots, chosenTherapist, anyChosen]);
  const slot = (anyChosen ? timeSlots : data.slots).find((s) => s.id === state.slotId) ?? null;
  // A chosen therapist who doesn't offer the newly chosen service is let go.
  useEffect(() => {
    const stale = state.therapistId === ANY_THERAPIST ? !anyAllowed : !team.some((t) => t.profileId === state.therapistId);
    if (state.therapistId && service && stale && team.length > 1) {
      dispatch({ type: 'chooseTherapist', therapistId: null });
    }
  }, [state.therapistId, service, team, anyAllowed]);
  // `?therapist=` (Book with me / Book with [name]): that therapist chosen,
  // and their service too when they offer only one. Someone not on the team is ignored.
  const preset = useRef(false);
  useEffect(() => {
    if (preset.current || data.therapists.length === 0) return;
    preset.current = true;
    const t = findTherapist(data.therapists, params.get('therapist'));
    if (!t) return;
    dispatch({ type: 'chooseTherapist', therapistId: t.profileId });
    const offered = data.services.filter((sv) => offersService(sv, t.profileId));
    if (!state.serviceId && offered.length === 1) {
      dispatch({ type: 'chooseService', serviceId: offered[0]!.id });
      if (state.step === 1) dispatch({ type: 'next' });
    }
  }, [data.therapists, data.services, params, state.serviceId, state.step]);
  const total = service ? totalKobo(service, state, slot) : null;
  // No payout account: card is off, and bank transfer (when offered) is the way to pay.
  useEffect(() => {
    if (!data.online && data.bankTransfer && state.payMethod === 'online') dispatch({ type: 'setPayMethod', method: 'transfer' });
  }, [data.online, data.bankTransfer, state.payMethod]);
  // Free or fully discounted: nothing to pay, the booking confirms straight away.
  const free = service !== null && BigInt(total || '0') === 0n;
  const cannotPay = !free && state.payMethod === 'online' && !data.online;
  const needsFormat = Boolean(slot && slotFormats(slot).length > 1);

  function bookingBody(extra: Record<string, unknown> = {}) {
    return {
      serviceId: state.serviceId,
      // "Any available therapist": a real time at that start; the API assigns who.
      ...(anyChosen && slot && service
        ? { availabilityId: anyTimeId(teamSlots(data.slots, service, null), slot), anyTherapist: true }
        : { availabilityId: state.slotId }),
      phone: me?.phone ?? undefined,
      notes: state.note.trim() || undefined,
      format: state.format ?? undefined,
      discountCode: state.discount.status === 'applied' ? state.discount.code : undefined,
      ...(consentNeeded && consent ? { consent } : {}),
      ...extra,
    };
  }

  async function pay() {
    if (!service || !slot) return;
    setBusy(true);
    setError(null);
    try {
      if (state.payMethod === 'transfer') {
        const res = await api.post<BookingResponse>('/v1/consult/public/bookings', bookingBody({ paymentMethod: 'MANUAL' }));
        setConfirmed({ booking: res, mode: 'transfer' });
        dispatch({ type: 'paid' });
        return;
      }

      let accessCode: string | null | undefined;
      if (!state.bookingId) {
        const res = await api.post<BookingResponse>('/v1/consult/public/bookings', bookingBody());
        lastBooking.current = res;
        if (res.status === 'CONFIRMED') {
          // Free, or fully discounted: nothing to pay.
          setConfirmed({ booking: res, mode: 'paid' });
          dispatch({ type: 'paid' });
          return;
        }
        dispatch({ type: 'booked', bookingId: res.bookingId, holdExpiresAt: res.holdExpiresAt ?? null });
        accessCode = res.accessCode;
      } else {
        // Same booking as the attempt that didn't go through, not a second hold.
        const res = await api.post<{ accessCode?: string | null; holdExpiresAt?: string | null }>(`/v1/consult/public/bookings/${state.bookingId}/pay`, { email: me?.email });
        accessCode = res.accessCode;
        // BKG-09: paying again holds the time for a fresh 35 minutes.
        dispatch({ type: 'holdRenewed', holdExpiresAt: res.holdExpiresAt ?? null });
      }
      if (!accessCode) throw new Error('Could not start the payment. Try again.');

      const outcome = await payInPopup(accessCode);
      if (outcome !== 'success') {
        dispatch({ type: 'paymentFailed' });
        return;
      }
      const bookingId = state.bookingId ?? lastBooking.current?.bookingId;
      const settled = await api.post<{ status?: string }>(`/v1/consult/public/bookings/${bookingId}/confirm-payment`, {});
      // BKG-09: paid after the hold ended and the time was taken: refunded.
      if (settled?.status === 'REFUNDED') {
        dispatch({ type: 'refunded' });
        return;
      }
      setConfirmed({ booking: lastBooking.current!, mode: 'paid' });
      dispatch({ type: 'paid' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong';
      // A free session waits for the client to confirm their email; nothing is held yet.
      if ((err as { code?: string })?.code === 'EMAIL_CODE_REQUIRED') {
        setNeedsCode(true);
        return;
      }
      // The notice changed while the page was open: show the new one.
      if ((err as { code?: string })?.code === 'CONSENT_REQUIRED') {
        consents.reload();
        setConsent(null);
        setError(message);
        return;
      }
      if (/no longer available/i.test(message)) {
        dispatch({ type: 'slotTaken' });
      } else if (state.bookingId || lastBooking.current) {
        dispatch({ type: 'paymentFailed' });
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function onContinue() {
    if (state.step === 2) {
      setBusy(true);
      try {
        const fresh = await data.reloadSlots();
        const stillOpen = anyChosen && service && slot ? anyTimeId(teamSlots(fresh, service, null), slot) !== null : fresh.some((s) => s.id === state.slotId);
        if (!stillOpen) {
          dispatch({ type: 'slotTaken' });
          return;
        }
      } catch {
        // Can't re-check right now; booking re-checks on the server anyway.
      } finally {
        setBusy(false);
      }
    }
    if (state.step === 4) return void pay();
    dispatch({ type: 'next' });
  }

  if (state.step === 5 && confirmed) {
    return (
      <main className="flex-1 overflow-y-auto px-4 py-4 min-[601px]:px-8 min-[601px]:py-7">
        <div className="max-w-[640px] mx-auto flex flex-col gap-4">
          <ConfirmationStep booking={confirmed.booking} channel={slot?.channel ?? 'VIDEO'} mode={confirmed.mode} apiBase={API_BASE ?? ''} />
          <PoweredBy />
        </div>
      </main>
    );
  }

  const step = state.step as 1 | 2 | 3 | 4;
  const ctaLabel =
    step === 3
      ? free ? 'Continue' : 'Continue to payment'
      : step === 4
        ? free
          ? 'Confirm booking'
          : state.payMethod === 'transfer'
          ? 'Hold my time'
          : state.paymentStatus === 'failed'
            ? `Try again · ${naira(total ?? '0')}`
            : `Pay ${naira(total ?? '0')}`
        : 'Continue';
  const ctaDisabled = !canContinue(state, Boolean(me), needsFormat) || (step === 1 && data.services.length === 0) || (step === 4 && (cannotPay || needsCode || !consents.loaded || !consentReady));
  // Signed out on step 3, the account form's own button is how the client moves on.
  const showCta = !(step === 1 && data.services.length === 0) && !(step === 3 && !me);
  const onBack = state.step > state.firstStep ? () => dispatch({ type: 'back' }) : undefined;
  const therapistName = slot?.therapistName ?? (chosenTherapist ? teamMemberName(chosenTherapist) : null) ?? (choosing ? null : data.slots[0]?.therapistName) ?? null;

  const subs: Record<1 | 2 | 3 | 4, string> = {
    1: `Pick the kind of session you would like with ${therapistName ?? practice.name}.`,
    2: 'Each time is either online or in person, as set by the practice.',
    3: me ? 'You are signed in, so we can go straight on.' : 'Sign in or create an account to book your session.',
    4: 'Check the details of your session before you confirm.',
  };

  const body =
    step === 1 ? (
      <ServiceStep status="ready" services={data.services} slots={data.slots} selectedId={state.serviceId} onChoose={(id) => dispatch({ type: 'chooseService', serviceId: id })} practiceEmail={practice.publicEmail} />
    ) : step === 2 && service && choosing && !chosenTherapist && !anyChosen ? (
      <TherapistChooser team={team} serviceTitle={service.title} chosenId={null} allowAny={anyAllowed} onChoose={(id) => dispatch({ type: 'chooseTherapist', therapistId: id })} />
    ) : step === 2 && service ? (
      <>
      {choosing && (chosenTherapist || anyChosen) ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--desk-border)] bg-white px-4 py-3 mb-3">
          <span className="text-[13.5px] text-[var(--desk-text-muted)]">Times with <strong className="text-[var(--desk-text)]">{chosenTherapist ? teamMemberName(chosenTherapist) : 'any available therapist'}</strong></span>
          <button type="button" className="text-[13px] font-bold text-[var(--brand-primary,var(--desk-pine-600))] hover:underline cursor-pointer" onClick={() => dispatch({ type: 'chooseTherapist', therapistId: null })}>
            Choose someone else
          </button>
        </div>
      ) : null}
      <TimeStep
        service={service}
        slots={timeSlots}
        today={today}
        state={state}
        dispatch={dispatch}
        practiceAddress={[practice.address, practice.city].filter(Boolean).join(', ') || null}
        practiceContact={{ email: practice.publicEmail, phone: practice.publicPhone }}
        singleService={Boolean(single)}
        onChangeService={() => dispatch({ type: 'goTo', step: 1 })}
      />
      </>
    ) : step === 3 ? (
      <DetailsStep
        me={me}
        onSignOut={() => void logout()}
        onSignedIn={() => dispatch({ type: 'next' })}
        note={state.note}
        onNote={(note) => dispatch({ type: 'setNote', note })}
        therapistName={therapistName}
      />
    ) : step === 4 && service && slot ? (
      <>
        {error ? <AlertBanner title="We couldn't make this booking">{error}</AlertBanner> : null}
        <ReviewPayStep
          service={service}
          slot={slot}
          state={state}
          dispatch={dispatch}
          bankTransfer={data.bankTransfer}
          online={data.online}
          tenantId={practice.id}
          cancellationHours={practice.cancellationHours}
          showSummary={layout !== 'desktop'}
        />
        {consentNeeded && consents.notice ? (
          <ConsentNotice notice={consents.notice} value={consent} onChange={setConsent} only={consents.missing} idPrefix="booking-consent" />
        ) : null}
        {needsCode ? (
          <EmailCodePanel
            email={me?.email}
            onVerified={() => {
              setNeedsCode(false);
              void pay();
            }}
          />
        ) : null}
      </>
    ) : null;

  const desktopNav = (
    <>
      {onBack ? <Button variant="secondary" size="xl" onClick={onBack}>Back</Button> : <span />}
      {showCta ? (
        <Button variant="primary" size="cta" disabled={ctaDisabled || busy} onClick={() => void onContinue()}>
          {busy ? 'One moment…' : ctaLabel}
        </Button>
      ) : null}
    </>
  );

  return (
    <>
      <main className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 min-[601px]:px-8 min-[601px]:pt-7 min-[601px]:pb-6 min-[1024px]:pb-10">
        {/* Capped at 960px on desktop so fields and buttons keep a comfortable length. */}
        <div className={layout === 'desktop' ? 'max-w-[960px] mx-auto grid gap-6 grid-cols-[minmax(0,1fr)_340px] items-start' : 'max-w-[640px] mx-auto'}>
          <div className="flex flex-col gap-[18px] min-w-0">
            <BookingProgress step={state.step as Step} firstStep={state.firstStep} onGoTo={(s) => dispatch({ type: 'goTo', step: s })} />
            <StepCard step={step} title={step === 4 && free ? 'Review and confirm' : TITLES[step]} sub={subs[step]} onBack={onBack} footer={desktopNav}>
              {body}
            </StepCard>
            <PoweredBy />
          </div>
          {layout === 'desktop' ? (
            <SummaryCard
              therapist={slot ? { name: slot.therapistName, title: slot.therapistTitle } : null}
              practiceName={practice.name}
              serviceLabel={service ? `${service.title} · ${service.durationMinutes} min` : null}
              whenLabel={slot ? whenLabel(slot.startsAt) : null}
              formatLabel={slot ? (state.format ? (state.format === 'IN_PERSON' ? 'In person' : 'Online') : slotFormats(slot).join(' or ')) : null}
              discount={state.discount.status === 'applied' ? { code: state.discount.code, savingKobo: state.discount.savingKobo } : null}
              totalKobo={total}
              cancellationHours={practice.cancellationHours}
            />
          ) : null}
        </div>
      </main>
      {layout !== 'desktop' && showCta ? (
        <StickyActionBar totalKobo={service ? total : null} label={ctaLabel} disabled={ctaDisabled} busy={busy} onClick={() => void onContinue()} />
      ) : null}
    </>
  );
}
