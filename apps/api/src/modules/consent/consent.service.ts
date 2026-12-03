import { BadRequestException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { DeviceInfo } from '../auth/session.service';
import { STAFF_TRANSFER_CONSENT,
  CONSENT_TYPES,
  NOTICE_FOR,

  oldestValidVersion,
  renderNotice,
  versionLabel,
  type ConsentType,
  type NoticeKey,
} from './consent-notices';

export type SubjectType = 'user' | 'client';
export type ConsentMethod = 'checkbox_signup' | 'checkbox_booking' | 'checkbox_intake' | 'admin_recorded';

/** What a page sends back: the notice version it showed, and the boxes ticked. */
export interface GivenConsent {
  version?: unknown;
  accepted?: unknown;
}

type Db = Pick<Prisma.TransactionClient, 'consent'>;

/** The two consents a client gives a practice before any health data is recorded. */
export const CLIENT_CONSENTS: ConsentType[] = ['health_client', 'transfer_client'];

const RETAIN_DEVICE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Consent under NDPA / GAID 2025 Art. 18(1): to transfers out of Nigeria (no
 * country has an NDPC adequacy decision yet) and, for clients, to health data
 * being recorded. Rows are append-only; see the Consent model.
 */
@Injectable()
export class ConsentService {
  private readonly logger = new Logger(ConsentService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly audit?: AuditService,
  ) {}

  async practiceName(tenantId: bigint | null | undefined): Promise<string | null> {
    if (!tenantId) return null;
    const t = await this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true } });
    return t?.name ?? null;
  }

  async notice(key: NoticeKey, tenantId?: bigint | null) {
    if (key === 'staff' && !STAFF_TRANSFER_CONSENT) return null;
    return renderNotice(key, await this.practiceName(tenantId))!;
  }

  /**
   * Checks the page showed the current notice and every required box was
   * ticked. Throws CONSENT_REQUIRED (with the notice to show) otherwise.
   */
  parse(given: GivenConsent | undefined, required: ConsentType[], noticeFor: NoticeKey, practiceName: string | null) {
    if (noticeFor === 'staff' && !STAFF_TRANSFER_CONSENT) return;
    const notice = renderNotice(noticeFor, practiceName)!;
    const accepted = Array.isArray(given?.accepted) ? (given!.accepted as unknown[]).filter((t): t is string => typeof t === 'string') : [];
    const missing = required.filter((t) => !accepted.includes(t));
    if (missing.length || given?.version !== notice.version) {
      throw new BadRequestException({
        code: 'CONSENT_REQUIRED',
        message:
          given?.version && given.version !== notice.version
            ? 'The consent notice has changed. Please read it again and confirm.'
            : 'Please read the notice and tick each box to continue.',
        missing,
        notice,
      });
    }
    return notice;
  }

  /** Writes one row per consent type. Pass `db` to write inside the caller's transaction. */
  async record(
    input: {
      subjectType: SubjectType;
      subjectId: bigint;
      tenantId: bigint | null;
      types: ConsentType[];
      method: ConsentMethod;
      noticeFor: NoticeKey;
      practiceName: string | null;
      device?: DeviceInfo;
      note?: string | null;
      recordedByProfileId?: bigint | null;
    },
    db: Db = this.prisma,
  ) {
    if (input.noticeFor === 'staff' && !STAFF_TRANSFER_CONSENT) return;
    const notice = renderNotice(input.noticeFor, input.practiceName)!;
    await db.consent.createMany({
      data: input.types.map((type) => ({
        subjectType: input.subjectType,
        subjectId: input.subjectId,
        tenantId: input.tenantId,
        consentType: type,
        noticeVersion: versionLabel(type, notice.version),
        noticeHash: notice.hash,
        method: input.method,
        note: input.note?.trim() || null,
        recordedByProfileId: input.recordedByProfileId ?? null,
        ipAddress: input.device?.ipAddress?.slice(0, 64) || null,
        userAgent: input.device?.userAgent?.slice(0, 400) || null,
      })),
    });
  }

  /** The consent types this subject holds now: not withdrawn, and given under a notice still valid. */
  async active(subjectType: SubjectType, subjectId: bigint, tenantId?: bigint | null, db: Db = this.prisma): Promise<Set<ConsentType>> {
    const rows = await db.consent.findMany({
      where: { subjectType, subjectId, withdrawnAt: null, ...(tenantId !== undefined ? { tenantId } : {}) },
      select: { consentType: true, noticeVersion: true },
    });
    const out = new Set<ConsentType>();
    for (const r of rows) {
      const type = r.consentType as ConsentType;
      if (!CONSENT_TYPES.includes(type)) continue;
      const version = r.noticeVersion.split('@')[1] ?? '';
      if (version >= oldestValidVersion(type)) out.add(type);
    }
    return out;
  }

  /** The client consents still missing for this practice (empty when all are held). */
  async clientMissing(tenantId: bigint, clientProfileId: bigint): Promise<ConsentType[]> {
    const held = await this.active('client', clientProfileId, tenantId);
    return CLIENT_CONSENTS.filter((t) => !held.has(t));
  }

  /**
   * Before a booking or an intake form: passes when the client already holds
   * both consents for this practice, else requires them now and records them.
   */
  async requireClient(tenantId: bigint, clientProfileId: bigint, given: GivenConsent | undefined, method: ConsentMethod, device?: DeviceInfo) {
    const missing = await this.clientMissing(tenantId, clientProfileId);
    if (!missing.length) return;
    const practiceName = await this.practiceName(tenantId);
    this.parse(given, missing, 'client', practiceName);
    await this.record({ subjectType: 'client', subjectId: clientProfileId, tenantId, types: missing, method, noticeFor: 'client', practiceName, device });
  }

  /** Staff: what to ask on next sign-in, if a notice changed and needs consent again. */
  async staffPending(userId: bigint, tenantId: bigint) {
    if (!STAFF_TRANSFER_CONSENT) return null;
    const held = await this.active('user', userId);
    if (held.has('transfer_staff')) return null;
    return this.notice('staff', tenantId);
  }

  async giveStaff(userId: bigint, tenantId: bigint, given: GivenConsent, device?: DeviceInfo) {
    this.parse(given, ['transfer_staff'], 'staff', null);
    await this.record({ subjectType: 'user', subjectId: userId, tenantId, types: ['transfer_staff'], method: 'checkbox_signup', noticeFor: 'staff', practiceName: null, device });
    return { ok: true };
  }

  /** A practice records a consent it collected offline (e.g. a signed paper form). */
  async recordForClient(tenantId: bigint, actor: { userId: bigint; profileId: bigint }, clientProfileId: bigint, types: unknown, note: unknown) {
    const list = (Array.isArray(types) ? types : []).filter((t): t is ConsentType => CONSENT_TYPES.includes(t) && t !== 'transfer_staff');
    const text = typeof note === 'string' ? note.trim().slice(0, 1000) : '';
    if (!list.length) throw new BadRequestException('Choose which consent the client gave.');
    if (!text) throw new BadRequestException('Add a note saying how the consent was collected, e.g. "paper form signed in clinic".');
    await this.assertClient(tenantId, clientProfileId);
    const practiceName = await this.practiceName(tenantId);
    await this.prisma.$transaction(async (tx) => {
      for (const key of new Set(list.map((t) => NOTICE_FOR[t]))) {
        await this.record(
          { subjectType: 'client', subjectId: clientProfileId, tenantId, types: list.filter((t) => NOTICE_FOR[t] === key), method: 'admin_recorded', noticeFor: key, practiceName, note: text, recordedByProfileId: actor.profileId },
          tx,
        );
      }
      await this.audit?.record({ actorUserId: actor.userId, action: 'consent.recorded', targetType: 'client', targetId: clientProfileId, reason: text, meta: { tenantId: String(tenantId), types: list } }, tx);
    });
    return { ok: true };
  }

  /** Withdrawal of a client's consent, recorded by the practice. Clinical records are kept. */
  async withdrawForClient(tenantId: bigint, actor: { userId: bigint }, clientProfileId: bigint, type: unknown, note: unknown) {
    if (!CONSENT_TYPES.includes(type as ConsentType) || type === 'transfer_staff') throw new BadRequestException('Choose which consent to withdraw.');
    const text = typeof note === 'string' ? note.trim().slice(0, 1000) : '';
    if (!text) throw new BadRequestException('Add a note saying how the client withdrew consent.');
    await this.assertClient(tenantId, clientProfileId);
    const count = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.consent.updateMany({
        where: { subjectType: 'client', subjectId: clientProfileId, tenantId, consentType: type as string, withdrawnAt: null },
        data: { withdrawnAt: new Date(), withdrawalNote: text },
      });
      await this.audit?.record({ actorUserId: actor.userId, action: 'consent.withdrawn', targetType: 'client', targetId: clientProfileId, reason: text, meta: { tenantId: String(tenantId), type: type as string } }, tx);
      return count;
    });
    if (!count) throw new BadRequestException('The client has no active consent of that kind.');
    return { ok: true };
  }

  /** Staff withdraw their own transfer consent. The account stays open: closing it is their choice. */
  async withdrawStaff(userId: bigint, tenantId: bigint) {
    const count = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.consent.updateMany({
        where: { subjectType: 'user', subjectId: userId, consentType: 'transfer_staff', withdrawnAt: null },
        data: { withdrawnAt: new Date(), withdrawalNote: 'Withdrawn by the user in Settings' },
      });
      await this.audit?.record({ actorUserId: userId, action: 'consent.withdrawn', targetType: 'user', targetId: userId, meta: { tenantId: String(tenantId), type: 'transfer_staff' } }, tx);
      return count;
    });
    return { withdrawn: count > 0 };
  }

  /** Ends a subject's consents when their account is erased; the rows stay as evidence. */
  async endForErasure(subjectType: SubjectType, subjectId: bigint, db: Db = this.prisma) {
    await db.consent.updateMany({ where: { subjectType, subjectId, withdrawnAt: null }, data: { withdrawnAt: new Date(), withdrawalNote: 'Account erased' } });
  }

  /** A subject's full consent history, oldest first, for data exports. */
  async history(subjectType: SubjectType, subjectId: bigint, tenantId?: bigint) {
    const rows = await this.prisma.consent.findMany({
      where: { subjectType, subjectId, ...(tenantId ? { tenantId } : {}) },
      orderBy: { givenAt: 'asc' },
    });
    return rows.map(publicRow);
  }

  /** The client's status as the practice sees it. */
  async clientStatus(tenantId: bigint, clientProfileId: bigint) {
    await this.assertClient(tenantId, clientProfileId);
    const held = await this.active('client', clientProfileId, tenantId);
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { allowPublicJitsi: true } });
    return {
      consentPending: CLIENT_CONSENTS.some((t) => !held.has(t)),
      held: [...held],
      allowPublicJitsi: tenant?.allowPublicJitsi ?? false,
      history: await this.history('client', clientProfileId, tenantId),
    };
  }

  /** For NDPC audits: every consent in a practice, newest first. */
  async listForTenant(tenantId: bigint, filter: { type?: unknown; status?: unknown }) {
    const type = CONSENT_TYPES.includes(filter.type as ConsentType) ? (filter.type as string) : undefined;
    const status = filter.status === 'active' || filter.status === 'withdrawn' ? filter.status : undefined;
    const rows = await this.prisma.consent.findMany({
      where: {
        tenantId,
        ...(type ? { consentType: type } : {}),
        ...(status === 'active' ? { withdrawnAt: null } : status === 'withdrawn' ? { withdrawnAt: { not: null } } : {}),
      },
      orderBy: { givenAt: 'desc' },
      take: 10_000,
    });
    return rows.map(publicRow);
  }

  async csvForTenant(tenantId: bigint, filter: { type?: unknown; status?: unknown }) {
    const rows = await this.listForTenant(tenantId, filter);
    const cols = ['id', 'subjectType', 'subjectId', 'consentType', 'noticeVersion', 'noticeHash', 'method', 'givenAt', 'withdrawnAt', 'note', 'withdrawalNote'] as const;
    const cell = (v: unknown) => {
      const s = v == null ? '' : String(v);
      // Quote everything; neutralise spreadsheet formulas.
      return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
    };
    return [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n';
  }

  /** Daily: clears the IP and device of consents withdrawn (or ended by erasure) more than 30 days ago. */
  async purgeDevices(now = new Date()) {
    const { count } = await this.prisma.consent.updateMany({
      where: { withdrawnAt: { lt: new Date(now.getTime() - RETAIN_DEVICE_MS) }, OR: [{ ipAddress: { not: null } }, { userAgent: { not: null } }] },
      data: { ipAddress: null, userAgent: null },
    });
    if (count) this.logger.log(`Cleared IP and device on ${count} ended consent(s)`);
    return count;
  }

  private async assertClient(tenantId: bigint, clientProfileId: bigint) {
    const client = await this.prisma.profile.findFirst({ where: { id: clientProfileId, tenantId, role: 'CLIENT' }, select: { id: true } });
    if (!client) throw new NotFoundException('Client not found');
  }
}

function publicRow(r: {
  id: bigint; subjectType: string; subjectId: bigint; consentType: string; noticeVersion: string; noticeHash: string;
  method: string; note: string | null; givenAt: Date; withdrawnAt: Date | null; withdrawalNote: string | null;
}) {
  return {
    id: String(r.id),
    subjectType: r.subjectType,
    subjectId: String(r.subjectId),
    consentType: r.consentType,
    noticeVersion: r.noticeVersion,
    noticeHash: r.noticeHash,
    method: r.method,
    note: r.note,
    givenAt: r.givenAt.toISOString(),
    withdrawnAt: r.withdrawnAt?.toISOString() ?? null,
    withdrawalNote: r.withdrawalNote,
  };
}

