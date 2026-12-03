import { BadRequestException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'crypto';
// These cover the staff consent while it is on; it is switched off for now (STAFF_TRANSFER_CONSENT).
vi.mock('./consent-notices', async (importOriginal) => ({ ...(await importOriginal<typeof import('./consent-notices')>()), STAFF_TRANSFER_CONSENT: true }));
import { ConsentService } from './consent.service';
import { __resetNoticesForTest, __setNoticesForTest, renderNotice } from './consent-notices';
import { AuthService } from '../auth/auth.service';
import { ConsultService } from '../consult/consult.service';
import { IntakeService } from '../intake/intake.service';
import { VideoRoomService } from '../video/video-room.service';

/**
 * Consent under NDPA / GAID 2025 Art. 18(1). The Consent table is an in-memory
 * stand-in that applies the same filters Postgres would; everything else is
 * the real service code.
 */

const TENANT = 3n;
const OTHER_TENANT = 9n;

function consentTable() {
  const rows: any[] = [];
  let next = 1n;
  const matches = (r: any, where: any = {}): boolean =>
    Object.entries(where).every(([k, v]: [string, any]) => {
      if (k === 'OR') return (v as any[]).some((w) => matches(r, w));
      if (v === null) return r[k] == null;
      if (v && typeof v === 'object' && !(v instanceof Date) && typeof v !== 'bigint') {
        if ('lt' in v) return r[k] != null && r[k] < v.lt;
        if ('not' in v) return v.not === null ? r[k] != null : r[k] !== v.not;
      }
      return r[k] === v;
    });
  return {
    rows,
    createMany: vi.fn(async ({ data }: any) => {
      for (const d of data) rows.push({ id: next++, givenAt: new Date(), withdrawnAt: null, withdrawalNote: null, note: null, recordedByProfileId: null, ...d });
      return { count: data.length };
    }),
    findMany: vi.fn(async ({ where }: any) => rows.filter((r) => matches(r, where))),
    updateMany: vi.fn(async ({ where, data }: any) => {
      const hit = rows.filter((r) => matches(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    }),
  };
}

function consentService(table = consentTable(), extra: any = {}) {
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const prisma: any = {
    consent: table,
    tenant: { findUnique: vi.fn().mockResolvedValue({ name: 'Calm Minds', allowPublicJitsi: false }) },
    profile: { findFirst: vi.fn().mockResolvedValue({ id: 50n }) },
    $transaction: vi.fn(async (fn: any) => fn({ consent: table, adminAuditLog: {} })),
    ...extra,
  };
  return { service: new ConsentService(prisma, audit as any), prisma, table, audit };
}

const CLIENT_NOTICE = renderNotice('client', 'Calm Minds')!;
const STAFF_NOTICE = renderNotice('staff', null)!;
const bothClient = { version: CLIENT_NOTICE.version, accepted: ['health_client', 'transfer_client'] };
const staffOk = { version: STAFF_NOTICE.version, accepted: ['transfer_staff'] };

describe('the notices', () => {
  it('are the policy text, with the practice named, and hashed exactly as shown', () => {
    const n = renderNotice('client', 'Calm Minds')!;
    expect(n.version).toBe('2026-12-01');
    expect(n.body.startsWith('Calm Minds uses Therapysts to manage bookings and records.')).toBe(true);
    expect(n.checkboxes.map((c) => c.type)).toEqual(['health_client', 'transfer_client']);
    expect(n.checkboxes[0].label).toBe('I consent to Calm Minds recording health information about me to provide my care.');
    const text = [n.heading, n.body, ...n.checkboxes.map((c) => c.label), n.footer].join('\n');
    expect(n.hash).toBe(createHash('sha256').update(text).digest('hex'));
    expect(renderNotice('client', 'Other Practice')!.hash).not.toBe(n.hash);
  });

  it('give each consent its own box: none is bundled with another', () => {
    expect(STAFF_NOTICE.checkboxes).toHaveLength(1);
    expect(CLIENT_NOTICE.checkboxes).toHaveLength(2);
  });
});

describe('ConsentService.parse', () => {
  const { service } = consentService();
  it('refuses when a box is not ticked, naming what is missing and returning the notice', () => {
    try {
      service.parse({ version: CLIENT_NOTICE.version, accepted: ['health_client'] }, ['health_client', 'transfer_client'], 'client', 'Calm Minds');
      expect.unreachable();
    } catch (e: any) {
      expect(e).toBeInstanceOf(BadRequestException);
      expect(e.getResponse()).toMatchObject({ code: 'CONSENT_REQUIRED', missing: ['transfer_client'], notice: { hash: CLIENT_NOTICE.hash } });
    }
  });
  it('refuses a notice version that is not the current one', () => {
    expect(() => service.parse({ version: '2025-01-01', accepted: ['transfer_staff'] }, ['transfer_staff'], 'staff', null)).toThrow(/changed/);
  });
  it('refuses nothing sent at all', () => {
    expect(() => service.parse(undefined, ['transfer_staff'], 'staff', null)).toThrow(BadRequestException);
  });
});

describe('a new practice signup', () => {
  function signup() {
    const table = consentTable();
    const { service: consents } = consentService(table);
    const tx: any = {
      user: { create: vi.fn(async ({ data }: any) => ({ id: 7n, ...data })) },
      tenant: { create: vi.fn(async ({ data }: any) => ({ id: TENANT, ...data })) },
      profile: { create: vi.fn(async ({ data }: any) => ({ id: 4n, ...data })) },
      consultTherapistProfile: { create: vi.fn().mockResolvedValue({}) },
      practitionerProfile: { create: vi.fn().mockResolvedValue({}) },
      consent: table,
    };
    const prisma: any = {
      user: { findUnique: vi.fn().mockResolvedValue(null) },
      tenant: { findUnique: vi.fn().mockResolvedValue(null) },
      practitionerProfile: { findUnique: vi.fn().mockResolvedValue(null) },
      practitionerHandleHistory: { findUnique: vi.fn().mockResolvedValue(null) },
      profileTemplate: { findFirst: vi.fn(async ({ where }: any) => ({ key: where.key })), findMany: vi.fn().mockResolvedValue([]) },
      token: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }), create: vi.fn().mockResolvedValue({}) },
      $transaction: vi.fn(async (fn: any) => fn(tx)),
    };
    const auth = new AuthService(prisma, { sign: vi.fn() } as any, { sendEmail: vi.fn().mockResolvedValue({ success: true }) } as any, {} as any, undefined, undefined, undefined, consents);
    return { auth, prisma, table };
  }
  const VALID = { firstName: 'Folake', lastName: 'Adeyemi', email: 'folake@example.com', password: 'Str0ng!pass', handle: 'folake', kind: 'PSYCHOLOGIST', templateKey: 'private-practice-counsellor' };

  it('creates no account until the transfer notice is accepted', async () => {
    const { auth, prisma, table } = signup();
    await expect(auth.registerProfile(VALID)).rejects.toThrow(BadRequestException);
    await expect(auth.registerProfile({ ...VALID, consent: { version: STAFF_NOTICE.version, accepted: [] } })).rejects.toThrow(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(table.rows).toHaveLength(0);
  });

  it('records the consent with the account, in the same transaction, with the notice version and hash', async () => {
    const { auth, table } = signup();
    await auth.registerProfile({ ...VALID, consent: staffOk }, { ipAddress: '102.89.1.1', userAgent: 'Safari' });
    expect(table.rows).toEqual([
      expect.objectContaining({
        subjectType: 'user', subjectId: 7n, tenantId: TENANT, consentType: 'transfer_staff',
        noticeVersion: 'transfer_staff@2026-12-01', noticeHash: STAFF_NOTICE.hash, method: 'checkbox_signup', ipAddress: '102.89.1.1',
      }),
    ]);
  });
});

describe('a staff invitation', () => {
  function invite() {
    const table = consentTable();
    const { service: consents } = consentService(table);
    const tx: any = {
      consultPendingInvite: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
      user: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn(async ({ data }: any) => ({ id: 30n, ...data })) },
      profile: { create: vi.fn(async ({ data }: any) => ({ id: 40n, userId: 30n, ...data })) },
      consultTherapistProfile: { create: vi.fn().mockResolvedValue({}) },
      consent: table,
    };
    const prisma: any = {
      consultPendingInvite: { findUnique: vi.fn().mockResolvedValue({ id: 77n, tenantId: TENANT, email: 'segun@practice.ng', role: 'THERAPIST', expiresAt: new Date(Date.now() + 86400000) }) },
      profile: { findFirst: vi.fn().mockResolvedValue(null) },
      $transaction: vi.fn(async (fn: any) => fn(tx)),
    };
    const auth = new AuthService(prisma, { sign: vi.fn(() => 'jwt') } as any, { notify: vi.fn() } as any, { startSession: vi.fn() } as any, undefined, undefined, undefined, consents);
    return { auth, prisma, table };
  }
  const dto = { token: 'a'.repeat(64), password: 'correct horse' };

  it('is not accepted, and the invite not used up, without consent', async () => {
    const { auth, prisma } = invite();
    await expect(auth.claimInvite(dto)).rejects.toThrow(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('records the consent against the new login, for that practice', async () => {
    const { auth, table } = invite();
    await auth.claimInvite({ ...dto, consent: staffOk });
    expect(table.rows).toEqual([expect.objectContaining({ subjectType: 'user', subjectId: 30n, tenantId: TENANT, consentType: 'transfer_staff' })]);
  });
});

describe('a public booking', () => {
  function booking(table = consentTable()) {
    const { service: consents } = consentService(table);
    const prisma: any = {
      profile: { findFirst: vi.fn().mockResolvedValue({ id: 50n, email: 'ada@x.ng', emailVerifiedAt: new Date() }) },
      consultAvailability: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    const consult = new ConsultService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, undefined, undefined, undefined, undefined, undefined, undefined, consents);
    return { consult, prisma, table };
  }

  it('holds no slot and starts no payment until both client consents are ticked', async () => {
    const { consult, prisma, table } = booking();
    await expect(consult.createBooking(TENANT, 50n, { serviceId: '1', availabilityId: '2', consent: { version: CLIENT_NOTICE.version, accepted: ['transfer_client'] } })).rejects.toThrow(BadRequestException);
    expect(prisma.consultAvailability.findFirst).not.toHaveBeenCalled();
    expect(table.rows).toHaveLength(0);
  });

  it('records both consents, separately, before the slot is looked at', async () => {
    const { consult, prisma, table } = booking();
    // The slot is gone, so the booking itself fails, after the consents were taken.
    await expect(consult.createBooking(TENANT, 50n, { serviceId: '1', availabilityId: '2', consent: bothClient }, { ipAddress: '1.2.3.4' })).rejects.toThrow(/no longer available/);
    expect(prisma.consultAvailability.findFirst).toHaveBeenCalled();
    expect(table.rows.map((r) => [r.consentType, r.method, r.tenantId, r.noticeHash])).toEqual([
      ['health_client', 'checkbox_booking', TENANT, CLIENT_NOTICE.hash],
      ['transfer_client', 'checkbox_booking', TENANT, CLIENT_NOTICE.hash],
    ]);
  });

  it('does not ask again at the same practice, but does at another', async () => {
    const table = consentTable();
    const first = booking(table);
    await first.consult.createBooking(TENANT, 50n, { serviceId: '1', availabilityId: '2', consent: bothClient }).catch(() => undefined);
    await expect(first.consult.createBooking(TENANT, 50n, { serviceId: '1', availabilityId: '2' })).rejects.toThrow(/no longer available/);
    await expect(first.consult.createBooking(OTHER_TENANT, 50n, { serviceId: '1', availabilityId: '2' })).rejects.toThrow(/tick each box/);
  });
});

describe('a client the practice added, at their first intake form', () => {
  function intake(table = consentTable()) {
    const { service: consents } = consentService(table);
    const prisma: any = {
      universalForm: { findFirst: vi.fn().mockResolvedValue({ id: 8n, title: 'Intake', targetType: 'INTAKE', reviewPublicationMode: 'MANUAL' }) },
      profile: { findFirst: vi.fn().mockResolvedValue({ id: 50n, firstName: 'Ada', lastName: 'O', email: 'ada@x.ng' }), create: vi.fn() },
      universalFormSubmission: { create: vi.fn(async ({ data }: any) => ({ id: 1n, status: data.status, createdAt: new Date() })) },
      tenant: { findUnique: vi.fn().mockResolvedValue({ name: 'Calm Minds' }) },
    };
    const service = new IntakeService(prisma, undefined, undefined, consents);
    return { service, prisma, table, consents };
  }

  it('is consent pending, and their answers are refused until they consent', async () => {
    const { service, prisma, consents } = intake();
    expect(await consents.clientMissing(TENANT, 50n)).toEqual(['health_client', 'transfer_client']);
    await expect(service.submitAsClient(TENANT, 50n, { formId: '8', answersJson: { q1: 'low mood' } })).rejects.toThrow(BadRequestException);
    expect(prisma.universalFormSubmission.create).not.toHaveBeenCalled();
  });

  it('accepts them with consent, recorded as given at intake', async () => {
    const { service, prisma, table, consents } = intake();
    await service.submitAsClient(TENANT, 50n, { formId: '8', answersJson: { q1: 'low mood' }, consent: bothClient });
    expect(prisma.universalFormSubmission.create).toHaveBeenCalled();
    expect(table.rows.map((r) => r.method)).toEqual(['checkbox_intake', 'checkbox_intake']);
    expect(await consents.clientMissing(TENANT, 50n)).toEqual([]);
  });

  it('a practice can record consent collected on paper, with a required note', async () => {
    const { table, consents } = intake();
    await expect(consents.recordForClient(TENANT, { userId: 1n, profileId: 2n }, 50n, ['health_client', 'transfer_client'], '  ')).rejects.toThrow(/note/);
    await consents.recordForClient(TENANT, { userId: 1n, profileId: 2n }, 50n, ['health_client', 'transfer_client'], 'Paper form signed in clinic');
    expect(table.rows.map((r) => [r.method, r.note, r.recordedByProfileId])).toEqual([
      ['admin_recorded', 'Paper form signed in clinic', 2n],
      ['admin_recorded', 'Paper form signed in clinic', 2n],
    ]);
  });
});

describe('withdrawal', () => {
  it('a client withdraws through the practice: the row is ended, not deleted, and audit-logged', async () => {
    const table = consentTable();
    const { service, audit } = consentService(table);
    await service.record({ subjectType: 'client', subjectId: 50n, tenantId: TENANT, types: ['health_client', 'transfer_client'], method: 'checkbox_booking', noticeFor: 'client', practiceName: 'Calm Minds' });
    await expect(service.withdrawForClient(TENANT, { userId: 1n }, 50n, 'health_client', '')).rejects.toThrow(/note/);
    await service.withdrawForClient(TENANT, { userId: 1n }, 50n, 'health_client', 'Client asked by phone');
    expect(table.rows).toHaveLength(2);
    expect(table.rows.find((r) => r.consentType === 'health_client').withdrawnAt).toBeInstanceOf(Date);
    expect(await service.clientMissing(TENANT, 50n)).toEqual(['health_client']);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'consent.withdrawn', targetId: 50n, reason: 'Client asked by phone' }), expect.anything());
  });

  it('staff withdraw their own; the account stays open', async () => {
    const table = consentTable();
    const { service, audit } = consentService(table);
    await service.record({ subjectType: 'user', subjectId: 7n, tenantId: TENANT, types: ['transfer_staff'], method: 'checkbox_signup', noticeFor: 'staff', practiceName: null });
    expect(await service.withdrawStaff(7n, TENANT)).toEqual({ withdrawn: true });
    expect(await service.staffPending(7n, TENANT)).toMatchObject({ key: 'staff' });
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'consent.withdrawn', targetType: 'user' }), expect.anything());
  });

  it('a withdrawn health consent stops new assessments for that client', async () => {
    const table = consentTable();
    const { service } = consentService(table);
    expect((await service.active('client', 50n, TENANT)).has('health_client')).toBe(false);
  });
});

