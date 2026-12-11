import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../../test/renderWithApp';

/*
 * The homepage card in Settings: a practice picks one of the templates and
 * decides whether published reviews appear. Classic is the default, and the
 * reviews switch starts off. Only the network is faked.
 */

let brand: Record<string, unknown> = {};
const get = vi.fn();
const patch = vi.fn();
const put = vi.fn();
const del = vi.fn();
vi.mock('../../../../utils/apiClient', async (importOriginal) => {
  await importOriginal();
  return {
    api: {
      get: (...a: unknown[]) => get(...a),
      patch: (...a: unknown[]) => patch(...a),
      put: (...a: unknown[]) => put(...a),
      delete: (...a: unknown[]) => del(...a),
    },
  };
});
const { PracticeProfilePage } = await import('../PracticeProfilePage');

beforeEach(() => {
  brand = { name: 'Calm Clinic', solo: false, homeLayoutKey: 'classic', showReviewsOnHome: false };
  get.mockImplementation((path: string) =>
    Promise.resolve(path === '/v1/practitioner-profile/me' ? null : brand),
  );
  patch.mockReset();
  patch.mockResolvedValue({});
  put.mockReset();
  put.mockResolvedValue({ homeHeroImageUrl: 'https://media.example.com/tenants/1/hero-a.jpg' });
  del.mockReset();
  del.mockResolvedValue({});
});

afterEach(cleanup);

const classic = () => screen.getByRole('radio', { name: /Classic \(current\)/ });
const teamFirst = () => screen.getByRole('radio', { name: /Team first/ });
const reviewsSwitch = () => screen.getByRole('switch', { name: 'Show reviews on your homepage' });

describe('the homepage card', () => {
  it('starts on Classic with reviews off, and offers every template', async () => {
    renderWithApp(<PracticeProfilePage />);

    await waitFor(() => expect(classic().getAttribute('aria-checked')).toBe('true'));
    expect(reviewsSwitch().getAttribute('aria-checked')).toBe('false');
    for (const name of [/Welcome/, /Team first/, /Menu/, /Story/]) {
      expect(screen.getByRole('radio', { name })).toBeTruthy();
    }
  });

  it('saves the template the practice picks', async () => {
    renderWithApp(<PracticeProfilePage />);
    await waitFor(() => expect(classic().getAttribute('aria-checked')).toBe('true'));

    fireEvent.click(teamFirst());
    expect(teamFirst().getAttribute('aria-checked')).toBe('true');
    expect(classic().getAttribute('aria-checked')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: /Save changes/ }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect((patch.mock.calls[0][1] as Record<string, unknown>).homeLayoutKey).toBe('team');
  });

  it('saves the reviews switch when the practice turns it on', async () => {
    renderWithApp(<PracticeProfilePage />);
    await waitFor(() => expect(classic().getAttribute('aria-checked')).toBe('true'));

    fireEvent.click(reviewsSwitch());
    expect(reviewsSwitch().getAttribute('aria-checked')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /Save changes/ }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect((patch.mock.calls[0][1] as Record<string, unknown>).showReviewsOnHome).toBe(true);
  });

  it('uploads the hero photo the practice chooses, and removes it on request', async () => {
 renderWithApp(<PracticeProfilePage />);
 await waitFor(() => expect(classic().getAttribute('aria-checked')).toBe('true'));

 const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'hero.png', { type: 'image/png' });
 fireEvent.change(screen.getByLabelText('Upload hero photo'), { target: { files: [file] } });

 await waitFor(() => expect(put).toHaveBeenCalled());
 expect(put.mock.calls[0][0]).toBe('/v1/tenant/brand/hero-photo');
 expect((put.mock.calls[0][1] as { image: string }).image).toMatch(/^data:image\/png;base64,/);
 // The stored address comes back and is shown, without pressing Save.
 await waitFor(() =>
 expect(screen.getByAltText('Homepage hero photo').getAttribute('src')).toBe(
 'https://media.example.com/tenants/1/hero-a.jpg',
 ),
 );
 expect(patch).not.toHaveBeenCalled();

 fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
 await waitFor(() => expect(del).toHaveBeenCalledWith('/v1/tenant/brand/hero-photo'));
 await waitFor(() => expect(screen.queryByAltText('Homepage hero photo')).toBeNull());
 });

  it('shows a practice already on another template where it left off', async () => {
    brand = { name: 'Calm Clinic', solo: false, homeLayoutKey: 'story', showReviewsOnHome: true };
    renderWithApp(<PracticeProfilePage />);

    await waitFor(() => expect(screen.getByRole('radio', { name: /Story/ }).getAttribute('aria-checked')).toBe('true'));
    expect(classic().getAttribute('aria-checked')).toBe('false');
    expect(reviewsSwitch().getAttribute('aria-checked')).toBe('true');
  });
});
