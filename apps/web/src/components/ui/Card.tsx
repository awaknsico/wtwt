import React from 'react';
import { clsx } from 'clsx';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
}

export const Card: React.FC<CardProps> = ({
  hoverable = false,
  className,
  children,
  onClick,
  ...props
}) => {
  return (
    <div
      onClick={onClick}
      className={clsx(
        'bg-wtwt-surface border border-wtwt-border rounded-xl overflow-hidden',
        (hoverable || onClick) &&
          'transition-colors duration-150 hover:border-wtwt-accent/60 cursor-pointer',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};
