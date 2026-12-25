import { expect, test, type Page } from '@playwright/test';

const installTransitionProbe = async (page: Page) => {
  await page.addInitScript(() => {
    let sawWater = '';
    const recordWater = () => {
      const root = document.documentElement;
      if (!root) return;
      const value = root.getAttribute('data-water');
      if (value !== null) {
        sawWater = value || 'yes';
        root.dataset.transitionWater = sawWater;
      }
    };
    new MutationObserver(recordWater).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-water'],
    });
    const registerPageswap = () => {
      addEventListener('pageswap', (event) => {
        sessionStorage.setItem(
          'transition-pageswap',
          'viewTransition' in event && event.viewTransition ? 'yes' : 'no',
        );
        const named = [
          ...document.querySelectorAll(
            '[data-vt-media], [style*="view-transition-name"]',
          ),
        ]
          .filter(
            (element) =>
              getComputedStyle(element).viewTransitionName === 'case-media',
          )
          .map((element) => {
            const style = getComputedStyle(element);
            const rect = element.getBoundingClientRect();
            const visible =
              (typeof element.checkVisibility === 'function'
                ? element.checkVisibility({
                    opacityProperty: true,
                    visibilityProperty: true,
                  })
                : style.display !== 'none' &&
                  style.visibility === 'visible' &&
                  Number(style.opacity) > 0) &&
              rect.width > 0 &&
              rect.height > 0;
            return {
              inFan: Boolean(element.closest('work-fan')),
              visible,
            };
          });
        sessionStorage.setItem(
          'transition-pageswap-media',
          JSON.stringify(named),
        );
      });
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', registerPageswap, {
        once: true,
      });
    } else {
      registerPageswap();
    }
    addEventListener('pagereveal', (event) => {
      const root = document.documentElement;
      const current = root.getAttribute('data-water');
      sawWater = current !== null ? current || 'yes' : '';
      delete root.dataset.transitionWater;
      root.dataset.transitionPagereveal =
        'viewTransition' in event && event.viewTransition ? 'yes' : 'no';
      setTimeout(() => {
        recordWater();
        root.dataset.transitionWater = sawWater || 'no';
      }, 0);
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
  test.skip(
    testInfo.project.name !== 'chromium-desktop' &&
      !testInfo.tags.includes('@water-phone'),
    'Chromium-only.',
  );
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
  await expect(page.locator('#work-88win')).toHaveAttribute('data-standing');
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

test.describe('hero handover', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

  test('the tapped fan card supplies the shared image mid-handover', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await page.evaluate(() => {
      // Check a moment during a swipe without letting mandatory snapping move off it.
      document.documentElement.style.scrollSnapType = 'none';
      scrollTo({
        top: Math.ceil(0.5 * 1.15 * innerHeight),
        behavior: 'instant',
      });
    });
    await expect(page.locator('work-fan')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    await waitForTransitionEligibility(page);
    const hit = await page.waitForFunction(() => {
      const card = document.querySelector(
        '[data-fan-card][href="/work/hwa-fong/"]',
      )!;
      const { left, top, width, height } = card.getBoundingClientRect();
      const x = left + width / 2;
      const y = top + height / 2;
      return card.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
    });
    const { x, y } = (await hit.jsonValue())!;
    await page.touchscreen.tap(x, y);
    await expect(page).toHaveURL('/work/hwa-fong/');
    await expect(page.locator('html')).toHaveAttribute(
      'data-transition-pagereveal',
      'yes',
    );
    expect(
      await page.evaluate(() =>
        JSON.parse(sessionStorage.getItem('transition-pageswap-media')!),
      ),
    ).toEqual([{ inFan: true, visible: true }]);
    await expectNoNamedMedia(page);
  });
});

test('Back names only the matching Home card', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await waitForTransitionEligibility(page);
  await page.locator('.site-header a[href="/#work"]').click();
  await expect(page.locator('#work-88win')).toHaveAttribute('data-standing');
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

const waterWork = '#work-hwa-fong';
const waterCase = '/work/hwa-fong/';

async function pauseWater(page: Page) {
  await page.addInitScript(() => {
    addEventListener('pagereveal', (event) => {
      // The site's ready handler registers later in the same event.
      event.viewTransition?.ready.then(
        () => {
          queueMicrotask(() => {
            if (!document.documentElement.dataset.water) return;
            for (const animation of document.getAnimations()) {
              const effect = animation.effect as KeyframeEffect;
              if (!effect.pseudoElement?.startsWith('::view-transition-'))
                continue;
              animation.pause();
              animation.currentTime = Number(effect.getTiming().duration) / 2;
            }
          });
        },
        () => undefined,
      );
    });
  });
}

async function expectWaterFrame(
  page: Page,
  direction: 'drain' | 'rise',
  duration: number,
  colors: { water: string; canvas: string },
) {
  await expect(page.locator('html')).toHaveAttribute('data-water', direction);
  await waitForPausedWater(page);
  const animations = await page.evaluate(() =>
    document.getAnimations().flatMap((animation) => {
      const effect = animation.effect as KeyframeEffect;
      return effect.pseudoElement?.startsWith('::view-transition-')
        ? [
            {
              pseudo: effect.pseudoElement,
              duration: effect.getTiming().duration,
              time: animation.currentTime,
              state: animation.playState,
              keyframes: effect.getKeyframes().length,
            },
          ]
        : [];
    }),
  );
  expect(
    animations.filter(
      ({ pseudo }) =>
        pseudo.endsWith('(root)') &&
        !pseudo.startsWith('::view-transition-group'),
    ),
  ).toEqual([
    {
      pseudo: `::view-transition-${direction === 'drain' ? 'old' : 'new'}(root)`,
      duration,
      time: duration / 2,
      state: 'paused',
      keyframes: 33,
    },
  ]);
  expect(animations).toContainEqual(
    expect.objectContaining({
      pseudo: '::view-transition-group(case-media)',
      duration: 800,
      time: 400,
    }),
  );

  const shot = await page.screenshot({ scale: 'css' });
  const pixels = await page.evaluate(
    async ({ png, colors }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const rgba = (x: number, y: number) =>
        [...ctx.getImageData(x, y, 1, 1).data].join(',');
      const rightEdge = img.width - 4;
      const top = rgba(4, Math.round(img.height / 8));
      const bottom = rgba(4, img.height - 2);
      const rightBottom = rgba(rightEdge, img.height - 2);
      const tone = (color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        return rgba(0, 0);
      };
      const water = tone(colors.water);
      const background = tone(colors.canvas);
      const waveY = (x: number) => {
        const start = Math.floor(img.height * 0.4);
        const { data } = ctx.getImageData(
          x,
          start,
          1,
          Math.floor(img.height * 0.2),
        );
        for (let y = 0; y < data.length / 4; y++) {
          if (data.subarray(y * 4, y * 4 + 4).join(',') === water)
            return start + y;
        }
        return -1;
      };
      return {
        top,
        bottom,
        rightBottom,
        water,
        background,
        left: waveY(4),
        right: waveY(rightEdge),
      };
    },
    { png: shot.toString('base64'), colors },
  );
  expect(pixels.top).toBe(pixels.background);
  expect(pixels.bottom).toBe(pixels.water);
  expect(pixels.rightBottom).toBe(pixels.water);
  expect(pixels.left).toBeGreaterThan(0);
  expect(pixels.right).toBeGreaterThan(0);
  expect(pixels.left).not.toBe(pixels.right);
  return shot;
}

async function waitForPausedWater(page: Page) {
  await page.waitForFunction(() =>
    document.getAnimations().some((animation) => {
      const effect = animation.effect as KeyframeEffect;
      return (
        /::view-transition-(old|new)\(root\)/.test(
          effect.pseudoElement ?? '',
        ) && animation.playState === 'paused'
      );
    }),
  );
}

async function finishWater(page: Page) {
  await waitForPausedWater(page);
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      const effect = animation.effect as KeyframeEffect;
      if (effect.pseudoElement?.startsWith('::view-transition-'))
        animation.finish();
    }
  });
  await expect(page.locator('html')).not.toHaveAttribute('data-water');
  await expectNoNamedMedia(page);
}

