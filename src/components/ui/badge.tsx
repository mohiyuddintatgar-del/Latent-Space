import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold tracking-wide',
  {
    variants: {
      variant: {
        neutral: 'bg-[#0B1F33]/10 text-[#0B1F33]',
        danger: 'bg-[#D7263D]/12 text-[#B81D31] border border-[#D7263D]/30',
        amber: 'bg-[#D97706]/15 text-[#92400E] border border-[#D97706]/35',
        safe: 'bg-[#15803D]/12 text-[#166534] border border-[#15803D]/30',
        outline: 'border border-[#0B1F33]/25 text-[#0B1F33] bg-white',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, className }))} {...props} />
  );
}
