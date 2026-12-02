import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/roles.guard';
import { Permissions } from '../../common/permissions';
import { authenticatedProfileId, authenticatedTenantId } from '../../common/authenticated-tenant';
import { hoursCsv, isoDate } from './hours-format';
import { hoursPdf } from './hours-pdf';
import { HoursEntryInput, HoursService, HoursTargetInput } from './hours.service';
import { DocumentsService, parseDay } from '../documents/documents.service';
import { actorOf } from '../documents/documents.controller';

function parseId(value: string): bigint {
  try {
    return BigInt(value);
  } catch {
    throw new BadRequestException('Unknown entry');
  }
}

/** The signed-in practitioner's own hours log. */
@ApiTags('Hours log')
@Controller('v1/hours')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
export class HoursController {
  constructor(
    private readonly hours: HoursService,
    private readonly documents: DocumentsService,
  ) {}

  @Permissions('clinical.record')
  @Get()
  @ApiOperation({ summary: 'My hours: entries, totals and target' })
  list(@Req() req: any) {
    return this.hours.list(authenticatedTenantId(req), authenticatedProfileId(req));
  }

  @Permissions('clinical.record')
  @Post()
  @ApiOperation({ summary: 'Log hours by hand' })
  create(@Req() req: any, @Body() dto: HoursEntryInput) {
    return this.hours.create(authenticatedTenantId(req), authenticatedProfileId(req), dto ?? {});
  }

  @Permissions('clinical.record')
  @Patch(':id')
  @ApiOperation({ summary: 'Change an entry' })
  update(@Req() req: any, @Param('id') id: string, @Body() dto: HoursEntryInput) {
    return this.hours.update(authenticatedTenantId(req), authenticatedProfileId(req), parseId(id), dto ?? {});
  }

  @Permissions('clinical.record')
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a manual entry' })
  remove(@Req() req: any, @Param('id') id: string) {
    return this.hours.remove(authenticatedTenantId(req), authenticatedProfileId(req), parseId(id));
  }

  @Permissions('clinical.record')
  @Put('target')
  @ApiOperation({ summary: 'Set the hours I am working towards' })
  setTarget(@Req() req: any, @Body() dto: HoursTargetInput) {
    return this.hours.setTarget(authenticatedTenantId(req), authenticatedProfileId(req), dto ?? {});
  }

  @Permissions('clinical.record')
  @Get('export.csv')
  @ApiOperation({ summary: 'Download my hours as CSV (client initials unless names=full)' })
  async csv(@Req() req: any, @Query('names') names: string, @Res() res: Response) {
    const rows = await this.hours.exportRows(authenticatedTenantId(req), authenticatedProfileId(req));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="hours-log-${isoDate(new Date())}.csv"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(hoursCsv(rows, { fullNames: names === 'full' }));
  }

  @Permissions('clinical.record')
  @Get('export.pdf')
  @ApiOperation({ summary: 'Download my hours as a signable PDF: from/to (YYYY-MM-DD), detail=minimal|detailed, names=initials|full' })
  async pdf(
    @Req() req: any,
    @Query('names') names: string,
    @Query('detail') detail: string,
    @Query('from') fromQ: string,
    @Query('to') toQ: string,
    @Res() res: Response,
  ) {
    const tenantId = authenticatedTenantId(req);
    const profileId = authenticatedProfileId(req);
    const from = fromQ ? parseDay(fromQ) : null;
    const to = toQ ? parseDay(toQ, true) : null;
    if ((fromQ && !from) || (toQ && !to)) throw new BadRequestException('Dates must be written YYYY-MM-DD.');
    if (from && to && from > to) throw new BadRequestException('The start date must be before the end date.');
    const detailed = detail === 'detailed';
    const [rows, header, letterhead] = await Promise.all([
      this.hours.exportRows(tenantId, profileId, { from, to }),
      this.hours.header(tenantId, profileId),
      this.documents.letterhead(tenantId),
    ]);
    const notes = detailed
      ? await this.hours.signedNotes(tenantId, profileId, rows.map((r) => r.bookingId).filter((b): b is bigint => b != null))
      : undefined;
    const pdf = await hoursPdf(
      rows,
      {
        practiceName: header.practiceName,
        practitionerName: header.practitionerName,
        targetLabel: header.target?.label,
        totalTargetHours: header.target?.totalTargetHours,
        supervisionTargetHours: header.target?.supervisionTargetHours,
      },
      { fullNames: names === 'full', letterhead, detailed, notes, from, to },
    );
    await this.documents.recordHoursExport(actorOf(req), tenantId, detailed ? 'detailed' : 'minimal');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="hours-log-${detailed ? 'detailed-' : ''}${isoDate(new Date())}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(pdf);
  }
}
