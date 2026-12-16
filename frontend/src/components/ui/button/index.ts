import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';

export { default as Button } from './Button.vue';

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap border-2 border-border font-pixel text-xs uppercase transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:pointer-events-none disabled:translate-x-0 disabled:translate-y-0 disabled:border-coffee/40 disabled:bg-coffee/15 disabled:text-coffee/65 disabled:shadow-none [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-hard hover:brightness-95',
        destructive: 'bg-destructive text-primary-foreground shadow-hard hover:brightness-95',
        outline: 'bg-background text-foreground shadow-hard hover:bg-accent',
        secondary: 'bg-secondary text-secondary-foreground shadow-hard hover:brightness-95',
        ghost: 'border-transparent bg-transparent hover:bg-accent hover:text-accent-foreground',
        link: 'border-transparent bg-transparent text-foreground underline underline-offset-4 hover:text-primary',
      },
      size: {
        default: 'h-11 px-4 py-2 has-[>svg]:px-3',
        xs: "h-6 gap-1 px-2 text-[10px] has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: 'h-8 gap-1.5 px-3 has-[>svg]:px-2.5',
        lg: 'h-12 px-6 has-[>svg]:px-4',
        icon: 'size-11',
        'icon-xs': "size-6 [&_svg:not([class*='size-'])]:size-3",
        'icon-sm': 'size-8',
        'icon-lg': 'size-12',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);
export type ButtonVariants = VariantProps<typeof buttonVariants>;
