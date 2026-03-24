import { formatDistanceToNow } from '@/components/news/formatDate';

describe('formatDistanceToNow', () => {
  it('returns "just now" for a timestamp less than 1 minute ago', () => {
    const recent = new Date(Date.now() - 30_000).toISOString();
    expect(formatDistanceToNow(recent)).toBe('just now');
  });

  it('returns minutes for a timestamp between 1 and 60 minutes ago', () => {
    const fiveMinAgo = new Date(Date.now() - 5 * 60_000).toISOString();
    expect(formatDistanceToNow(fiveMinAgo)).toBe('5m ago');
  });

  it('returns hours for a timestamp between 1 and 24 hours ago', () => {
    const threeHoursAgo = new Date(Date.now() - 3 * 3_600_000).toISOString();
    expect(formatDistanceToNow(threeHoursAgo)).toBe('3h ago');
  });

  it('returns days for a timestamp more than 24 hours ago', () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000).toISOString();
    expect(formatDistanceToNow(twoDaysAgo)).toBe('2d ago');
  });

  it('returns "just now" for a future timestamp', () => {
    const future = new Date(Date.now() + 60_000).toISOString();
    expect(formatDistanceToNow(future)).toBe('just now');
  });
});
