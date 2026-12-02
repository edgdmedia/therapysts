import { Body, Controller, Get, NotFoundException, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/roles.guard';
import { Permissions } from '../../common/permissions';
import { authenticatedProfileId, authenticatedTenantId } from '../../common/authenticated-tenant';
import { clinicalViewer } from '../../common/clinical-access';
import { Actor, DocumentsService } from './documents.service';

const id = (v: string) => {
  if (!/^\d+$/.test(v)) throw new NotFoundException('Not found');
  return BigInt(v);
};

export function actorOf(req: any): Actor {
  return { userId: BigInt(req.user.userId), profileId: authenticatedProfileId(req), viewer: clinicalViewer(req) };
}

export function sendPdf(res: Response, out: { pdf: Buffer; filename: string }) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${out.filename.replace(/[^a-z0-9._-]/gi, '-')}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(out.pdf);
}

/** Practice documents as PDF, under the practice's letterhead. Clinical staff only. */
@ApiTags('Documents')
@Controller('v1/documents')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Permissions('clinical.record')
  @Get('sessions/:bookingId/report.pdf')
  @ApiOperation({ summary: "A session's report: details, signed note, assessments, next session" })
  async sessionReport(@Req() req: any, @Param('bookingId') bookingId: string, @Res() res: Response) {
    sendPdf(res, await this.documents.sessionReport(authenticatedTenantId(req), actorOf(req), id(bookingId)));
  }

  @Permissions('clinical.record')
  @Post('clients/:clientId/parent-summary.pdf')
  @ApiOperation({ summary: 'Attendance and progress for a parent or guardian; no clinical notes' })
  async parentSummary(@Req() req: any, @Param('clientId') clientId: string, @Body() body: Record<string, unknown>, @Res() res: Response) {
    sendPdf(res, await this.documents.parentSummary(authenticatedTenantId(req), actorOf(req), id(clientId), body ?? {}));
  }

  @Permissions('clinical.record')
  @Post('clients/:clientId/summary.pdf')
  @ApiOperation({ summary: "A client's summary of care: sessions, scores over time, goals and where things stand" })
  async clientSummary(@Req() req: any, @Param('clientId') clientId: string, @Body() body: Record<string, unknown>, @Res() res: Response) {
    sendPdf(res, await this.documents.clientSummary(authenticatedTenantId(req), actorOf(req), id(clientId), body ?? {}));
  }
}
