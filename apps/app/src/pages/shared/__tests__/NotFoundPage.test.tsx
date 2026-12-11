import { afterEach, describe, expect, it } from 'vitest';
import React from 'react';
import { cleanup, renderWithApp, screen } from '../../../test/renderWithApp';

const { NotFoundPage } = await import('../NotFoundPage');

afterEach(() => {
  cleanup();
  document.querySelector('meta[name="robots"]')?.remove();
});

describe('the not found page', () => {
  it('explains the missing page and links back to safety at home', () => {
    renderWithApp(<NotFoundPage />);
    expect(screen.getByRole('heading', { name: "We couldn't find that page" })).toBeTruthy();
    expect(screen.getByText('Error 404')).toBeTruthy();
    expect(screen.getByText(/The link may be out of date, or the address may have a typo in it/)).toBeTruthy();
    const back = screen.getByRole('link', { name: /Back to safety/ });
    expect(back.getAttribute('href')).toBe('/');
  });

  it('links to the home address it is given', () => {
    renderWithApp(<NotFoundPage homeHref="/login" />);
    expect(screen.getByRole('link', { name: /Back to safety/ }).getAttribute('href')).toBe('/login');
  });

  it('inside a shell it keeps the heading and the way back', () => {
    renderWithApp(<NotFoundPage inShell homeHref="/dashboard" />);
    expect(screen.getByRole('heading', { name: "We couldn't find that page" })).toBeTruthy();
    expect(screen.getByText(/The link may be out of date/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Back to safety/ }).getAttribute('href')).toBe('/dashboard');
  });

  it('asks crawlers not to index it while it is shown', () => {
    renderWithApp(<NotFoundPage />);
    const meta = document.querySelector('meta[name="robots"]');
    expect(meta?.getAttribute('content')).toBe('noindex, follow');
    cleanup();
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('restores a robots tag that was already on the page', () => {
    const existing = document.createElement('meta');
    existing.setAttribute('name', 'robots');
    existing.setAttribute('content', 'index, follow');
    document.head.appendChild(existing);
    renderWithApp(<NotFoundPage />);
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, follow');
    cleanup();
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow');
  });
});
