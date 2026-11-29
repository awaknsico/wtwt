import React from 'react';
import { clsx } from 'clsx';

export type BadgeVariant = 'default' | 'accent' | 'green' | 'muted' | 'danger';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const badgeClasses: Record<BadgeVariant, string> = {
  default: 'bg-wtwt-surface text-wtwt-text border border-wtwt-border',
  accent: 'bg-wtwt-accent-soft text-wtwt-accent border border-wtwt-accent/30',
  green: 'bg-wtwt-green/20 text-wtwt-success border border-wtwt-green/40',
  muted: 'bg-wtwt-border/40 text-wtwt-muted',
  danger: 'bg-wtwt-error/15 text-wtwt-error border border-wtwt-error/30',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'default',
  className,
  children,
  ...props
}) => {
  return (
    <span
      className={clsx(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap',
        badgeClasses[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
};
