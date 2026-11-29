import React from 'react';
import { clsx } from 'clsx';

export interface AvatarProps {
  src?: string | null;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeClasses: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-xl',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  size = 'md',
  className,
}) => {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={clsx(
          'rounded-full object-cover border border-wtwt-border shrink-0',
          sizeClasses[size],
          className
        )}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={clsx(
        'rounded-full bg-wtwt-accent-soft text-wtwt-accent border border-wtwt-accent/30 font-semibold flex items-center justify-center shrink-0 select-none',
        sizeClasses[size],
        className
      )}
    >
      {getInitials(name)}
    </div>
  );
};
