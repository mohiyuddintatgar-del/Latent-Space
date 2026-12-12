import * as React from 'react';
import { cn } from '@/lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex min-h-[48px] w-full rounded-xl border-2 border-[#0B1F33]/20 bg-white px-3.5 py-2 text-base text-[#0B1F33] placeholder:text-[#0B1F33]/45 focus-visible:outline-none focus-visible:border-[#0B1F33] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';