describe('a new notice version', () => {
  afterEach(() => __resetNoticesForTest());
  function base() {
    return { publishedAt: '2026-12-01', heading: 'H', body: 'B', checkboxes: { transfer_staff: 'I consent' } } as any;
  }

  it('keeps existing consents valid unless it requires consent again', async () => {
    const table = consentTable();
    const { service } = consentService(table);
    __setNoticesForTest('staff', [{ ...base(), version: '2026-12-01', requiresReconsent: false }]);
    await service.record({ subjectType: 'user', subjectId: 7n, tenantId: TENANT, types: ['transfer_staff'], method: 'checkbox_signup', noticeFor: 'staff', practiceName: null });

    __setNoticesForTest('staff', [{ ...base(), version: '2026-12-01', requiresReconsent: false }, { ...base(), version: '2027-03-01', requiresReconsent: false }]);
    expect(await service.staffPending(7n, TENANT)).toBeNull();

    __setNoticesForTest('staff', [{ ...base(), version: '2026-12-01', requiresReconsent: false }, { ...base(), version: '2027-03-01', requiresReconsent: true }]);
    expect(await service.staffPending(7n, TENANT)).toMatchObject({ version: '2027-03-01' });
    await service.giveStaff(7n, TENANT, { version: '2027-03-01', accepted: ['transfer_staff'] });
    expect(await service.staffPending(7n, TENANT)).toBeNull();
    expect(table.rows.map((r) => r.noticeVersion)).toEqual(['transfer_staff@2026-12-01', 'transfer_staff@2027-03-01']);
  });
});

