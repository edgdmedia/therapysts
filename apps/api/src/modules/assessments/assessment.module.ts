import { ConsentModule } from '../consent/consent.module';
import { Module } from '@nestjs/common';
import { AssessmentController } from './assessment.controller';
import { AssessmentService } from './assessment.service';
import { InstrumentService } from './instrument.service';
import { PrismaService } from '../../common/prisma/prisma.service';

@Module({
  imports: [ConsentModule],
  controllers: [AssessmentController],
  providers: [AssessmentService, InstrumentService, PrismaService],
  exports: [AssessmentService, InstrumentService],
})
export class AssessmentModule {}
