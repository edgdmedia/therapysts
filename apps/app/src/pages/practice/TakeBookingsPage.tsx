import { Navigate } from 'react-router-dom';
import { CalendarDays, CreditCard, BellRing, NotebookPen, ClipboardList, FileText, Lock } from 'lucide-react';
import { Button, Card, Page, PageHeader } from '@therapysts/ui';
import { useAuth } from '../../context/AuthContext';
import { useStartBookingSetup } from './profile/useStartBookingSetup';

const WHAT_YOU_GET = [
  { icon: CalendarDays, title: 'Your own booking page', body: 'Clients choose a service and an open time from your profile. You set the times and fees.' },
  { icon: CreditCard, title: 'Paid when they book', body: 'Clients pay in naira as they book, so your time is held for people who have paid.' },
  { icon: BellRing, title: 'Confirmations and reminders', body: 'Clients get their confirmation and reminders without you sending a message.' },
  { icon: NotebookPen, title: 'Your schedule and notes', body: 'Sessions, clients and session notes in one place, next to your profile.' },
  { icon: ClipboardList, title: 'Assessments clients complete', body: 'Send standard assessments before or between sessions and see the scored result in the client record.' },
  { icon: FileText, title: 'Forms and consent', body: 'Intake forms, questionnaires and consent forms with signatures stay attached to the client record, not scattered across email.' },
  { icon: Lock, title: 'Encrypted clinical notes', body: 'Session notes are stored encrypted and kept with the practice record, with access limited to your practice team.' },
];

/**
 * Profile first (§6.8): the one invitation into the practice. Until booking is
 * switched on, this is where the practice pages would be; after, it opens
 * Today.
 */
export function TakeBookingsPage() {
  const { profile } = useAuth();
  const { start, busy } = useStartBookingSetup();
  if (profile?.onboardingIntent !== 'PROFILE') return <Navigate to="/dashboard" replace />;
  return (
    <Page size="narrow" header={<PageHeader eyebrow="YOUR PRACTICE" title="Take bookings" />}>
      <p className="m-0 text-[14px] leading-relaxed text-[var(--desk-text-body)]">
        Let clients book and pay for sessions straight from your profile. Setting up takes about five minutes: add a service with its fee and the
        times you are open.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {WHAT_YOU_GET.map((w) => (
          <Card key={w.title} padding="p-5" className="space-y-1.5">
            <w.icon className="h-5 w-5 text-[var(--desk-pine-600)]" aria-hidden="true" />
            <p className="m-0 text-[14px] font-bold text-[var(--desk-text)]">{w.title}</p>
            <p className="m-0 text-[13px] leading-relaxed text-[var(--desk-text-muted)]">{w.body}</p>
          </Card>
        ))}
      </div>
      <div>
        <Button onClick={() => void start()} disabled={busy}>
          {busy ? 'Switching on…' : 'Switch on booking'}
        </Button>
        <p className="mt-2 mb-0 text-[12.5px] text-[var(--desk-text-subtle)]">
          Booking is part of Starter. Switching on starts a 14-day free trial, with no card needed. Your profile stays free either way.
        </p>
      </div>
    </Page>
  );
}