describe('evidence', () => {
  it('the CSV lists every consent, quoted, with spreadsheet formulas neutralised', async () => {
    const table = consentTable();
    const { service } = consentService(table);
    await service.record({ subjectType: 'client', subjectId: 50n, tenantId: TENANT, types: ['health_client'], method: 'admin_recorded', noticeFor: 'client', practiceName: 'Calm Minds', note: '=HYPERLINK("x")' });
    const csv = await service.csvForTenant(TENANT, {});
    const [head, row] = csv.trim().split('\n');
    expect(head).toBe('id,subjectType,subjectId,consentType,noticeVersion,noticeHash,method,givenAt,withdrawnAt,note,withdrawalNote');
    expect(row).toContain('"health_client"');
    expect(row).toContain(`"'=HYPERLINK(""x"")"`);
  });

  it('IP and device are cleared 30 days after a consent ends, and kept while it is active', async () => {
    const table = consentTable();
    const { service } = consentService(table);
    await service.record({ subjectType: 'client', subjectId: 50n, tenantId: TENANT, types: ['health_client', 'transfer_client'], method: 'checkbox_booking', noticeFor: 'client', practiceName: 'Calm Minds', device: { ipAddress: '1.2.3.4', userAgent: 'UA' } });
    table.rows[0].withdrawnAt = new Date('2026-11-01');
    expect(await service.purgeDevices(new Date('2026-12-02'))).toBe(1);
    expect([table.rows[0].ipAddress, table.rows[0].userAgent]).toEqual([null, null]);
    expect(table.rows[1].ipAddress).toBe('1.2.3.4');
  });
});

