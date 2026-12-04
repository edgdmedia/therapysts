import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { PhotoField } from '../PhotoField';

beforeAll(() => {
  // jsdom has no object URLs; the preview only needs a string.
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong');
const photo = () => new File([new Uint8Array(3000)], 'me.png', { type: 'image/png' });

describe('PhotoField', () => {
  it('shows the photo at once, then says it saved, with its name and size', async () => {
    let finish!: () => void;
    const onUpload = vi.fn((_dataUrl: string) => new Promise<void>((r) => (finish = r)));
    render(<PhotoField photoUrl={null} hasPhoto={false} onUpload={onUpload} onRemove={vi.fn()} errorText={errorText} />);

    fireEvent.change(screen.getByLabelText('Profile photo'), { target: { files: [photo()] } });

    expect(screen.getByAltText('Your profile photo').getAttribute('src')).toBe('blob:preview');
    await waitFor(() => expect(screen.getByText(/Uploading me\.png \(3 KB\)/)).toBeTruthy());
    expect(onUpload.mock.calls[0][0]).toMatch(/^data:image\/png;base64,/);
    finish();
    expect(await screen.findByText(/Saved: me\.png, 3 KB/)).toBeTruthy();
  });

  it('says what went wrong and drops the preview when the upload fails', async () => {
    const onUpload = vi.fn().mockRejectedValue(new Error('Photo upload is not available yet.'));
    render(<PhotoField photoUrl={null} hasPhoto={false} onUpload={onUpload} onRemove={vi.fn()} errorText={errorText} />);

    fireEvent.change(screen.getByLabelText('Profile photo'), { target: { files: [photo()] } });

    expect((await screen.findByRole('alert')).textContent).toBe('Photo upload is not available yet.');
    expect(screen.queryByAltText('Your profile photo')).toBeNull();
  });

  it('shows the saved photo from its address', () => {
    render(<PhotoField photoUrl="https://media.test/p.jpg" hasPhoto onUpload={vi.fn()} onRemove={vi.fn()} errorText={errorText} />);
    expect(screen.getByAltText('Your profile photo').getAttribute('src')).toBe('https://media.test/p.jpg');
    expect(screen.getByText('Change photo')).toBeTruthy();
  });
});
