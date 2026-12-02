import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PractitionerProfileService } from './practitioner-profile.service';

// Clinic teams: a therapist chooses which practices show under "Where I practise".
function setup(updated = 1) {
  const prisma: any = {
    consultTherapistProfile: {
      findMany: vi.fn().mockResolvedValue([
        { profileId: 10n, showOnProfile: true, tenant: { name: 'Ada Practice' } },
        { profileId: 50n, showOnProfile: false, tenant: { name: 'Calm Clinic' } },
      ]),
      updateMany: vi.fn().mockResolvedValue({ count: updated }),
    },
  };
  return { prisma, service: new PractitionerProfileService(prisma, { enqueue: vi.fn() } as any, {} as any, {} as any) };
}

describe('Where I practise', () => {
  it('lists their practices with whether each shows', async () => {
    const { service, prisma } = setup();
    expect(await service.listPlaces(7n)).toEqual([
      { id: '10', name: 'Ada Practice', showOnProfile: true },
      { id: '50', name: 'Calm Clinic', showOnProfile: false },
    ]);
    expect(prisma.consultTherapistProfile.findMany.mock.calls[0][0].where).toEqual({ profile: { userId: 7n, status: 'active' }, tenant: { isActive: true } });
  });

  it('hides a practice, touching only their own row', async () => {
    const { service, prisma } = setup();
    expect(await service.setPlaceShown(7n, '50', false)).toEqual({ id: '50', showOnProfile: false });
    expect(prisma.consultTherapistProfile.updateMany).toHaveBeenCalledWith({ where: { profileId: 50n, profile: { userId: 7n } }, data: { showOnProfile: false } });
  });

  it('refuses someone else’s practice and bad input', async () => {
    await expect(setup(0).service.setPlaceShown(7n, '99', true)).rejects.toBeInstanceOf(NotFoundException);
    await expect(setup().service.setPlaceShown(7n, 'abc', true)).rejects.toBeInstanceOf(BadRequestException);
    await expect(setup().service.setPlaceShown(7n, '50', 'yes')).rejects.toBeInstanceOf(BadRequestException);
  });
});
