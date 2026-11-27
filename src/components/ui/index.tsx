import React, { forwardRef, type ReactNode } from 'react';
import { AlertCircle, Check, Inbox, RefreshCw } from 'lucide-react';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { variant = 'primary', size = 'md', className = '', children, ...props },
    ref
  ) => {
    const base =
      'inline-flex items-center justify-center gap-2 font-medium rounded-[12px] transition-colors whitespace-nowrap shrink-0 select-none disabled:opacity-50 disabled:pointer-events-none cursor-pointer';

    const sizes = {
      sm: 'min-h-[38px] px-3.5 py-1.5 text-[13px]',
      md: 'min-h-[44px] px-5 py-2.5 text-[14px]',
      lg: 'min-h-[48px] px-6 py-3 text-[15px]',
    };

    const variants = {
      primary:
        'bg-[var(--accent-deep)] text-[#FFFFFF] dark:text-[#111713] hover:opacity-92 active:scale-[0.99]',
      secondary:
        'bg-[var(--bg-soft)] text-[var(--text)] border border-[var(--border)] hover:bg-[var(--border)]/60',
      ghost:
        'bg-transparent text-[var(--text)] hover:bg-[var(--bg-soft)]',
      danger:
        'bg-[var(--danger)] text-white hover:opacity-92',
    };

    return (
      <button
        ref={ref}
        className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

export function Card({
  children,
  className = '',
  padding = 'p-5 sm:p-6',
}: {
  children: ReactNode;
  className?: string;
  padding?: string;
}) {
  return (
    <div className={`becoming-card ${padding} ${className}`}>{children}</div>
  );
}

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, id, className = '', ...props }, ref) => {
    const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-[13px] font-medium tracking-[0.02em] text-[var(--text)]"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-err` : undefined}
          className={`min-h-[44px] w-full rounded-[12px] border bg-[var(--bg-soft)] px-3.5 py-2.5 text-[15px] text-[var(--text)] placeholder:text-[var(--text-muted)]/70 transition-colors ${
            error
              ? 'border-[var(--danger)]'
              : 'border-[var(--border)] focus:border-[var(--accent-deep)]'
          } ${className}`}
          {...props}
        />
        {hint && !error && (
          <p className="text-[12px] text-[var(--text-muted)]">{hint}</p>
        )}
        {error && (
          <p
            id={`${inputId}-err`}
            role="alert"
            className="text-[12px] font-medium text-[var(--danger)]"
          >
            {error}
          </p>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

export interface TextAreaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  ({ label, error, id, className = '', ...props }, ref) => {
    const inputId = id || (label ? `ta-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-[13px] font-medium tracking-[0.02em] text-[var(--text)]"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={inputId}
          className={`min-h-[84px] w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] px-3.5 py-2.5 text-[15px] text-[var(--text)] placeholder:text-[var(--text-muted)]/70 focus:border-[var(--accent-deep)] ${className}`}
          {...props}
        />
        {error && (
          <p role="alert" className="text-[12px] font-medium text-[var(--danger)]">
            {error}
          </p>
        )}
      </div>
    );
  }
);
TextArea.displayName = 'TextArea';

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: Array<{ value: string; label: string }>;
}

export function Select({
  label,
  options,
  id,
  className = '',
  ...props
}: SelectProps) {
  const selectId = id || (label ? `select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={selectId}
          className="text-[13px] font-medium tracking-[0.02em] text-[var(--text)]"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`min-h-[44px] w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] px-3.5 py-2.5 text-[15px] text-[var(--text)] focus:border-[var(--accent-deep)] ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 rounded-[12px] border border-[var(--border)] bg-[var(--bg-soft)] p-1 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`min-h-[36px] rounded-[9px] px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-[var(--card)] text-[var(--text)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
}: {
  tabs: Array<{ value: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-5 border-b border-[var(--border)]"
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={`relative min-h-[44px] pb-2.5 pt-2 text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              active
                ? 'text-[var(--text)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {tab.label}
            {active && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[var(--accent-deep)]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
  disabled = false,
  className = '',
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] transition-transform active:scale-95 cursor-pointer ${className}`}
    >
      <span
        className={`flex h-6 w-6 items-center justify-center rounded-[8px] border transition-colors ${
          checked
            ? 'border-[var(--accent-deep)] bg-[var(--accent-deep)] text-[#FFFFFF] dark:text-[#111713]'
            : 'border-[var(--accent-soft)] bg-transparent hover:border-[var(--accent-deep)]'
        }`}
      >
        {checked && <Check className="h-4 w-4" strokeWidth={2.25} />}
      </span>
    </button>
  );
}

export function Skeleton({ className = 'h-16 w-full' }: { className?: string }) {
  return <div aria-hidden="true" className={`becoming-skeleton ${className}`} />;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
}) {
  return (
    <div className="becoming-card flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-[12px] bg-[var(--bg-soft)] text-[var(--accent-deep)]">
        {icon ?? <Inbox className="h-5 w-5" strokeWidth={1.75} />}
      </div>
      <h3 className="font-display text-[17px] font-semibold text-[var(--text)]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-[14px] text-[var(--text-muted)]">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button onClick={onAction} className="mt-5">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="becoming-card flex flex-col items-center justify-center px-6 py-8 text-center"
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[12px] bg-[var(--danger)]/10 text-[var(--danger)]">
        <AlertCircle className="h-5 w-5" strokeWidth={1.75} />
      </div>
      <h3 className="font-display text-[17px] font-semibold text-[var(--text)]">
        {title}
      </h3>
      <p className="mt-1 max-w-md text-[14px] text-[var(--text-muted)]">
        {message}
      </p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
          Try again
        </Button>
      )}
    </div>
  );
}
