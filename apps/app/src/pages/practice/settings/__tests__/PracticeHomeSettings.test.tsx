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
vi.mock('../../../../utils/apiClient', async (importOriginal) => {
  await importOriginal();
  return { api: { get: (...a: unknown[]) => get(...a), patch: (...a: unknown[]) => patch(...a) } };
});
const { PracticeProfilePage } = await import('../PracticeProfilePage');

beforeEach(() => {
  brand = { name: 'Calm Clinic', solo: false, homeLayoutKey: 'classic', showReviewsOnHome: false };
  get.mockImplementation((path: string) =>
    Promise.resolve(path === '/v1/practitioner-profile/me' ? null : brand),
  );
  patch.mockReset();
  patch.mockResolvedValue({});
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

  it('saves the hero photo the practice types, and clears it when emptied', async () => {
    renderWithApp(<PracticeProfilePage />);
    await waitFor(() => expect(classic().getAttribute('aria-checked')).toBe('true'));

    const hero = screen.getByLabelText('Hero photo') as HTMLInputElement;
    expect(hero.value).toBe('');
    fireEvent.change(hero, { target: { value: 'https://cdn.example.com/hero.jpg' } });
    fireEvent.click(screen.getByRole('button', { name: /Save changes/ }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect((patch.mock.calls[0][1] as Record<string, unknown>).homeHeroImageUrl).toBe(
      'https://cdn.example.com/hero.jpg',
    );

    patch.mockClear();
    fireEvent.change(hero, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Save changes/ }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect((patch.mock.calls[0][1] as Record<string, unknown>).homeHeroImageUrl).toBe('');
  });

  it('shows a practice already on another template where it left off', async () => {
    brand = { name: 'Calm Clinic', solo: false, homeLayoutKey: 'story', showReviewsOnHome: true };
    renderWithApp(<PracticeProfilePage />);

    await waitFor(() => expect(screen.getByRole('radio', { name: /Story/ }).getAttribute('aria-checked')).toBe('true'));
    expect(classic().getAttribute('aria-checked')).toBe('false');
    expect(reviewsSwitch().getAttribute('aria-checked')).toBe('true');
  });
});
