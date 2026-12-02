import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { assertTreatsClient, ClinicalViewer, readableNotes } from '../../common/clinical-access';
import { decryptNoteFields } from '../../common/field-encryption';
import { MEDIA_ORIGIN, TENANT_ROOT_DOMAIN } from '../../common/origins';
import { lazyModule } from '../../common/lazy-module';
import { AuditService } from '../audit/audit.service';
import { BUILTIN_INSTRUMENTS } from '../assessments/builtin-instruments';
import { PLAN_SELECT, practiceEntitlements } from '../entitlements/entitlements';
import { Letterhead, dayLabel, longDay, monthLabel, timeLabel } from './document-frame';
import { clientSummaryPdf, GoalStatus, parentSummaryPdf, sessionReportPdf } from './document-renderers';
import type sharpType from 'sharp';

const loadSharp = lazyModule<typeof sharpType>(() => import('sharp'));
const DATA_IMAGE = /^data:image\/(?:png|jpeg|gif|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export interface Actor {
  userId: bigint;
  profileId: bigint;
  viewer: ClinicalViewer;
}

const fullName = (p?: { firstName?: string | null; lastName?: string | null } | null) => `${p?.firstName ?? ''} ${p?.lastName ?? ''}`.trim();
const formatLabel = (f: string | null | undefined) => (f === 'IN_PERSON' ? 'In person' : 'Video');
const instrumentName = (key: string) => BUILTIN_INSTRUMENTS.find((i) => i.key === key)?.shortName ?? key.replace(/_/g, '-');

/** "YYYY-MM-DD" → a Date at the start (or end) of that Lagos day. */
export function parseDay(value: unknown, end = false): Date | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T${end ? '23:59:59.999' : '00:00:00.000'}+01:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/**
 * The practice documents: session report, client summary of care and parent
 * summary (the hours log lives with the hours module and uses `letterhead`).
 * Clinical documents are for the treating clinician or staff who can see all
 * sessions, carry signed notes only, and every export is audit-logged.
 */
@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async letterhead(tenantId: bigint): Promise<Letterhead> {
    const t = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true, address: true, city: true, publicEmail: true, publicPhone: true, logoUrl: true, primaryColor: true, slug: true, customDomain: true, customDomainStatus: true, ...PLAN_SELECT },
    });
    if (!t) throw new NotFoundException('Practice not found');
    return {
      name: t.name,
      address: [t.address, t.city].filter(Boolean).join(', ') || null,
      email: t.publicEmail,
      phone: t.publicPhone,
      web: t.customDomain && t.customDomainStatus === 'ACTIVE' ? t.customDomain : `${t.slug}.${TENANT_ROOT_DOMAIN}`,
      logo: await this.logoPng(t.logoUrl),
      colour: t.primaryColor,
      // The top plan sends documents under the practice's name alone.
      poweredBy: !practiceEntitlements(t).unbrandedDocuments,
    };
  }

  /**
   * The practice logo as PNG for the PDF. Only a stored image or one on our
   * own media domain is read (never an arbitrary URL from the server); any
   * failure falls back to the practice's initials.
   */
  async logoPng(logoUrl: string | null | undefined): Promise<Buffer | null> {
    const logo = logoUrl?.trim();
    if (!logo) return null;
    try {
      let bytes: Buffer | null = null;
      const inline = DATA_IMAGE.exec(logo);
      if (inline) bytes = Buffer.from(inline[1]!, 'base64');
      else if (MEDIA_ORIGIN && logo.startsWith(`${MEDIA_ORIGIN}/`)) {
        const res = await fetch(logo, { signal: AbortSignal.timeout(4000) });
        if (!res.ok) return null;
        bytes = Buffer.from(await res.arrayBuffer());
      }
      if (!bytes || bytes.length > MAX_LOGO_BYTES) return null;
      const sharp = await loadSharp();
      return await sharp(bytes).resize({ height: 160, width: 160, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
    } catch (err) {
      this.logger.warn(`practice logo not drawn: ${(err as Error).message}`);
      return null;
    }
  }

  private async actorName(tenantId: bigint, profileId: bigint) {
    const me = await this.prisma.profile.findFirst({ where: { id: profileId, tenantId }, select: { firstName: true, lastName: true, email: true } });
    return fullName(me) || me?.email || 'Practice staff';
  }

  private async record(actor: Actor, tenantId: bigint, kind: string, targetType: string, targetId: bigint, meta: Record<string, string> = {}) {
    await this.audit.record({ actorUserId: actor.userId, action: 'document.exported', targetType, targetId, meta: { tenantId: String(tenantId), kind, ...meta } });
  }

  private async client(tenantId: bigint, actor: Actor, clientProfileId: bigint) {
    const client = await this.prisma.profile.findFirst({
      where: { id: clientProfileId, tenantId, role: 'CLIENT' },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    if (!client) throw new NotFoundException('Client not found');
    await assertTreatsClient(this.prisma, tenantId, actor.viewer, clientProfileId);
    return client;
  }

  // ── Session report ────────────────────────────────────────────────────

  async sessionReport(tenantId: bigint, actor: Actor, bookingId: bigint) {
    const booking = await this.prisma.consultBooking.findFirst({
      where: { id: bookingId, tenantId },
      select: {
        id: true, status: true, format: true, clientProfileId: true,
        client: { select: { firstName: true, lastName: true, email: true } },
        service: { select: { title: true } },
        availability: { select: { startsAt: true, endsAt: true, providerProfileId: true, therapist: { select: { profile: { select: { firstName: true, lastName: true } } } } } },
      },
    });
    if (!booking) throw new NotFoundException('Session not found');
    await assertTreatsClient(this.prisma, tenantId, actor.viewer, booking.clientProfileId);

    const [note, responses, next, exportedBy, head] = await Promise.all([
      this.prisma.clinicalNote.findFirst({
        where: { tenantId, bookingId: booking.id, isLocked: true, ...readableNotes(actor.viewer) },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.assessmentResponse.findMany({
        where: { tenantId, clientProfileId: booking.clientProfileId, assignment: { bookingId: booking.id } },
        orderBy: { completedAt: 'asc' },
      }),
      this.prisma.consultBooking.findFirst({
        where: { tenantId, clientProfileId: booking.clientProfileId, status: 'CONFIRMED', availability: { startsAt: { gt: booking.availability.startsAt } } },
        orderBy: { availability: { startsAt: 'asc' } },
        select: { format: true, availability: { select: { startsAt: true } } },
      }),
      this.actorName(tenantId, actor.profileId),
      this.letterhead(tenantId),
    ]);

    const assessments = await Promise.all(
      responses.map(async (r) => {
        const prev = await this.prisma.assessmentResponse.findFirst({
          where: { tenantId, clientProfileId: booking.clientProfileId, instrumentKey: r.instrumentKey, completedAt: { lt: r.completedAt } },
          orderBy: { completedAt: 'desc' },
          select: { totalScore: true, severityLabel: true, completedAt: true },
        });
        return {
          name: instrumentName(r.instrumentKey),
          score: String(r.totalScore),
          level: r.severityLabel,
          previous: prev ? `${prev.totalScore}, ${prev.severityLabel.toLowerCase()} (${dayLabel(prev.completedAt)})` : 'First time',
        };
      }),
    );

    const readable = note ? decryptNoteFields(note) : null;
    const pdf = await sessionReportPdf(head, {
      clientName: fullName(booking.client) || booking.client.email,
      therapistName: fullName(booking.availability.therapist?.profile) || 'Therapist',
      serviceTitle: booking.service.title,
      startsAt: booking.availability.startsAt,
      endsAt: booking.availability.endsAt,
      format: formatLabel(booking.format),
      attendance: booking.status === 'COMPLETED' ? 'Attended' : booking.status === 'CANCELLED' ? 'Cancelled' : 'Scheduled',
      note: readable ? { subjective: readable.subjective, objective: readable.objective, assessment: readable.assessment, plan: readable.plan, signedAt: note!.updatedAt } : null,
      assessments,
      nextSession: next ? `${longDay(next.availability.startsAt)}, ${timeLabel(next.availability.startsAt)} WAT · ${formatLabel(next.format)}` : null,
      exportedBy,
      generatedAt: new Date(),
    });
    await this.record(actor, tenantId, 'session_report', 'booking', booking.id);
    return { pdf, filename: `session-report-${booking.availability.startsAt.toISOString().slice(0, 10)}.pdf` };
  }

  // ── Parent summary ────────────────────────────────────────────────────

  async parentSummary(tenantId: bigint, actor: Actor, clientProfileId: bigint, body: Record<string, unknown>) {
    const from = parseDay(body.from);
    const to = parseDay(body.to, true);
    if (!from || !to) throw new BadRequestException('Choose the dates the summary covers.');
    if (from > to) throw new BadRequestException('The start date must be before the end date.');
    const client = await this.client(tenantId, actor, clientProfileId);
    const now = new Date();

    const [bookings, next, head] = await Promise.all([
      this.prisma.consultBooking.findMany({
        where: { tenantId, clientProfileId, status: { in: ['COMPLETED', 'CANCELLED'] }, availability: { startsAt: { gte: from, lte: to < now ? to : now } } },
        orderBy: { availability: { startsAt: 'desc' } },
        select: { status: true, format: true, service: { select: { title: true } }, availability: { select: { startsAt: true, therapist: { select: { profile: { select: { firstName: true, lastName: true } } } } } } },
      }),
      this.prisma.consultBooking.findFirst({
        where: { tenantId, clientProfileId, status: 'CONFIRMED', availability: { startsAt: { gt: now } } },
        orderBy: { availability: { startsAt: 'asc' } },
        select: { availability: { select: { startsAt: true } } },
      }),
      this.letterhead(tenantId),
    ]);
    const tips = (Array.isArray(body.tips) ? body.tips : []).slice(0, 5).map((t) => text(t, 200));
    const pdf = await parentSummaryPdf(head, {
      clientFirstName: client.firstName?.trim() || fullName(client) || 'Your child',
      recipient: text(body.recipient, 120),
      periodLabel: `${dayLabel(from)} to ${dayLabel(to)}`,
      therapistName: fullName(bookings[0]?.availability.therapist?.profile) || 'Your therapist',
      attended: bookings.filter((b) => b.status === 'COMPLETED').length,
      total: bookings.length,
      nextSession: next ? `${dayLabel(next.availability.startsAt)}, ${timeLabel(next.availability.startsAt)}` : null,
      sessions: bookings.map((b) => ({
        date: b.availability.startsAt,
        label: `${b.service.title} · ${formatLabel(b.format).toLowerCase()}`,
        attended: b.status === 'COMPLETED' ? 'Yes' : 'No, cancelled',
      })),
      progress: text(body.progress, 3000),
      tips,
      generatedAt: now,
    });
    await this.record(actor, tenantId, 'parent_summary', 'client', clientProfileId, { from: body.from as string, to: body.to as string });
    return { pdf, filename: `session-summary-${client.firstName ?? 'client'}-${now.toISOString().slice(0, 10)}.pdf`.toLowerCase() };
  }

  // ── Client summary of care ────────────────────────────────────────────

  async clientSummary(tenantId: bigint, actor: Actor, clientProfileId: bigint, body: Record<string, unknown>) {
    const client = await this.client(tenantId, actor, clientProfileId);
    const now = new Date();
    const [bookings, responses, notes, exportedBy, head] = await Promise.all([
      this.prisma.consultBooking.findMany({
        where: { tenantId, clientProfileId, status: { in: ['COMPLETED', 'CANCELLED', 'CONFIRMED'] } },
        orderBy: { availability: { startsAt: 'desc' } },
        select: { id: true, status: true, format: true, service: { select: { title: true } }, availability: { select: { startsAt: true, therapist: { select: { profile: { select: { firstName: true, lastName: true } } } } } } },
      }),
      this.prisma.assessmentResponse.findMany({
        where: { tenantId, clientProfileId },
        orderBy: { completedAt: 'asc' },
        select: { instrumentKey: true, totalScore: true, severityLabel: true, completedAt: true },
      }),
      this.prisma.clinicalNote.findMany({
        where: { tenantId, clientProfileId, isLocked: true, bookingId: { not: null }, ...readableNotes(actor.viewer) },
        select: { bookingId: true, plan: true, subjective: true, objective: true, assessment: true },
      }),
      this.actorName(tenantId, actor.profileId),
      this.letterhead(tenantId),
    ]);

    const past = bookings.filter((b) => b.availability.startsAt <= now && b.status !== 'CONFIRMED');
    const attended = past.filter((b) => b.status === 'COMPLETED');
    const upcoming = bookings.some((b) => b.status === 'CONFIRMED' && b.availability.startsAt > now);
    const formats = new Map<string, number>();
    for (const b of attended) formats.set(formatLabel(b.format), (formats.get(formatLabel(b.format)) ?? 0) + 1);
    const services = new Map<string, number>();
    for (const b of attended) services.set(b.service.title, (services.get(b.service.title) ?? 0) + 1);

    // The focus of a session: the first sentence of its signed note's plan.
    const focusOf = new Map<string, string>();
    for (const n of notes) {
      const plan = decryptNoteFields(n).plan?.trim() ?? '';
      focusOf.set(String(n.bookingId), plan.split(/(?<=[.!?])\s|\n/)[0]!.slice(0, 160));
    }
    const shown = attended.slice(0, 6);
    const missed = past.filter((b) => b.status === 'CANCELLED').length;
    const earlier = attended.length - shown.length;

    // Scores: one column per month with a response, latest six.
    const monthKey = (d: Date) => d.toISOString().slice(0, 7);
    const months = [...new Set(responses.map((r) => monthKey(r.completedAt)))].slice(-6);
    const byInstrument = new Map<string, typeof responses>();
    for (const r of responses) byInstrument.set(r.instrumentKey, [...(byInstrument.get(r.instrumentKey) ?? []), r]);
    const rows = [...byInstrument.entries()].map(([key, rs]) => {
      const values = months.map((m) => {
        const inMonth = rs.filter((r) => monthKey(r.completedAt) === m);
        return inMonth.length ? inMonth[inMonth.length - 1]!.totalScore : null;
      });
      const first = rs[0]!.totalScore;
      const last = rs[rs.length - 1]!;
      const trend = rs.length < 2 ? 'One score' : last.totalScore < first ? 'Falling' : last.totalScore > first ? 'Rising' : 'Steady';
      return { name: instrumentName(key), values, trend, latest: last.severityLabel };
    });

    const goals = (Array.isArray(body.goals) ? body.goals : []).slice(0, 10).map((g) => {
      const status = (g as { status?: unknown })?.status;
      return {
        text: text((g as { text?: unknown })?.text, 200),
        status: (['MET', 'IN_PROGRESS', 'NOT_STARTED'].includes(status as string) ? status : 'IN_PROGRESS') as GoalStatus,
      };
    });

    const pdf = await clientSummaryPdf(head, {
      clientName: fullName(client) || client.email,
      careSince: attended.length ? attended[attended.length - 1]!.availability.startsAt : null,
      careStatus: upcoming ? 'Ongoing' : attended.length ? `Last seen ${dayLabel(attended[0]!.availability.startsAt)}` : 'Not started',
      therapistName: fullName(bookings[0]?.availability.therapist?.profile) || 'Therapist',
      attended: attended.length,
      held: past.length,
      formats: [...formats.entries()].map(([f, n]) => `${n} ${f.toLowerCase()}`).join(' · '),
      serviceTitle: [...services.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '',
      reason: text(body.reason, 3000),
      goals,
      scores: { months: months.map((m) => monthLabel(new Date(`${m}-15T12:00:00Z`))), rows },
      course: shown.map((b) => ({ date: b.availability.startsAt, format: formatLabel(b.format), focus: focusOf.get(String(b.id)) ?? '' })),
      earlierNote: earlier || missed ? [earlier ? `and ${earlier} earlier session${earlier === 1 ? '' : 's'}` : '', missed ? `${missed} cancelled` : ''].filter(Boolean).join('; ') : null,
      standing: text(body.standing, 3000),
      exportedBy,
      generatedAt: now,
    });
    await this.record(actor, tenantId, 'client_summary', 'client', clientProfileId);
    return { pdf, filename: `summary-of-care-${now.toISOString().slice(0, 10)}.pdf` };
  }

  /** Detailed hours exports carry notes: audit them like the others. */
  async recordHoursExport(actor: Actor, tenantId: bigint, detail: string) {
    await this.record(actor, tenantId, `hours_log_${detail}`, 'profile', actor.profileId);
  }
}
