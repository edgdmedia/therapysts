import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { deviceSize, fitScale, ScaledPreview } from './ScaledPreview';

describe('fitScale', () => {
  it('shrinks a phone to fit a narrow column, never past its own height', () => {
    // The bug: a phone shown at 375/1180 of its size, a thumbnail in a corner.
    const phone = deviceSize('phone', 1180);
    expect(fitScale(phone.width, phone.height, { width: 380, height: 420 })).toBeCloseTo(420 / 780);
    expect(fitScale(phone.width, phone.height, { width: 300, height: 2000 })).toBeCloseTo(300 / 390);
  });

  it('never enlarges, and shows at full size before the space is measured', () => {
    expect(fitScale(390, 780, { width: 4000, height: 4000 })).toBe(1);
    expect(fitScale(390, 780, { width: 0, height: 0 })).toBe(1);
  });
});

describe('ScaledPreview', () => {
  it('expands to a full-screen preview that Esc closes', () => {
    const open = vi.fn();
    render(
      <ScaledPreview initialDevice="phone" onFullScreen={open}>
        <p>Profile</p>
      </ScaledPreview>,
    );
    expect(screen.getByRole('button', { name: 'Phone' }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Expand preview' }));
    expect(screen.getByRole('dialog', { name: 'Preview' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open in new tab' }));
    expect(open).toHaveBeenCalled();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
