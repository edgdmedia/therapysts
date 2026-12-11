import { useRef, useState } from 'react';
import { Image as ImageIcon, Upload } from 'lucide-react';
import { api } from '../../../utils/apiClient';
import { preparePhoto } from '../profile/PhotoField';

type Stage = 'idle' | 'preparing' | 'saving' | 'saved';

/**
 * The Story template's hero photo. It saves on its own, the moment it is
 * chosen, so the practice never has to remember to press Save: the photo is
 * shrunk to 1200px in the browser, uploaded, and the stored address comes back.
 */
export function HeroPhotoField({ value, onChange }: { value: string | null | undefined; onChange: (url: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage>('idle');
  const [error, setError] = useState<string | null>(null);
  const busy = stage === 'preparing' || stage === 'saving';

  async function choose(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Choose an image file: PNG, JPG or WebP.');
      return;
    }
    setStage('preparing');
    let dataUrl: string;
    try {
      dataUrl = (await preparePhoto(file)).dataUrl;
    } catch {
      setStage('idle');
      setError('Could not read that photo. Try another one.');
      return;
    }
    setStage('saving');
    try {
      const saved = await api.put<{ homeHeroImageUrl?: string | null }>('/v1/tenant/brand/hero-photo', { image: dataUrl });
      onChange(saved?.homeHeroImageUrl ?? null);
      setStage('saved');
      setTimeout(() => setStage('idle'), 2000);
    } catch (err) {
      setStage('idle');
      setError(err instanceof Error ? err.message : 'Could not save that photo.');
    }
  }

  async function remove() {
    setError(null);
    setStage('saving');
    try {
      await api.delete('/v1/tenant/brand/hero-photo');
      onChange(null);
      setStage('idle');
    } catch (err) {
      setStage('idle');
      setError(err instanceof Error ? err.message : 'Could not remove that photo.');
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-3">
        <div className="h-[92px] w-[150px] rounded-[14px] border border-[var(--desk-border)] bg-[var(--desk-surface)] overflow-hidden flex items-center justify-center shrink-0">
          {value ? (
            <img src={value} alt="Homepage hero photo" className="w-full h-full object-cover" />
          ) : (
            <ImageIcon className="h-6 w-6 text-[var(--desk-text-subtle)]" />
          )}
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className="h-[40px] px-4 rounded-[12px] bg-[var(--desk-surface-muted)] border border-[var(--desk-border)] text-xs font-bold text-[var(--desk-text)] hover:bg-slate-200 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Upload className="h-4 w-4 text-[var(--desk-text-muted)]" />
            {stage === 'preparing' ? 'Preparing…' : stage === 'saving' ? 'Saving…' : value ? 'Change photo' : 'Choose photo'}
          </button>
          {value ? (
            <button
              type="button"
              onClick={() => void remove()}
              disabled={busy}
              className="h-[36px] px-3 rounded-[12px] text-xs font-bold text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-60 self-start"
            >
              Remove photo
            </button>
          ) : null}
        </div>
        <input ref={input} type="file" accept="image/*" aria-label="Upload hero photo" onChange={(e) => void choose(e)} className="hidden" disabled={busy} />
      </div>
      {error ? <p role="alert" className="text-xs font-semibold text-red-600">{error}</p> : null}
      {!error && stage === 'saved' ? <p role="status" className="text-xs font-semibold text-[var(--desk-text-muted)]">Saved</p> : null}
    </div>
  );
}
