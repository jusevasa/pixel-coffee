import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      animate: [
        'opacity-in',
        'opacity-out',
        'marquee',
        'bob',
        'shimmer',
        'pixel-in',
        'mark-hop',
        'mark-shake',
      ],
    },
    classGroups: {
      shadow: [{ shadow: ['hard', 'hard-lift', 'hard-ink'] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
