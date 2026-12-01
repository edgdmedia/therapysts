import { Module } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditModule } from '../audit/audit.module';
import { ConsentController } from './consent.controller';
import { ConsentService } from './consent.service';

@Module({
  imports: [AuditModule],
  controllers: [ConsentController],
  providers: [ConsentService, PrismaService],
  exports: [ConsentService],
})
export class ConsentModule {}
