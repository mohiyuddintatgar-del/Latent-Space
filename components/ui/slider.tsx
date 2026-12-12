import * as React from 'react';
import { cn } from '@/lib/utils';

interface SliderProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export function Slider({ className, ...props }: SliderProps) {
  return (
    <input
      type="range"
      className={cn(
        'w-full h-3 rounded-lg appearance-none cursor-pointer bg-[#0B1F33]/15 accent-[#0B1F33]',
        className
      )}
      {...props}
    />
  );
}