for (const [width, height, duration] of [
  [1600, 900, 1100],
  [820, 1180, 1100],
  [390, 844, 900],
] as const) {
  test(
    `Work colour drains and rises at ${width} × ${height}`,
    { tag: width === 390 ? '@water-phone' : [] },
    async ({ page, browserName }, testInfo) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      if (browserName === 'webkit') {
        // Check the baseline cross-document transition before testing the wave.
        const probe = await page.context().newPage();
        await probe.setViewportSize({ width, height });
        await installTransitionProbe(probe);
        await probe.goto(waterCase);
        test.skip(
          !(await probe.evaluate(() => 'onpagereveal' in window)),
          'This WebKit lacks cross-document View Transitions.',
        );
        await waitForTransitionEligibility(probe);
        await probe.locator('.case-hero .back-link').click();
        await expect(probe).toHaveURL('/#work-hwa-fong');
        const root = probe.locator('html');
        await expect(root).toHaveAttribute(
          'data-transition-pagereveal',
          /^(yes|no)$/,
        );
        const supported =
          (await root.getAttribute('data-transition-pagereveal')) === 'yes';
        await probe.close();
        test.skip(
          !supported,
          'This WebKit lacks cross-document View Transitions.',
        );
      }
      await pauseWater(page);
      const pageErrors: string[] = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));
      await page.goto('/#work-hwa-fong');
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const work = page.locator(waterWork);
      if (width === 1600) await expect(work).toHaveAttribute('data-standing');
      else await expect(work).not.toHaveAttribute('inert');
      await waitForTransitionEligibility(page);
      const top = () =>
        work.evaluate((element) => element.getBoundingClientRect().top);
      await expect
        .poll(async () => Math.abs(await top()))
        .toBeLessThanOrEqual(1);
      const colors = await work.evaluate((element) => ({
        water: getComputedStyle(element).getPropertyValue('--stage-bg').trim(),
        canvas: getComputedStyle(document.documentElement).backgroundColor,
      }));
      const linkTop = await top();
      for (const back of [false, true]) {
        if (back) {
          // Start the traversal from an independent Home visit.
          await page.goto('/resume/');
          await page.goto('/#work-hwa-fong');
          await expect
            .poll(async () => Math.abs((await top()) - linkTop))
            .toBeLessThanOrEqual(1);
          if (width !== 1600)
            await page.evaluate(() =>
              scrollBy({ top: 32, behavior: 'instant' }),
            );
        }
        await waitForTransitionEligibility(page);
        const returnTop = back ? await top() : linkTop;
        await work.locator('.media').click();
        await expect(page).toHaveURL(waterCase);
        const drain = await expectWaterFrame(page, 'drain', duration, colors);
        await finishWater(page);
        await page.waitForLoadState('load');
        await waitForTransitionEligibility(page);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const showcase = page.locator('.hero-showcase');
        await showcase
          .locator('img')
          .evaluate((image: HTMLImageElement) => image.decode())
          .catch(() => undefined);
        await showcase.evaluate((element, canHideBackLink) => {
          const { top } = element.getBoundingClientRect();
          const want = Math.max(
            0,
            top - innerHeight + (canHideBackLink ? 240 : 120),
          );
          if (want === 0) return;
          if (canHideBackLink) {
            scrollBy({ top: want, behavior: 'instant' });
            return;
          }
          const headerBottom =
            document.querySelector('.site-header')?.getBoundingClientRect()
              .bottom ?? 0;
          const backTop =
            document
              .querySelector('.case-hero .back-link')
              ?.getBoundingClientRect().top ?? want;
          const maxClear = Math.max(0, backTop - headerBottom - 8);
          scrollBy({ top: Math.min(want, maxClear), behavior: 'instant' });
        }, back);
        await expect(showcase).toBeInViewport();
        await waitForTransitionEligibility(page);
        if (back) await page.evaluate(() => history.back());
        else await page.locator('.case-hero .back-link').click();
        await expect(page).toHaveURL('/#work-hwa-fong');
        const rise = await expectWaterFrame(page, 'rise', duration, colors);
        expect(Math.abs((await top()) - returnTop)).toBeLessThanOrEqual(1);
        await page.waitForLoadState('load');
        await waitForTransitionEligibility(page);
        await finishWater(page);
        await waitForTransitionEligibility(page);
        await expect
          .poll(async () => Math.abs((await top()) - returnTop))
          .toBeLessThanOrEqual(1);
        await expect(work.locator('.media')).toBeVisible();
        if (!back && width !== 820) {
          await testInfo.attach(`drain-${width}`, {
            body: drain,
            contentType: 'image/png',
          });
          await testInfo.attach(`rise-${width}`, {
            body: rise,
            contentType: 'image/png',
          });
        }
      }
      await work.locator('.media').click();
      await expect(page).toHaveURL(waterCase);
      await expect(page.locator('html')).toHaveAttribute('data-water', 'drain');
      await finishWater(page);
      await waitForTransitionEligibility(page);
      await page.locator('.next-project .back-link').click();
      await expect(page).toHaveURL('/#work-hwa-fong');
      await expect(page.locator('html')).toHaveAttribute('data-water', 'rise');
      await finishWater(page);
      await expect
        .poll(async () => Math.abs((await top()) - linkTop))
        .toBeLessThanOrEqual(1);
      expect(pageErrors).toEqual([]);
    },
  );
}

