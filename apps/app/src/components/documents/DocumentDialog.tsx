import { useEffect, useRef, type ReactNode } from 'react';
import { useFocusTrap } from '@therapysts/ui';
import { X } from 'lucide-react';

interface DocumentDialogProps {
  title: string;
  onClose: () => void;
  triggerLabel?: string;
  /** Set by the caller to a ref on the button that opened this dialog. */
  triggerRef?: React.RefObject<HTMLElement>;
  children: ReactNode;
}

const inputClass =
  'w-full h-[40px] px-3 rounded-[12px] bg-[var(--desk-surface)] border border-[var(--desk-border)] text-[13px] text-[var(--desk-text)] outline-none disabled:opacity-60';

export { inputClass };

/**
 * The shared overlay shell for document-generation dialogs.
 *
 * Accessibility:
 * - role="dialog" aria-modal="true" aria-labelledby
 * - focus trapped inside while open
 * - focus restored to the trigger button when closed
 * - Escape closes
 */
export function DocumentDialog({
  title,
  onClose,
  triggerRef,
  children,
}: DocumentDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(panelRef, true);

  // Escape closes.
  useEffect(() => {
    const prev = document.activeElement;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        // Restore focus to the trigger once the dialog is gone.
        if (prev instanceof HTMLElement) prev.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (prev instanceof HTMLElement) prev.focus();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(15,23,42,0.45)] p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="doc-dialog-title"
        className="w-full max-w-[500px] max-h-[90vh] overflow-y-auto rounded-[22px] bg-white shadow-[0_24px_70px_rgba(15,23,42,0.28)]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--desk-border-soft)] px-6 py-[22px]">
          <h2 id="doc-dialog-title" className="text-[16px] font-bold text-[var(--desk-text)]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 flex-none rounded-[10px] text-[var(--desk-text-subtle)] hover:bg-[var(--desk-surface-muted)] flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
