import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../../test/renderWithApp';

const get = vi.fn();
const apiDownload = vi.fn();
vi.mock('../../../../utils/apiClient', () => ({
  getSubdomainTenantSlug: () => null,
  api: { get: (...a: unknown[]) => get(...a) },
  apiDownload: (...a: unknown[]) => apiDownload(...a),
  ENTITLEMENT_REQUIRED_EVENT: 'unclutter:entitlement-required',
}));
vi.mock('../../../../config/domains', () => ({
  profilePath: (handle: string) => `https://profiles.test/${handle}`,
}));

const { ShareKit } = await import('../ShareKit');
const { UpgradePrompt } = await import('../../../../components/billing/UpgradePrompt');

const PROFILE = {
  id: '1',
  handle: 'ada-obi',
  status: 'PUBLISHED',
  displayName: 'Ada Obi',
  kind: 'COUNSELLOR',
  themeKey: 'calm',
};

function network({ status = 'PUBLISHED', pdf = false }: { status?: string; pdf?: boolean } = {}) {
  get.mockImplementation(async (path: string) => {
    if (path === '/v1/practitioner-profile/me') return { ...PROFILE, status };
    if (path === '/v1/me/profile-entitlements') return { downloadablePdf: pdf, introVideo: pdf };
    return {};
  });
}

beforeEach(() => {
  get.mockReset();
  apiDownload.mockReset();
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
});
afterEach(cleanup);

describe('ShareKit', () => {
  it('shows the profile link, a copy button, WhatsApp share and the Instagram tip', async () => {
    network();
    renderWithApp(<ShareKit />);

    const link = (await screen.findByLabelText('Your profile link')) as HTMLInputElement;
    expect(link.value).toBe('https://profiles.test/ada-obi');

    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('https://profiles.test/ada-obi'));
    expect(await screen.findByText('Link copied')).toBeTruthy();

    const whatsapp = screen.getByRole('link', { name: /WhatsApp/i });
    expect(whatsapp.getAttribute('href')).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(whatsapp.getAttribute('href')!)).toContain('https://profiles.test/ada-obi');

    expect(screen.getByText('Instagram bio tip:', { selector: 'span' })).toBeTruthy();
  });

  it("puts the profile photo's public address in the signature", async () => {
    get.mockImplementation(async (path: string) =>
      path === '/v1/practitioner-profile/me' ? { ...PROFILE, photoKey: 'p/1.jpg', photoUrl: 'https://media.test/p/1.jpg' } : {},
    );
    renderWithApp(<ShareKit />);
    await waitFor(() => expect(document.querySelector('img[src="https://media.test/p/1.jpg"]')).toBeTruthy());
  });

  it('explains that the QR is generated at download from the current link', async () => {
    network({ status: 'DRAFT' });
    renderWithApp(<ShareKit />);
    expect(await screen.findByText(/QR is generated when you download it, from your current profile link/i)).toBeTruthy();
    expect(screen.getByText(/printed copies point to a live page/i)).toBeTruthy();
  });

  it('puts credentials, specialties and public email into the signature preview', async () => {
    get.mockImplementation(async (path: string) =>
      path === '/v1/practitioner-profile/me'
        ? {
            ...PROFILE,
            credentialsText: 'MSc Psychology',
            taxonomy: [{ termId: '1', isPrimary: true, term: { id: '1', kind: 'SPECIALTY', key: 'anxiety', label: 'Anxiety' } }],
            otherSpecialties: 'Fertility stress',
            contactEmailPublic: 'ada@example.com',
          }
        : {},
    );
    renderWithApp(<ShareKit />);
    await waitFor(() => expect(screen.getByText(/MSc Psychology/)).toBeTruthy());
    expect(screen.getByText(/Specialties: Anxiety, Fertility stress/)).toBeTruthy();
    expect(screen.getByText(/Email: ada@example.com/)).toBeTruthy();
  });

  it('downloads the QR through the API', async () => {
    network();
    renderWithApp(<ShareKit />);
    fireEvent.click(await screen.findByRole('button', { name: 'Download QR (PNG)' }));
    await waitFor(() =>
      expect(apiDownload).toHaveBeenCalledWith('/v1/practitioner-profile/me/share/qr?format=png', 'ada-obi-qr.png'),
    );
  });

  it('locks the PDF for a Free plan and offers the upgrade prompt', async () => {
    network({ pdf: false });
    renderWithApp(
      <>
        <ShareKit />
        <UpgradePrompt />
      </>,
    );

    expect(await screen.findByText('Part of the Starter plan')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Download profile PDF' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /See the Starter plan/i }));
    // The shared upgrade prompt is what the app mounts globally.
    expect(await screen.findByText('This is part of the Starter plan')).toBeTruthy();
  });

  it('downloads the PDF for a paid plan', async () => {
    network({ pdf: true });
    renderWithApp(<ShareKit />);
    fireEvent.click(await screen.findByRole('button', { name: 'Download profile PDF' }));
    await waitFor(() =>
      expect(apiDownload).toHaveBeenCalledWith('/v1/practitioner-profile/me/share/pdf', 'ada-obi-profile.pdf'),
    );
  });

  it('says the link works once the profile is published', async () => {
    network({ status: 'DRAFT' });
    renderWithApp(<ShareKit />);
    expect(await screen.findByText(/works once (your profile is|it is) published/i)).toBeTruthy();
  });

  it('shows email signature template pickers, preview and instructions', async () => {
    network();
    renderWithApp(<ShareKit />);

    // Section heading
    expect(await screen.findByText('Email signature')).toBeTruthy();

    // Copy button
    expect(screen.getByRole('button', { name: 'Copy signature' })).toBeTruthy();

    // Template buttons
    expect(screen.getByRole('button', { name: 'Classic with photo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Compact' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Brand bar' })).toBeTruthy();

    // Selected by default (classic template active)
    const classic = screen.getByRole('button', { name: 'Classic with photo' });
    expect(classic.className).toContain('border-[var(--desk-pine-400)]');

    // Instructions tab panel visible
    expect(await screen.findByText(/See all settings/i)).toBeTruthy();

    // Switching instructions tabs updates the content
    fireEvent.click(screen.getByRole('tab', { name: 'Outlook' }));
    expect(screen.getByText('Web (outlook.com)')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Apple Mail' }));
    expect(screen.getByText('Mail → Settings')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Yahoo' }));
    expect(screen.getByText('More settings')).toBeTruthy();

    // Switching template updates the preview (aria-label stays the same)
    const preview = screen.getByLabelText('Email signature preview');
    expect(preview).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Compact' }));
    expect(screen.getByLabelText('Email signature preview')).toBeTruthy();

    // Copy works via clipboard
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Copy signature' }));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalled());
  });
});