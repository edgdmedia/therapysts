import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { cleanup, renderWithApp, screen, waitFor, within } from '../../../test/renderWithApp';

const get = vi.fn();
vi.mock('../../../utils/apiClient', async (orig) => {
  const real = await orig<typeof import('../../../utils/apiClient')>();
  return { ...real, api: { ...real.api, get: (...a: unknown[]) => get(...a) } };
});
const { TeamSection } = await import('../TeamSection');
const { TeamMemberPage } = await import('../TeamMemberPage');

const services = [
  { id: '3', title: 'Child & adolescent therapy', durationMinutes: 50, priceKobo: '3000000', therapistIds: ['70'] },
  { id: '2', title: 'Individual therapy', durationMinutes: 50, priceKobo: '3500000', therapistIds: null },
];
const team = [
  { profileId: '70', firstName: 'Adaeze', lastName: 'Nwosu', credentials: 'Clinical psychologist', publicUsername: 'adaeze', profileHandle: 'adaeze-nwosu', about: 'I work with children.', specialties: ['Anxiety'] },
  { profileId: '80', firstName: 'Tobi', lastName: 'Bankole', credentials: 'Counsellor', publicUsername: 'tobi', profileHandle: null },
];

beforeEach(() => {
  get.mockReset();
  get.mockImplementation(async (url: string) => (url === '/v1/consult/public/therapists' ? team : url === '/v1/consult/public/services' ? services : []));
});
afterEach(() => {
  cleanup();
  document.head.querySelectorAll('link[rel="canonical"]').forEach((l) => l.remove());
});

describe('Our therapists on the practice page', () => {
  it('lists each therapist with what they offer, Book with and a profile that stays in the practice', () => {
    renderWithApp(<TeamSection therapists={team} services={services} />);
    const cards = screen.getAllByRole('listitem').filter((li) => li.querySelector('h3'));
    expect(cards).toHaveLength(2);
    const ada = within(cards[0]!);
    expect(ada.getByText('Child & adolescent therapy')).toBeTruthy();
    expect(ada.getByText('Individual therapy')).toBeTruthy();
    expect(ada.getByRole('link', { name: 'Book with Adaeze' }).getAttribute('href')).toBe('/book?therapist=adaeze');
    expect(ada.getAllByRole('link').map((l) => l.getAttribute('href'))).toContain('/team/adaeze');
    // Tobi doesn't offer child therapy.
    expect(within(cards[1]!).queryByText('Child & adolescent therapy')).toBeNull();
  });

  it('is not shown for a practice with one therapist', () => {
    const { container } = renderWithApp(<TeamSection therapists={[team[0]!]} services={services} />);
    expect(container.querySelector('#team')).toBeNull();
  });
});

describe('a profile inside the practice’s site', () => {
  const open = (handle: string) =>
    renderWithApp(<Routes><Route path="/team/:handle" element={<TeamMemberPage />} /></Routes>, { route: `/team/${handle}` });

  it('shows the therapist with only this practice’s services and booking, and points search engines at their own page', async () => {
    open('adaeze');
    expect(await screen.findByRole('heading', { name: 'Adaeze Nwosu', level: 1 })).toBeTruthy();
    const book = screen.getByRole('complementary');
    expect(within(book).getByText('Child & adolescent therapy')).toBeTruthy();
    expect(within(book).getByText('₦30,000')).toBeTruthy();
    expect(within(book).getByRole('link', { name: "See Adaeze's times" }).getAttribute('href')).toBe('/book?therapist=adaeze');
    expect(screen.queryByText(/Practises at/i)).toBeNull();
    // The canonical link is written into <head> after the page renders.
    await waitFor(() =>
      expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toMatch(/\/adaeze-nwosu$/),
    );
  });

  it('says not found for someone who isn’t on the team', async () => {
    open('stranger');
    expect(await screen.findByRole('heading', { name: 'Therapist not found' })).toBeTruthy();
  });
});
