import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/roles.guard';
import { Permissions } from '../../common/permissions';
import { authenticatedProfileId, authenticatedTenantId } from '../../common/authenticated-tenant';
import { clientIpOf } from '../../common/middleware/router-proxy.middleware';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { DeviceInfo } from '../auth/session.service';
import { ConsentService } from './consent.service';
import type { NoticeKey } from './consent-notices';

const id = (v: string) => {
  if (!/^\d+$/.test(v)) throw new NotFoundException('Not found');
  return BigInt(v);
};

export function deviceOf(req: any): DeviceInfo {
  return { userAgent: req.headers?.['user-agent'] ?? null, ipAddress: clientIpOf(req) ?? null };
}

@ApiTags('Consent')
@Controller('v1/consents')
export class ConsentController {
  constructor(
    private readonly consents: ConsentService,
    private readonly prisma: PrismaService,
  ) {}

  /** The notice to show before signup (staff) or booking (client, with this practice's name). Public. */
  @Get('notice/:key')
  @ApiOperation({ summary: 'A consent notice, rendered, with its version and hash' })
  async notice(@Req() req: any, @Param('key') key: string) {
    if (!['staff', 'client', 'video_public'].includes(key)) throw new NotFoundException('Not found');
    // A notice that is switched off: nothing to show or agree to.
    return (await this.consents.notice(key as NoticeKey, key === 'staff' ? null : req.tenantId ?? null)) ?? { off: true };
  }

  /** What the signed-in person still needs to consent to here (e.g. after a notice changed). */
  @Permissions('any.authenticated')
  @Get('mine')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  async mine(@Req() req: any) {
    const tenantId = authenticatedTenantId(req);
    const profileId = authenticatedProfileId(req);
    if (await this.isClient(profileId, tenantId)) {
      const missing = await this.consents.clientMissing(tenantId, profileId);
      return { missing, notice: missing.length ? await this.consents.notice('client', tenantId) : null };
    }
    const notice = await this.consents.staffPending(BigInt(req.user.userId), tenantId);
    return { missing: notice ? ['transfer_staff'] : [], notice };
  }

  @Permissions('any.authenticated')
  @Post('mine')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  async give(@Req() req: any, @Body() body: { version?: unknown; accepted?: unknown }) {
    const tenantId = authenticatedTenantId(req);
    const profileId = authenticatedProfileId(req);
    if (await this.isClient(profileId, tenantId)) {
      await this.consents.requireClient(tenantId, profileId, body, 'checkbox_intake', deviceOf(req));
      return { ok: true };
    }
    return this.consents.giveStaff(BigInt(req.user.userId), tenantId, body, deviceOf(req));
  }

  /** Settings → Privacy: staff withdraw their transfer consent. */
  @Permissions('practice.staff')
  @Post('mine/withdraw')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  withdrawMine(@Req() req: any) {
    return this.consents.withdrawStaff(BigInt(req.user.userId), authenticatedTenantId(req));
  }

  @Permissions('practice.staff')
  @Get('clients/:clientId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  clientStatus(@Req() req: any, @Param('clientId') clientId: string) {
    return this.consents.clientStatus(authenticatedTenantId(req), id(clientId));
  }

  /** Consent collected offline, e.g. a paper form signed in clinic. A note is required. */
  @Permissions('practice.staff')
  @Post('clients/:clientId/record')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  record(@Req() req: any, @Param('clientId') clientId: string, @Body() body: { types?: unknown; note?: unknown }) {
    return this.consents.recordForClient(
      authenticatedTenantId(req),
      { userId: BigInt(req.user.userId), profileId: authenticatedProfileId(req) },
      id(clientId),
      body?.types,
      body?.note,
    );
  }

  @Permissions('practice.staff')
  @Post('clients/:clientId/withdraw')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  withdraw(@Req() req: any, @Param('clientId') clientId: string, @Body() body: { type?: unknown; note?: unknown }) {
    return this.consents.withdrawForClient(authenticatedTenantId(req), { userId: BigInt(req.user.userId) }, id(clientId), body?.type, body?.note);
  }

  /** For NDPC audits. Filter by `type` and `status` (active | withdrawn). */
  @Permissions('practice.admin')
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  list(@Req() req: any, @Query() q: { type?: string; status?: string }) {
    return this.consents.listForTenant(authenticatedTenantId(req), q);
  }

  @Permissions('practice.admin')
  @Get('export.csv')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  async csv(@Req() req: any, @Query() q: { type?: string; status?: string }, @Res() res: Response) {
    const body = await this.consents.csvForTenant(authenticatedTenantId(req), q);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="consents-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(body);
  }

  @Permissions('practice.admin')
  @Get('settings/public-video')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  async getPublicVideo(@Req() req: any) {
    const t = await this.prisma.tenant.findUnique({ where: { id: authenticatedTenantId(req) }, select: { allowPublicJitsi: true } });
    return { allowPublicJitsi: t?.allowPublicJitsi ?? false };
  }

  /** Practice setting: meet.jit.si as last-resort video. Off by default. */
  @Permissions('practice.admin')
  @Patch('settings/public-video')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  async setPublicVideo(@Req() req: any, @Body() body: { enabled?: unknown; acknowledged?: unknown }) {
    if (typeof body?.enabled !== 'boolean') throw new BadRequestException('Say whether to allow meet.jit.si.');
    if (body.enabled && body.acknowledged !== true) {
      throw new BadRequestException(
        'Confirm that you will get each client\'s explicit consent first, and that no agreement with 8x8 covers meet.jit.si.',
      );
    }
    await this.prisma.tenant.update({ where: { id: authenticatedTenantId(req) }, data: { allowPublicJitsi: body.enabled } });
    return { allowPublicJitsi: body.enabled };
  }

  private async isClient(profileId: bigint, tenantId: bigint) {
    const p = await this.prisma.profile.findFirst({ where: { id: profileId, tenantId }, select: { role: true } });
    return p?.role === 'CLIENT';
  }
}
