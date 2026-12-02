import { BadRequestException, NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DocumentsService, parseDay } from './documents.service';
import { openFrame, table } from './document-frame';
import { hoursPdf } from '../hours/hours-pdf';

const rendered: Record<string, any> = {};
vi.mock('./document-renderers', async (orig) => {
  const real = await orig<typeof import('./document-renderers')>();
  const capture = (name: string, fn: (...a: any[]) => Promise<Buffer>) => async (head: any, data: any) => {
    rendered[name] = { head, data };
    return fn(head, data);
  };
  return {
    ...real,
    sessionReportPdf: capture('session', real.sessionReportPdf),
    parentSummaryPdf: capture('parent', real.parentSummaryPdf),
    clientSummaryPdf: capture('summary', real.clientSummaryPdf),
  };
});


const TENANT = 3n;
const therapist = { firstName: 'Folake', lastName: 'Adeyemi' };
const at = (iso: string) => new Date(iso);

function setup(over: { viewAll?: boolean; treats?: boolean; tier?: string; logoUrl?: string | null } = {}) {
  const prisma: any = {
    tenant: {
      findUnique: vi.fn().mockResolvedValue({
        name: 'Calm Minds Therapy', address: '14 Admiralty Way', city: 'Lagos', publicEmail: 'hello@calmminds.ng', publicPhone: '0801',
        logoUrl: over.logoUrl ?? null, primaryColor: '#2A56A8', slug: 'calm', customDomain: null, customDomainStatus: 'PENDING',
        subscriptionTier: over.tier ?? 'STARTER', subscriptionStatus: 'active', complimentaryUntil: null, complimentaryReason: null,
      }),
    },
    profile: { findFirst: vi.fn().mockResolvedValue({ id: 50n, firstName: 'Adaeze', lastName: 'Okafor', email: 'ada@x.ng' }) },
    consultBooking: {
      findFirst: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
    },
    clinicalNote: { findFirst: vi.fn().mockResolvedValue(null), findMany: vi.fn().mockResolvedValue([]) },
    assessmentResponse: { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn().mockResolvedValue(null) },
  };
  // assertTreatsClient asks consultBooking.findFirst with providerProfileId; answer it separately.
  const booking = {
    id: 900n, status: 'COMPLETED', format: 'ONLINE', clientProfileId: 50n,
    client: { firstName: 'Adaeze', lastName: 'Okafor', email: 'ada@x.ng' },
    service: { title: 'Individual therapy' },
    availability: { startsAt: at('2026-11-28T09:00:00Z'), endsAt: at('2026-11-28T10:00:00Z'), providerProfileId: 7n, therapist: { profile: therapist } },
  };
  prisma.consultBooking.findFirst.mockImplementation(async ({ where }: any) => {
    if (where?.availability?.providerProfileId) return over.treats === false ? null : { id: 1n };
    if (where?.id === 900n) return booking;
    return null; // next session
  });
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const service = new DocumentsService(prisma, audit as any);
  const actor = { userId: 1n, profileId: 7n, viewer: { profileId: 7n, viewAll: over.viewAll ?? false } };
  return { service, prisma, audit, actor };
}

beforeEach(() => {
  for (const k of Object.keys(rendered)) delete rendered[k];
});
afterEach(() => vi.restoreAllMocks());

