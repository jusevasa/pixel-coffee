import { describe, expect, it } from 'vitest';
import { cn } from '@/lib/utils';

describe('cn', () => {
  it('lets shadow-hard replace shadow-none', () => {
    expect(cn('shadow-none', 'shadow-hard')).toBe('shadow-hard');
  });

  it('lets disabled:shadow-hard replace disabled:shadow-none', () => {
    expect(cn('disabled:shadow-none', 'disabled:shadow-hard')).toBe('disabled:shadow-hard');
  });

  it('keeps shadows under different variants', () => {
    expect(cn('shadow-hard', 'hover:shadow-hard-lift')).toBe('shadow-hard hover:shadow-hard-lift');
  });

  it('lets shadow-hard-ink replace shadow-hard', () => {
    expect(cn('shadow-hard', 'shadow-hard-ink')).toBe('shadow-hard-ink');
  });

  it('lets the project animations replace the pulse', () => {
    expect(cn('motion-safe:animate-pulse', 'motion-safe:animate-shimmer')).toBe(
      'motion-safe:animate-shimmer',
    );
  });
});
