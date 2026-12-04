import React, { useId } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/**
 * The one show/hide control for password fields. Browsers' own reveal buttons
 * (Edge's ::-ms-reveal) are hidden in index.css because they vanish after the
 * field loses focus, which read as the toggle "switching itself off".
 */
export function RevealToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={shown}
      aria-label={shown ? 'Hide password' : 'Show password'}
      className="flex-none text-[var(--desk-text-subtle)] hover:text-[var(--desk-text-body)] cursor-pointer"
    >
      {shown ? <EyeOff className="h-[17px] w-[17px]" strokeWidth={2} /> : <Eye className="h-[17px] w-[17px]" strokeWidth={2} />}
    </button>
  );
}

export const authInputCls =
  'flex-1 min-w-0 bg-transparent border-none outline-none text-[14.5px] text-[var(--desk-text)]';

interface AuthFieldProps {
  label: string;
  icon?: React.ReactNode;
  trailing?: React.ReactNode;
  labelRow?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * One labelled auth input. The visible label is tied to the input with
 * aria-labelledby (an outer <label> would also swallow clicks on the trailing
 * show-password button), so screen readers announce it and tests can find the
 * field by its label.
 */
export function AuthField({ label, icon, trailing, labelRow, children }: AuthFieldProps) {
  const labelId = useId();
  const field = React.Children.map(children, (child) =>
    React.isValidElement<{ 'aria-labelledby'?: string; 'aria-label'?: string }>(child) &&
    (child.type === 'input' || child.type === 'select' || child.type === 'textarea') &&
    !child.props['aria-label'] &&
    !child.props['aria-labelledby']
      ? React.cloneElement(child, { 'aria-labelledby': labelId })
      : child,
  );
  return (
    <div>
      <div className="flex items-baseline mb-2">
        <span id={labelId} className="text-[11.5px] font-bold text-[var(--desk-text-body)]">{label}</span>
        {labelRow}
      </div>
      <div className="flex items-center gap-[11px] h-[52px] px-[15px] border border-[var(--desk-border)] rounded-[14px] bg-[var(--desk-surface)]">
        {icon}
        {field}
        {trailing}
      </div>
    </div>
  );
}
