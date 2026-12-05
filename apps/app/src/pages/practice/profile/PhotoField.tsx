import { useEffect, useState } from 'react';
import { Button } from '@therapysts/ui';
import { Check, Loader2 } from 'lucide-react';

/** The longest side a profile photo needs; bigger only costs the visitor's data. */
const MAX_SIDE = 1200;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

type Stage =
  | { step: 'idle' }
  | { step: 'preparing' | 'uploading'; file: File }
  | { step: 'done'; file: File; bytes: number }
  | { step: 'error'; message: string };

export const formatBytes = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read that file'));
    reader.readAsDataURL(blob);
  });
}

/** Scale a photo down to MAX_SIDE as a JPEG; the original when the browser can't (or it is already small). */
export async function preparePhoto(file: File): Promise<{ dataUrl: string; bytes: number }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
      if (blob && blob.size < file.size) return { dataUrl: await readAsDataUrl(blob), bytes: blob.size };
    } catch {
      // Fall through to the original file.
    }
  }
  return { dataUrl: await readAsDataUrl(file), bytes: file.size };
}

interface PhotoFieldProps {
  photoUrl: string | null | undefined;
  hasPhoto: boolean;
  onUpload: (dataUrl: string) => Promise<void>;
  onRemove: () => Promise<void>;
  /** Turns an API error into words. */
  errorText: (err: unknown) => string;
}

/** Profile photo: preview at once, then preparing → uploading → saved, with the file's name and size. */
export function PhotoField({ photoUrl, hasPhoto, onUpload, onRemove, errorText }: PhotoFieldProps) {
  const [stage, setStage] = useState<Stage>({ step: 'idle' });
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function choose(file: File | undefined) {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    setStage({ step: 'preparing', file });
    try {
      const prepared = await preparePhoto(file);
      if (prepared.bytes > MAX_UPLOAD_BYTES) throw new Error('That photo is too large. Choose one under 2 MB.');
      setStage({ step: 'uploading', file });
      await onUpload(prepared.dataUrl);
      setStage({ step: 'done', file, bytes: prepared.bytes });
    } catch (err) {
      setPreview(null);
      setStage({ step: 'error', message: errorText(err) });
    }
  }

  const busy = stage.step === 'preparing' || stage.step === 'uploading';
  const shown = preview ?? photoUrl ?? null;

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-full bg-[var(--desk-surface-muted)] flex items-center justify-center text-[12px] font-semibold text-[var(--desk-text-muted)]">
        {shown ? <img src={shown} alt="Your profile photo" className="h-full w-full object-cover" /> : hasPhoto ? 'Photo set' : 'No photo'}
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-center gap-3">
          <label className={`text-[13px] font-semibold text-[var(--desk-pine-600)] ${busy ? 'opacity-60' : 'cursor-pointer'}`}>
            {hasPhoto || shown ? 'Change photo' : 'Add a photo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label="Profile photo"
              disabled={busy}
              onChange={(e) => {
                void choose(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {hasPhoto && !busy && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPreview(null);
                setStage({ step: 'idle' });
                void onRemove().catch((err) => setStage({ step: 'error', message: errorText(err) }));
              }}
            >
              Remove
            </Button>
          )}
        </div>
        <p aria-live="polite" className="m-0 text-[12px] text-[var(--desk-text-muted)] truncate">
          {stage.step === 'idle' && 'JPEG, PNG or WebP. A clear, friendly head-and-shoulders photo works best.'}
          {stage.step === 'preparing' && `Preparing ${stage.file.name}…`}
          {stage.step === 'uploading' && `Uploading ${stage.file.name} (${formatBytes(stage.file.size)})…`}
          {stage.step === 'done' && (
            <span className="inline-flex items-center gap-1 text-[var(--desk-active)]">
              <Check size={13} aria-hidden /> Saved: {stage.file.name}, {formatBytes(stage.bytes)}
              {stage.bytes < stage.file.size ? ` (resized from ${formatBytes(stage.file.size)})` : ''}
            </span>
          )}
          {stage.step === 'error' && <span role="alert" className="text-[var(--desk-danger)]">{stage.message}</span>}
        </p>
      </div>
    </div>
  );
}
