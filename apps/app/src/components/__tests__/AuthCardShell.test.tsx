import { afterEach, describe, expect, it } from 'vitest';
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { AuthCardShell } from '../AuthCardShell';

afterEach(cleanup);

// Forgot password, reset and verify email: the first screens after signup
// still read "unclutter desk" after the rename.
describe('AuthCardShell', () => {
  it('shows the Therapysts logo, not the old name', () => {
    const { container } = render(<AuthCardShell variant="verify">Body</AuthCardShell>);
    expect(screen.getByAltText('Therapysts')).toBeTruthy();
    expect(container.textContent?.toLowerCase()).not.toContain('unclutter');
  });
});
