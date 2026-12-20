import * as React from 'react';
import { cn } from '@/src/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-[#252525] placeholder:text-gray-400 focus:border-[#D62828] focus:outline-none focus:ring-2 focus:ring-[#D62828]/20 disabled:cursor-not-allowed disabled:bg-gray-100',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[96px] w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-[#252525] placeholder:text-gray-400 focus:border-[#D62828] focus:outline-none focus:ring-2 focus:ring-[#D62828]/20 disabled:cursor-not-allowed disabled:bg-gray-100',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export const SelectField = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#D62828] focus:outline-none focus:ring-2 focus:ring-[#D62828]/20 disabled:cursor-not-allowed disabled:bg-gray-100',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
SelectField.displayName = 'SelectField';
