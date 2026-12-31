import React, { useCallback, useEffect, useState } from 'react';
import { BookingLinkField, Card, Eyebrow, Page, PageHeader } from '@therapysts/ui';
import { api } from '../../../utils/apiClient';
import { shareLink, type ShareableBrand } from '../../../utils/shareLink';
import { usePracticeBrand } from '../../../context/PracticeBrandContext';
import { BookingLinkCard } from '../../../components/settings/BookingLinkCard';
import { CustomDomainPanel } from './CustomDomainPanel';

/**
 * GEN-04: the practice's addresses in one place — the one link to share, the
 * platform subdomain, and the practice's own domain on top of it.
 */
export function SettingsDomainPage() {
  const { refresh } = usePracticeBrand();
  const [brand, setBrand] = useState<ShareableBrand>({});

  const load = useCallback(() => {
    api.get<ShareableBrand>('/v1/tenant/brand')
      .then(setBrand)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Page header={<PageHeader eyebrow="Domain & email" title="Booking address" />}>
      {brand.slug ? (
        <>
          <Card padding="p-[22px]" className="space-y-3">
            <div>
              <Eyebrow>YOUR LINK</Eyebrow>
              <p className="mt-1 text-xs text-[var(--desk-text-muted)]">The one to give clients: on WhatsApp, Instagram, cards and flyers.</p>
            </div>
            <BookingLinkField label="Your link" url={shareLink(brand)} width="flex-1 min-w-0" />
          </Card>
          <BookingLinkCard slug={brand.slug} onSaved={(slug) => { setBrand((b) => ({ ...b, slug })); void refresh(); }} />
        </>
      ) : null}
      <CustomDomainPanel />
    </Page>
  );
}
