import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

/** The free resources on the public site, by page path. */
export const RESOURCE_SOURCES: readonly string[] = ['close-your-year-well'];
export const NAME_MAX = 120;
export const EMAIL_MAX = 254;

export interface ResourceDownloadInput {
  name?: unknown;
  email?: unknown;
  marketingConsent?: unknown;
  source?: unknown;
  /** Honeypot: hidden from people, filled in by bots. */
  website?: unknown;
}

@Injectable()
export class ResourceDownloadsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Records one request for a free resource. Sends nothing. A filled honeypot gets the same answer and nothing is stored. */
  async submit(input: ResourceDownloadInput): Promise<{ received: true }> {
    const name = typeof input.name === 'string' ? input.name.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim() : '';
    if (!name || name.length > NAME_MAX) throw new BadRequestException(`Enter a name of ${NAME_MAX} characters or fewer`);
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    if (email.length > EMAIL_MAX || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('Enter a valid email address');
    if (typeof input.source !== 'string' || !RESOURCE_SOURCES.includes(input.source)) throw new BadRequestException('Unknown source');

    if (typeof input.website === 'string' && input.website.trim() !== '') return { received: true };

    // Only an explicit true is consent.
    await this.prisma.resourceDownload.create({ data: { name, email, marketingConsent: input.marketingConsent === true, source: input.source } });
    return { received: true };
  }
}
