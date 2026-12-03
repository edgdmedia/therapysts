import { useEffect, useState, type ComponentProps } from 'react';
import { useToast } from '@therapysts/ui';
import { api } from '../../utils/apiClient';
import { SchedulePage } from './SchedulePage';

type Event = ComponentProps<typeof SchedulePage>['sessions'][number];
type Row = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  paymentMethod: string;
  holdExpiresAt: string | null;
  bookedBy: string | null;
  client: { id: string; name: string };
  serviceTitle: string;
  practice: { profileId: string; name: string };
};

/**
 * Schedule, All practices (docs/plans/2026-12-03-all-practices-view.md,
 * phase 4): the same calendar, holding my own sessions at every practice,
 * each named with its practice.
 */
export function AllPracticesSchedule() {
  const toast = useToast();
  const [sessions, setSessions] = useState<Event[]>([]);
  useEffect(() => {
    api
      .get<Row[]>('/v1/consult/me/sessions?status=all')
      .then((rows) =>
        setSessions(
          rows
            .filter((r) => r.status !== 'CANCELLED')
            .map((r) => ({
              id: r.id,
              clientId: r.client.id,
              title: `${r.client.name} · ${r.practice.name}`,
              type: r.serviceTitle,
              startsAt: r.startsAt,
              endsAt: r.endsAt,
              category: 'individual' as const,
              status: r.status,
              paymentMethod: r.paymentMethod,
              holdExpiresAt: r.holdExpiresAt,
              bookedBy: r.bookedBy,
              bookingStatus: r.status,
              practice: r.practice,
            })),
        ),
      )
      .catch(() => toast.error("We couldn't load your sessions. Please refresh."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <SchedulePage sessions={sessions} setSessions={setSessions} clients={[]} allPractices />;
}
