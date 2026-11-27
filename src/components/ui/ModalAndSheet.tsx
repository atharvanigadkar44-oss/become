import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './index';
import { useAppStore } from '../../store/useAppStore';

export function SheetOrDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: string;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      const firstInput = panelRef.current?.querySelector<HTMLElement>(
        'input, select, textarea, button[data-autofocus="true"]'
      );
      if (firstInput) {
        firstInput.focus();
      } else {
        panelRef.current?.focus();
      }
    }, 30);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 md:items-center md:p-6"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`flex max-h-[90dvh] w-full flex-col rounded-t-[20px] border border-[var(--border)] bg-[var(--card)] text-[var(--text)] shadow-xl md:rounded-[16px] ${maxWidth}`}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[var(--border)] md:hidden" />
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-display text-[18px] font-semibold text-[var(--text)]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          {children}
        </div>

        {footer && (
          <div className="border-t border-[var(--border)] bg-[var(--card)] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 md:rounded-b-[16px]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  requiredPhrase,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  requiredPhrase?: string;
}) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setTyped('');
      setBusy(false);
    }
  }, [open]);

  const canConfirm = !requiredPhrase || typed.trim() === requiredPhrase;

  return (
    <SheetOrDialog
      open={open}
      onClose={onClose}
      title={title}
      maxWidth="max-w-md"
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={destructive ? 'danger' : 'primary'}
            disabled={!canConfirm || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                onClose();
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Working...' : confirmLabel}
          </Button>
        </div>
      }
    >
      <p className="text-[15px] leading-relaxed text-[var(--text-muted)]">
        {description}
      </p>
      {requiredPhrase && (
        <div className="mt-4 flex flex-col gap-1.5">
          <label
            htmlFor="confirm-phrase-input"
            className="text-[13px] font-medium text-[var(--text)]"
          >
            Type <span className="font-mono font-semibold">{requiredPhrase}</span> to confirm
          </label>
          <input
            id="confirm-phrase-input"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={requiredPhrase}
            className="min-h-[44px] rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] px-3.5 py-2 text-[15px] text-[var(--text)]"
          />
        </div>
      )}
    </SheetOrDialog>
  );
}

export function UndoToast() {
  const toast = useAppStore((s) => s.toast);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const [undoing, setUndoing] = useState(false);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--card)] px-4 py-3 shadow-lg md:bottom-24"
    >
      <span className="text-[14px] font-medium text-[var(--text)]">
        {toast.message}
      </span>
      <div className="flex items-center gap-1 shrink-0">
        {toast.canUndo && toast.undoAction && (
          <button
            type="button"
            disabled={undoing}
            onClick={async () => {
              setUndoing(true);
              try {
                await toast.undoAction?.();
              } finally {
                setUndoing(false);
                dismissToast();
              }
            }}
            className="min-h-[36px] rounded-[8px] px-2.5 text-[13px] font-semibold text-[var(--accent-deep)] hover:bg-[var(--bg-soft)] cursor-pointer"
          >
            Undo
          </button>
        )}
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Dismiss notification"
          className="flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] cursor-pointer"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
