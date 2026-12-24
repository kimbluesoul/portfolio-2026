import { expect, test } from '@playwright/test';

const viewportWidths = [360, 1920] as const;

for (const width of viewportWidths) {
  test(`home ambient layer does not affect layout at ${width}px`, async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'chromium-desktop',
      'Ambient layout geometry is covered in Chromium.',
    );
    await page.setViewportSize({ width, height: width === 360 ? 800 : 1080 });
    await page.goto('/');

    const ambient = page.locator('.home-ambient');
    await expect(ambient).toHaveAttribute('aria-hidden', 'true');
    await expect(ambient).toHaveCSS('pointer-events', 'none');

    const geometry = await page.locator('.hero').evaluate((hero) => {
      const ambient = hero.querySelector<HTMLElement>('.home-ambient')!;
      const heightWithAmbient = hero.getBoundingClientRect().height;
      ambient.hidden = true;
      const heightWithoutAmbient = hero.getBoundingClientRect().height;
      ambient.hidden = false;

      return {
        heightWithAmbient,
        heightWithoutAmbient,
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
      };
    });

    expect(geometry.heightWithAmbient).toBeCloseTo(
      geometry.heightWithoutAmbient,
      5,
    );
    expect(geometry.scrollWidth).toBe(geometry.viewportWidth);
  });
}

test('home ambient layer is home-only', async ({ page }) => {
  for (const path of ['/resume/', '/work/88win/', '/missing-page/']) {
    await page.goto(path);
    await expect(page.locator('.home-ambient')).toHaveCount(0);
  }
});

test('reduced motion leaves the home ambient layer fully still', async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'chromium-desktop',
    'Ambient animation state is covered in Chromium.',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const animatedParts = page.locator(
    '.ambient-wash-patch, .ambient-orbit-track, .ambient-dot-outer, .ambient-dot-inner',
  );
  const animationNames = await animatedParts.evaluateAll((elements) =>
    elements.map((element) => getComputedStyle(element).animationName),
  );

  expect(animationNames).not.toHaveLength(0);
  expect(animationNames.every((name) => name === 'none')).toBe(true);
});

test('home ambient animations pause after the hero leaves the viewport', async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'chromium-desktop',
    'The off-screen signal is covered in Chromium.',
  );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.locator('.site-header a[href="/#work"]').click();

  await expect(page.locator('.hero')).toHaveAttribute(
    'data-ambient-paused',
    '',
  );
  await expect(page.locator('.ambient-orbit-track').first()).toHaveCSS(
    'animation-play-state',
    'paused',
  );
});
