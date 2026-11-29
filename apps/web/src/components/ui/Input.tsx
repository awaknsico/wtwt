import React from 'react';
import { clsx } from 'clsx';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, icon, className, id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-wtwt-text"
          >
            {label}
          </label>
        )}
        <div className="relative">
          {icon && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-wtwt-muted pointer-events-none">
              {icon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={clsx(
              'w-full h-10 bg-wtwt-dark border rounded-lg text-sm text-wtwt-text placeholder:text-wtwt-muted focus:outline-none focus:ring-2 focus:ring-wtwt-accent transition-colors',
              icon ? 'pl-10 pr-3' : 'px-3',
              error ? 'border-wtwt-error' : 'border-wtwt-border hover:border-wtwt-muted/60',
              className
            )}
            {...props}
          />
        </div>
        {error && <p className="text-xs text-wtwt-error">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
