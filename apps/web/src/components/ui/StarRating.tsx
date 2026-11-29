import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { clsx } from 'clsx';

export interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  readOnly?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showValue?: boolean;
}

const starSizes = {
  sm: 'h-3.5 w-3.5',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

export const StarRating: React.FC<StarRatingProps> = ({
  value,
  onChange,
  readOnly = false,
  size = 'md',
  showValue = false,
}) => {
  const [hoverValue, setHoverValue] = useState<number | null>(null);
  const displayValue = hoverValue ?? value;

  const handleStarClick = (starIndex: number, isHalf: boolean) => {
    if (readOnly || !onChange) return;
    const next = isHalf ? starIndex - 0.5 : starIndex;
    onChange(Math.max(0.5, Math.min(5, next)));
  };

  return (
    <div
      className="inline-flex items-center gap-1"
      onMouseLeave={() => setHoverValue(null)}
    >
      {[1, 2, 3, 4, 5].map((starIndex) => {
        const filled = displayValue >= starIndex;
        const halfFilled = !filled && displayValue >= starIndex - 0.5;

        return (
          <div
            key={starIndex}
            className={clsx(
              'relative inline-flex',
              !readOnly && 'cursor-pointer'
            )}
          >
            <Star
              className={clsx(
                starSizes[size],
                'text-wtwt-border transition-colors'
              )}
            />
            {(filled || halfFilled) && (
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: filled ? '100%' : '50%' }}
              >
                <Star
                  className={clsx(
                    starSizes[size],
                    'text-wtwt-accent fill-wtwt-accent'
                  )}
                />
              </div>
            )}
            {!readOnly && (
              <>
                <button
                  type="button"
                  aria-label={`Rate ${starIndex - 0.5} stars`}
                  onMouseEnter={() => setHoverValue(starIndex - 0.5)}
                  onClick={() => handleStarClick(starIndex, true)}
                  className="absolute inset-y-0 left-0 w-1/2 cursor-pointer"
                />
                <button
                  type="button"
                  aria-label={`Rate ${starIndex} stars`}
                  onMouseEnter={() => setHoverValue(starIndex)}
                  onClick={() => handleStarClick(starIndex, false)}
                  className="absolute inset-y-0 right-0 w-1/2 cursor-pointer"
                />
              </>
            )}
          </div>
        );
      })}
      {showValue && (
        <span className="ml-1 text-xs font-medium text-wtwt-muted">
          {value.toFixed(1)}
        </span>
      )}
    </div>
  );
};
