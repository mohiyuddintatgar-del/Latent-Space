import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-base font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F33] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none min-h-[48px] px-4 py-2.5',
  {
    variants: {
      variant: {
        default: 'bg-[#0B1F33] text-[#FAF9F6] hover:bg-[#133252]',
        sos: 'bg-[#D7263D] text-white hover:bg-[#B81D31] shadow-md',
        safe: 'bg-[#15803D] text-white hover:bg-[#166534]',
        amber: 'bg-[#D97706] text-white hover:bg-[#B45309]',
        outline:
          'border-2 border-[#0B1F33]/25 bg-white text-[#0B1F33] hover:bg-[#0B1F33]/5',
        ghost: 'text-[#0B1F33] hover:bg-[#0B1F33]/8',
        subtle: 'bg-[#E9ECEF] text-[#0B1F33] hover:bg-[#DDE2E7]',
      },
      size: {
        default: 'min-h-[48px] px-4 py-2.5 text-base',
        sm: 'min-h-[48px] px-3 py-2 text-sm',
        lg: 'min-h-[54px] px-6 py-3 text-lg',
        icon: 'min-h-[48px] min-w-[48px] p-2.5',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = 'Button';
