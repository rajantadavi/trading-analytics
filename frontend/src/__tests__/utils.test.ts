import { cn } from '@/lib/utils';

describe('cn (class name utility)', () => {
  it('joins multiple class strings', () => {
    expect(cn('foo', 'bar')).toBe('foo bar');
  });

  it('ignores falsy values', () => {
    expect(cn('foo', false && 'bar', undefined, null)).toBe('foo');
  });

  it('resolves tailwind conflicts — last value wins', () => {
    // tailwind-merge should keep only the last conflicting utility
    const result = cn('p-2', 'p-4');
    expect(result).toBe('p-4');
  });

  it('handles conditional classes', () => {
    const active = true;
    expect(cn('base', active && 'active')).toBe('base active');
    expect(cn('base', !active && 'inactive')).toBe('base');
  });
});
