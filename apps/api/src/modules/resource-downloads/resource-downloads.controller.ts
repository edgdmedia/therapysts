import { Body, Controller, Header, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResourceDownloadsService } from './resource-downloads.service';

/**
 * Free resource forms on the public site. No session: the profiles Worker posts
 * here server to server and limits each visitor itself. The route keeps the
 * default rate limit, because visitors' requests can share the Worker's IP.
 */
@ApiTags('Resource downloads')
@Controller('v1/resource-downloads')
export class ResourceDownloadsController {
  constructor(private readonly downloads: ResourceDownloadsService) {}

  @Post()
  @HttpCode(202)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Record a request for a free resource' })
  submit(@Body() dto: { name?: unknown; email?: unknown; marketingConsent?: unknown; source?: unknown; website?: unknown }) {
    return this.downloads.submit(dto ?? {});
  }
}