test('Fan, About, next project and resume retain their existing transitions', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const root = page.locator('html');
  async function expectDry(url: string) {
    await expect(page).toHaveURL(url);
    await expect(root).toHaveAttribute('data-transition-pagereveal', 'yes');
    await expectNoNamedMedia(page);
    await expect(root).toHaveAttribute('data-transition-water', 'no');
  }

  await page.goto('/');
  await expect(page.locator('.site-header')).toHaveAttribute(
    'data-stage-tone',
    '',
  );
  await waitForTransitionEligibility(page);
  await page.locator('[data-fan-card][href="/work/88win/"]').click();
  await expectDry('/work/88win/');
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(sessionStorage.getItem('transition-pageswap-media') ?? '[]'),
      ),
    )
    .toEqual([{ inFan: true, visible: true }]);
  await waitForTransitionEligibility(page);
  await page.locator(`.next-project a[href="${waterCase}"]`).click();
  await expectDry(waterCase);

  await page.goto('/#about');
  await expect(page.locator('#about')).toBeInViewport();
  await expect(page.locator('.site-header')).not.toHaveAttribute(
    'data-stage-tone',
  );
  await waitForTransitionEligibility(page);
  await page.evaluate((url) => location.assign(url), waterCase);
  await expectDry(waterCase);

  await page.goto('/');
  await expect(page.locator('.site-header')).toHaveAttribute(
    'data-stage-tone',
    '',
  );
  await waitForTransitionEligibility(page);
  await page.getByRole('link', { name: 'VIEW RESUME', exact: true }).click();
  await expectDry('/resume/');
});

test('Direct Home and case visits have no water or console errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const url of ['/', waterCase]) {
    await page.goto(url);
    await expect(page.locator('html')).toHaveAttribute(
      'data-transition-pagereveal',
      'no',
    );
    await expect(page.locator('html')).not.toHaveAttribute('data-water');
  }
  expect(errors).toEqual([]);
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
  await expect(page.locator('html')).toHaveAttribute(
    'data-transition-water',
    'no',
  );
});