describe('the letterhead', () => {
  it("is the practice's: name, contact, booking address, and Powered by Therapysts below the top plan", async () => {
    const { service } = setup();
    const head = await service.letterhead(TENANT);
    expect(head).toMatchObject({ name: 'Calm Minds Therapy', address: '14 Admiralty Way, Lagos', email: 'hello@calmminds.ng', poweredBy: true });
    expect(head.web).toMatch(/^calm\./);
  });

  it('drops Powered by on the top plan (Clinic)', async () => {
    const { service } = setup({ tier: 'CLINIC' });
    expect((await service.letterhead(TENANT)).poweredBy).toBe(false);
  });

  it('never fetches a logo from an arbitrary address', async () => {
    const { service } = setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    expect(await service.logoPng('https://evil.example/logo.png')).toBeNull();
    expect(await service.logoPng('http://169.254.169.254/latest')).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('draws a stored logo, converted to PNG', async () => {
    const { service } = setup();
    // A 1×1 GIF, stored inline as practices' logos are.
    const gif = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
    const png = await service.logoPng(gif);
    expect(png?.subarray(1, 4).toString()).toBe('PNG');
  });
});

describe('a session report', () => {
  it('is only for the treating clinician (or staff who see every session)', async () => {
    const { service, audit } = setup({ treats: false });
    await expect(service.sessionReport(TENANT, setup().actor, 900n)).rejects.toBeInstanceOf(NotFoundException);
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('carries signed notes only, the reader’s own unless they see all, and is audit-logged', async () => {
    const { service, prisma, audit, actor } = setup();
    prisma.clinicalNote.findFirst.mockResolvedValue({ subjective: 'Sleeping better', objective: null, assessment: 'Easing', plan: 'Role-play next time.', updatedAt: at('2026-11-28T10:20:00Z') });
    const out = await service.sessionReport(TENANT, actor, 900n);
    expect(out.pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(out.filename).toBe('session-report-2026-11-28.pdf');
    expect(prisma.clinicalNote.findFirst.mock.calls[0][0].where).toMatchObject({ bookingId: 900n, isLocked: true, authorProfileId: 7n });
    expect(rendered.session.data).toMatchObject({ clientName: 'Adaeze Okafor', therapistName: 'Folake Adeyemi', attendance: 'Attended', format: 'Video' });
    expect(rendered.session.data.note.subjective).toBe('Sleeping better');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'document.exported', targetType: 'booking', targetId: 900n, meta: expect.objectContaining({ kind: 'session_report' }) }));
  });

  it('says so when the session has no signed note', async () => {
    const { service, actor } = setup();
    await service.sessionReport(TENANT, actor, 900n);
    expect(rendered.session.data.note).toBeNull();
  });
});

describe('a parent summary', () => {
  it('needs a valid period', async () => {
    const { service, actor } = setup();
    await expect(service.parentSummary(TENANT, actor, 50n, { from: '2026-12-01', to: '2026-09-01' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.parentSummary(TENANT, actor, 50n, { from: 'yesterday', to: '2026-09-01' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('counts attendance and never reads a clinical note', async () => {
    const { service, prisma, actor } = setup();
    prisma.consultBooking.findMany.mockResolvedValue([
      { status: 'COMPLETED', format: 'IN_PERSON', service: { title: 'Individual' }, availability: { startsAt: at('2026-11-29T10:00:00Z'), therapist: { profile: therapist } } },
      { status: 'CANCELLED', format: 'ONLINE', service: { title: 'Individual' }, availability: { startsAt: at('2026-11-15T10:00:00Z'), therapist: { profile: therapist } } },
    ]);
    await service.parentSummary(TENANT, actor, 50n, { from: '2026-09-01', to: '2026-11-30', recipient: 'Mrs. Adebayo', progress: 'Settling in.', tips: ['Calm mornings', '', 'Ask gently'] });
    expect(rendered.parent.data).toMatchObject({ clientFirstName: 'Adaeze', attended: 1, total: 2, recipient: 'Mrs. Adebayo' });
    expect(rendered.parent.data.sessions.map((s: any) => s.attended)).toEqual(['Yes', 'No, cancelled']);
    expect(prisma.clinicalNote.findFirst).not.toHaveBeenCalled();
    expect(prisma.clinicalNote.findMany).not.toHaveBeenCalled();
  });
});

describe('a client summary of care', () => {
  it('fills sessions, scores over time and each session’s focus; keeps only valid goals', async () => {
    const { service, prisma, actor } = setup();
    const b = (id: bigint, iso: string, status = 'COMPLETED', format = 'ONLINE') => ({ id, status, format, service: { title: 'Individual therapy' }, availability: { startsAt: at(iso), therapist: { profile: therapist } } });
    prisma.consultBooking.findMany.mockResolvedValue([b(3n, '2026-11-28T09:00:00Z'), b(2n, '2026-10-17T09:00:00Z', 'CANCELLED'), b(1n, '2026-09-05T09:00:00Z', 'COMPLETED', 'IN_PERSON')]);
    prisma.assessmentResponse.findMany.mockResolvedValue([
      { instrumentKey: 'GAD_7', totalScore: 15, severityLabel: 'Severe', completedAt: at('2026-09-05T09:00:00Z') },
      { instrumentKey: 'GAD_7', totalScore: 8, severityLabel: 'Mild', completedAt: at('2026-11-28T09:00:00Z') },
    ]);
    prisma.clinicalNote.findMany.mockResolvedValue([{ bookingId: 3n, plan: 'Plan a talk with the team lead. Keep the diary.', subjective: null, objective: null, assessment: null }]);
    await service.clientSummary(TENANT, actor, 50n, { reason: 'Worry about work', goals: [{ text: 'Sleep through', status: 'MET' }, { text: '  ', status: 'MET' }, { text: 'Speak up', status: 'nonsense' }], standing: 'Improving.' });
    const d = rendered.summary.data;
    expect(d).toMatchObject({ attended: 2, held: 3, careStatus: expect.stringMatching(/^Last seen/), formats: '1 video · 1 in person' });
    expect(d.scores.months).toHaveLength(2);
    expect(d.scores.rows[0]).toMatchObject({ name: 'GAD-7', values: [15, 8], trend: 'Falling', latest: 'Mild' });
    expect(d.course[0].focus).toBe('Plan a talk with the team lead.');
    expect(d.goals[2].status).toBe('IN_PROGRESS');
    expect(prisma.clinicalNote.findMany.mock.calls[0][0].where).toMatchObject({ isLocked: true, authorProfileId: 7n });
  });

  it('is refused for a client the reader does not treat', async () => {
    const { service, actor } = setup({ treats: false });
    await expect(service.clientSummary(TENANT, actor, 50n, {})).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('the shared frame', () => {
  it('breaks a long table across pages', async () => {
    const f = await openFrame({ name: 'Calm Minds', poweredBy: true }, { kind: 'TEST', meta: [], footerLabel: 'x', title: 't' });
    table(f, [{ title: 'A', width: 1 }, { title: 'B', width: 1 }], Array.from({ length: 120 }, (_, i) => [`Row ${i}`, 'x']));
    const pdf = await f.finish();
    expect((pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(2);
  });

  it('names Therapysts as the creator only when Powered by is shown', async () => {
    const make = async (poweredBy: boolean) => (await (await openFrame({ name: 'Calm Minds', poweredBy }, { kind: 'T', meta: [], footerLabel: 'x', title: 't' })).finish()).toString('latin1');
    expect(await make(true)).toContain('Therapysts Desk');
    expect(await make(false)).not.toContain('Therapysts Desk');
  });
});

describe('the hours log', () => {
  const rows = [
    { bookingId: 900n, date: at('2026-11-28T09:00:00Z'), durationMinutes: 60, category: 'DIRECT_CLIENT', source: 'BOOKING', clientName: 'Adaeze Okafor', notes: null, supervisorName: 'T. Bakare' },
    { bookingId: null, date: at('2026-11-27T09:00:00Z'), durationMinutes: 60, category: 'SUPERVISION', source: 'MANUAL', clientName: null, notes: 'Case review', supervisorName: 'T. Bakare' },
  ];
  it('renders minimal and detailed versions', async () => {
    const header = { practiceName: 'Calm Minds', practitionerName: 'Folake Adeyemi' };
    const minimal = await hoursPdf(rows, header);
    const notes = new Map([['900', { subjective: 'S', objective: 'O', assessment: 'A', plan: 'P', signedAt: at('2026-11-28T10:00:00Z') }]]);
    const detailed = await hoursPdf(rows, header, { detailed: true, notes });
    expect(minimal.subarray(0, 5).toString()).toBe('%PDF-');
    expect(detailed.length).toBeGreaterThan(minimal.length / 2);
  });
});

describe('parseDay', () => {
  it('reads YYYY-MM-DD as a Lagos day and refuses anything else', () => {
    expect(parseDay('2026-12-01')?.toISOString()).toBe('2026-11-30T23:00:00.000Z');
    expect(parseDay('2026-12-01', true)?.toISOString()).toBe('2026-12-01T22:59:59.999Z');
    expect(parseDay('1/12/2026')).toBeNull();
  });
});
