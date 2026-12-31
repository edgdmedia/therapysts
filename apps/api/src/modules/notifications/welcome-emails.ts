import { formatLagosDate } from '../../common/lagos-time';
import { PRACTICE_ENTITLEMENTS } from '../entitlements/entitlements';
import type { MessageDetail, MessageLink } from './channels/notification.channel';

/** The parts of a welcome email; the email channel adds the Therapysts logo and layout. */
export interface WelcomeEmail {
  title: string;
  message: string;
  details: MessageDetail[];
  link: string;
  actionLabel: string;
  links: MessageLink[];
}

/** The welcome after a first email verification: what this account can do now. */
export function welcomeEmail(role: string, intent: string | undefined): WelcomeEmail {
  if (role === 'CLIENT') {
    return {
      title: 'Welcome to Therapysts',
      message: 'Your email is confirmed and your account is ready. Everything about your sessions is in one place.',
      details: [
        { label: 'Sessions', value: 'See upcoming and past sessions, and join video sessions from here' },
        { label: 'Forms', value: 'Fill in intake forms and questionnaires your therapist sends' },
        { label: 'Your data', value: 'Download or delete your account any time from Settings' },
      ],
      link: '/portal',
      actionLabel: 'Open my account',
      links: [],
    };
  }
  if (intent === 'PROFILE') {
    return {
      title: 'Your free Therapysts profile is ready',
      message:
        'Your email is confirmed. Your profile is a page clients can find and share: who you are, how you work and how to reach you. It is free for good.',
      details: [
        { label: '1. Finish it', value: 'Add your photo, approach, specialties and fees' },
        { label: '2. Publish it', value: 'Publish when it reads well; you can edit it any time' },
        { label: '3. Share it', value: 'Your link and QR code go on WhatsApp, Instagram and business cards' },
        {
          label: 'When you are ready',
          value: 'Switch on booking to let clients book and pay online. Starter is free for 14 days, no card needed.',
        },
      ],
      link: '/dashboard/profile',
      actionLabel: 'Finish my profile',
      links: [{ label: 'How booking works', url: '/dashboard/take-bookings' }],
    };
  }
  return {
    title: 'Welcome to Therapysts',
    message: 'Your email is confirmed and your practice workspace is active.',
    details: deskSteps(),
    link: '/onboarding',
    actionLabel: 'Set up my practice',
    links: [{ label: 'Your plan', url: '/dashboard/settings/subscription' }],
  };
}

/** Sent when a practice switches on Desk (booking), with its trial end when one started. */
export function deskWelcomeEmail(trialUntil: string | null): WelcomeEmail {
  const starter = PRACTICE_ENTITLEMENTS.STARTER.monthlyBookingLimit;
  const plan: MessageDetail[] = trialUntil
    ? [
        { label: 'Your plan', value: `Starter, free until ${formatLagosDate(new Date(trialUntil))}. No card needed.` },
        { label: 'Includes', value: `${starter} bookings a month, no platform fee, bank transfer payments and Google Calendar sync` },
        { label: 'After the trial', value: 'Choose a plan to keep taking bookings. Your profile stays free and nothing is deleted.' },
      ]
    : [];
  return {
    title: 'Welcome to Therapysts Desk',
    message: 'Booking is on. Clients can now book and pay for sessions from your page, once you add a service and your open times.',
    details: [...plan, ...deskSteps()],
    link: '/onboarding',
    actionLabel: 'Finish setting up',
    links: [{ label: 'Your plan', url: '/dashboard/settings/subscription' }],
  };
}

function deskSteps(): MessageDetail[] {
  return [
    { label: '1. Services', value: 'Add what you offer, how long it takes and its fee' },
    { label: '2. Open times', value: 'Set the hours clients can book' },
    { label: '3. Payments', value: 'Connect your bank account so payments settle to you' },
    { label: '4. Publish and share', value: 'Publish your page, then send clients your link; confirmations and reminders go out for you' },
  ];
}