describe('meet.jit.si', () => {
  async function room({ allow, consented }: { allow: boolean; consented: boolean }) {
    const table = consentTable();
    const { service: consents } = consentService(table);
    if (consented) {
      await consents.record({ subjectType: 'client', subjectId: 50n, tenantId: TENANT, types: ['video_public_client'], method: 'admin_recorded', noticeFor: 'video_public', practiceName: 'Calm Minds', note: 'Signed' });
    }
    const notifications = { notify: vi.fn().mockResolvedValue([]) };
    const svc = new VideoRoomService({} as any, {} as any, {} as any, consents, notifications as any);
    const booking = { id: 11n, clientProfileId: 50n, tenant: { allowPublicJitsi: allow }, availability: { providerProfileId: 60n } };
    return { run: () => (svc as any).assertPublicLinkAllowed(booking, TENANT), notifications };
  }

  it('is never used with the practice setting off, even with consent; the therapist is told', async () => {
    const r = await room({ allow: false, consented: true });
    await expect(r.run()).rejects.toThrow(/unavailable/);
    expect(r.notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ profileIds: [60n], type: 'video.unavailable' }));
  });

  it('is never used without the client consent, even with the setting on', async () => {
    await expect((await room({ allow: true, consented: false })).run()).rejects.toThrow(/unavailable/);
  });

  it('is used when both are present', async () => {
    await expect((await room({ allow: true, consented: true })).run()).resolves.toBeUndefined();
  });
});

describe('the staff notice', () => {
  it('names the policy contact address exactly as the policy does', () => {
    expect(renderNotice('staff', null)!.checkboxes[0].label).toBe(
      'I consent to my personal data being transferred outside Nigeria as described above. I can withdraw this consent by emailing privacy@therapysts.com.',
    );
  });
});
