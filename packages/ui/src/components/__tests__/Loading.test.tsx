import { describe, expect, it } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { BrandLoader } from '../BrandLoader';
import { PageSkeleton, Skeleton, SkeletonRows, SkeletonText } from '../Skeleton';

describe('loading placeholders', () => {
  it('skeletons are hidden from screen readers; a page skeleton says Loading once', () => {
    const { container } = render(<PageSkeleton tiles={2} rows={3} />);
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByText('Loading')).toBeTruthy();
    const blocks = container.querySelectorAll('[data-skeleton]');
    expect(blocks.length).toBeGreaterThan(5);
    blocks.forEach((b) => expect(b.closest('[aria-hidden="true"]')).not.toBeNull());
  });

  it('a skeleton takes its size; a circle is as wide as it is tall', () => {
    const { container } = render(<><Skeleton width={120} height={10} /><Skeleton circle height={32} /></>);
    const [a, b] = Array.from(container.querySelectorAll<HTMLElement>('[data-skeleton]'));
    expect([a!.style.width, a!.style.height]).toEqual(['120px', '10px']);
    expect([b!.style.width, b!.style.borderRadius]).toEqual(['32px', '999px']);
  });

  it('text and rows draw the asked-for number of lines', () => {
    const { container } = render(<><SkeletonText lines={4} /><SkeletonRows rows={2} avatar={false} /></>);
    expect(container.querySelectorAll('[data-skeleton]').length).toBe(4 + 2 * 3);
  });

  it('the brand loader is the mark, drawn as two paths, announced as Loading', () => {
    const { container } = render(<BrandLoader label="Opening your session" />);
    expect(screen.getByRole('status').textContent).toContain('Opening your session');
    expect(container.querySelectorAll('path')).toHaveLength(2);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
