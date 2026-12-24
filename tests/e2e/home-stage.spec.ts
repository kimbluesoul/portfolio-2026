import { expect, test } from '@playwright/test';

const slugs = ['88win', 'hwa-fong', 'fitzone', 'sss', 'amd', 'jhanyu', 'huifa'];

for (const width of [390, 360, 1920]) {
  test(`normal-flow colour blocks at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 1920 ? 1080 : 844 });
    if (width === 1920) await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('#work nav')).toBeHidden();
    await expect(page.locator('#work h2')).toHaveCount(7);
    const layout = await page.locator('#work article').evaluateAll((nodes) =>
      nodes.map((node) => {
        const box = (selector: string) =>
          node.querySelector(selector)!.getBoundingClientRect();
        const { top, bottom, height } = node.getBoundingClientRect();
        const card = box('.media');
        return {
          id: node.id,
          top,
          bottom,
          height,
          width: card.width,
          cardHeight: card.height,
          gaps: [
            card.top - box('h2').bottom,
            box('.name').top - card.bottom,
            box('.action').top - box('.description').bottom,
          ],
          button: box('.action').height,
          position: getComputedStyle(node).position,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      }),
    );
    for (const [i, row] of layout.entries()) {
      expect(row.id).toBe('work-' + slugs[i]);
      expect(row.position).toBe('static');
      expect(row.overflow).toBe(0);
      if (i) expect(row.top).toBe(layout[i - 1]!.bottom);
      expect(row.height).toBeGreaterThanOrEqual(width === 1920 ? 1080 : 844);
      expect(row.width).toBe(Math.min(width - 48, 1000));
      expect(row.cardHeight).toBeCloseTo((row.width * 768) / 1520, 0);
      expect(row.gaps.map(Math.round)).toEqual([32, 40, 24]);
      expect(row.button).toBe(48);
    }
  });
}
