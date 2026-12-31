import { tabBarMetrics } from '@/components/ui/navigation-layout';

describe('bottom navigation', () => {
  it.each([0, 16, 34, 48])('keeps the full tab hit area above a %i dp inset', (bottom) => {
    const bar = tabBarMetrics(bottom);
    expect(bar.height - bottom).toBe(70);
    expect(bar.paddingBottom - bottom).toBe(9);
    expect(bar.height - bar.paddingTop - bar.paddingBottom).toBeGreaterThanOrEqual(48);
  });
});
