import { Module } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ResourceDownloadsController } from './resource-downloads.controller';
import { ResourceDownloadsService } from './resource-downloads.service';

@Module({
  controllers: [ResourceDownloadsController],
  providers: [ResourceDownloadsService, PrismaService],
})
export class ResourceDownloadsModule {}
