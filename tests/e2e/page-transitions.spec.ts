import { expect, test, type Page } from '@playwright/test';

const installTransitionProbe = async (page: Page) => {
  await page.addInitScript(() => {
    setTimeout(() => {
      addEventListener('pageswap', (event) => {
        sessionStorage.setItem(
          'transition-pageswap',
          'viewTransition' in event && event.viewTransition ? 'yes' : 'no',
        );
      });
    }, 0);
    addEventListener('pagereveal', (event) => {
      document.documentElement.dataset.transitionPagereveal =
        'viewTransition' in event && event.viewTransition ? 'yes' : 'no';
    });
  });
};

const waitForTransitionEligibility = async (page: Page) => {
  // Chromium can skip a cross-document transition if navigation starts before
  // the outgoing page has produced a composited frame.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
};

const expectNoNamedMedia = async (page: Page) => {
  await expect
    .poll(() =>
      page
        .locator('[data-vt-media]')
        .evaluateAll((media) =>
          media.every(
            (element) =>
              getComputedStyle(element).viewTransitionName === 'none',
          ),
        ),
    )
    .toBe(true);
};

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium-desktop', 'Chromium-only.');
  await installTransitionProbe(page);
});

test.describe.configure({ mode: 'serial' });

test('Home card morphs into its case hero and cleans up the shared name', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await waitForTransitionEligibility(page);

  await page.locator('.site-header a[href="/#work"]').click();
  await expect(page.locator('#work-88win')).not.toHaveAttribute('inert');
  await expect(page.locator('html')).not.toHaveAttribute('data-stage-jump');
  await page.locator('#work-88win .media').click();
  await expect(page).toHaveURL('/work/88win/');
  await expect(page.locator('html')).toHaveAttribute(
    'data-transition-pagereveal',
    'yes',
  );
  await expect
    .poll(() =>
      page.evaluate(() => sessionStorage.getItem('transition-pageswap')),
    )
    .toBe('yes');
  await expect(page.locator('.hero-showcase')).toHaveCSS(
    'view-transition-name',
    'case-media',
  );

  await expectNoNamedMedia(page);
});

test('Back names only the matching Home card', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await waitForTransitionEligibility(page);
  await page.locator('.site-header a[href="/#work"]').click();
  await expect(page.locator('#work-88win')).not.toHaveAttribute('inert');
  await expect(page.locator('html')).not.toHaveAttribute('data-stage-jump');
  await page.locator('#work-88win .media').click();
  await expect(page).toHaveURL('/work/88win/');
  await expectNoNamedMedia(page);

  await page.evaluate(() => history.back());
  await expect(page).toHaveURL('/#work');
  await expect(page.locator('html')).toHaveAttribute(
    'data-transition-pagereveal',
    'yes',
  );
  await expect(page.locator('#work-88win [data-vt-media]')).toHaveCSS(
    'view-transition-name',
    'case-media',
  );
  await expect(
    page.locator('[data-vt-media][style*="view-transition-name"]'),
  ).toHaveCount(1);

  await expectNoNamedMedia(page);
});

test('Home to resume stays a root-only crossfade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await waitForTransitionEligibility(page);

  await page.getByRole('link', { name: 'VIEW RESUME', exact: true }).click();
  await expect(page).toHaveURL('/resume/');
  await expect(page.locator('html')).toHaveAttribute(
    'data-transition-pagereveal',
    'yes',
  );
  await expect(page.locator('[style*="view-transition-name"]')).toHaveCount(0);
});

test('Home to resume crossfades at 4x CPU slowdown', async ({ page }) => {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await waitForTransitionEligibility(page);

  const resume = page.getByRole('link', { name: 'VIEW RESUME', exact: true });
  await resume.scrollIntoViewIfNeeded();
  // Reproduce navigation from rest, after the fan has handed off to the list.
  await page.waitForTimeout(1500);
  await resume.click();
  await expect(page).toHaveURL('/resume/');
  await expect(page.locator('html')).toHaveAttribute(
    'data-transition-pagereveal',
    'yes',
  );
  await expect(page.locator('[style*="view-transition-name"]')).toHaveCount(0);
});

test('Reduced motion disables cross-document transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await waitForTransitionEligibility(page);

  await page.locator('.site-header a[href="/#work"]').click();
  await page.locator('#work-88win .media').click();
  await expect(page).toHaveURL('/work/88win/');
  await expect(page.locator('html')).toHaveAttribute(
    'data-transition-pagereveal',
    'no',
  );
  await expect
    .poll(() =>
      page.evaluate(() => sessionStorage.getItem('transition-pageswap')),
    )
    .toBe('no');
  await expect(page.locator('[style*="view-transition-name"]')).toHaveCount(0);
});
