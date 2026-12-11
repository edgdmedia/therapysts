import { afterEach, describe, expect, it } from 'vitest';
import React from 'react';
import { cleanup, renderWithApp, screen } from '../../../test/renderWithApp';

const { InactivePracticePage } = await import('../InactivePracticePage');

afterEach(cleanup);

describe('the inactive practice page', () => {
  it('names the practice and explains that online booking is unavailable', () => {
    renderWithApp(<InactivePracticePage />, { brand: { name: 'Smith Therapy', slug: 'smith', primaryColor: '#123456' } });
    expect(screen.getAllByText('Smith Therapy').length).toBeGreaterThan(0);
    expect(screen.getByText('Online booking unavailable')).toBeTruthy();
    expect(screen.getByText(/This practice is not currently accepting new online bookings/)).toBeTruthy();
    expect(screen.getByText(/Existing booked sessions remain scheduled and active/)).toBeTruthy();
    expect(screen.getByText('Please reach the practice the way you normally do.')).toBeTruthy();
    expect(screen.getByText('Powered by')).toBeTruthy();
    expect(screen.getByText('Therapysts')).toBeTruthy();
  });

  it('links back to the homepage and offers no booking or contact action', () => {
    renderWithApp(<InactivePracticePage />, { brand: { name: 'Smith Therapy', slug: 'smith', primaryColor: '#123456' } });
    const home = screen.getByRole('link', { name: 'Return to homepage' });
    expect(home.getAttribute('href')).toBe('/');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link', { name: /contact|book/i })).toBeNull();
  });

  it('still explains itself with the default brand', () => {
    renderWithApp(<InactivePracticePage />);
    expect(screen.getByText('Online booking unavailable')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Return to homepage' }).getAttribute('href')).toBe('/');
  });
});
