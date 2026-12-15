import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const phone = { width: 390, height: 844 };
const desktop = { width: 1920, height: 1080 };

function fan(page: Page) {
  return page.locator('work-fan');
}

async function atIndex(page: Page, index: number) {
  await expect(fan(page)).toHaveAttribute('data-index', String(index));
  await expect(fan(page)).not.toHaveAttribute('data-moving', '');
}

async function drag(
  page: Page,
  x: number,
  { hold = false, cancel = false } = {},
) {
  await page.mouse.move(195, 444);
  await page.mouse.down();
  await page.mouse.move(195 + x, 444);
  if (hold) await page.waitForTimeout(100);
  if (cancel) {
    await page.evaluate(() => {
      const stage = document.querySelector('.fan-cards')!;
      stage.dispatchEvent(
        new PointerEvent('pointercancel', { pointerId: 1, bubbles: true }),
      );
    });
  }
  await page.mouse.up();
}

function pose(page: Page) {
  return page.locator('[data-fan-card]').evaluateAll((cards) =>
    cards.map((card) => {
      const { x, y, width, height } = card.getBoundingClientRect();
      const { transform, opacity, zIndex } = getComputedStyle(card);
      return {
        x: Math.round((x + width / 2) * 10) / 10,
        y: Math.round((y + height / 2) * 10) / 10,
        transform,
        opacity,
        zIndex,
      };
    }),
  );
}

test.describe('390 phone fan', () => {
  test.use({ viewport: phone, hasTouch: true });

  test('drags at most one card and suppresses navigation, including on cancel', async ({
    page,
  }) => {
    await page.goto('/');
    await drag(page, -60);
    await atIndex(page, 6);
    await expect(page).toHaveURL(/\/$/);
    await drag(page, 60);
    await atIndex(page, 0);

    await drag(page, 20, { hold: true });
    await atIndex(page, 0);
    await drag(page, -300);
    await atIndex(page, 6);
    await drag(page, 70, { cancel: true });
    await atIndex(page, 6);
    await expect(page).toHaveURL(/\/$/);
  });

  test('taps a neighbour to select it and taps the main card to open its case', async ({
    page,
  }) => {
    await page.goto('/');
    await page.touchscreen.tap(195, 596);
    await atIndex(page, 1);
    await expect(page).toHaveURL(/\/$/);
    await expect(fan(page).locator('[data-fan-caption]')).toHaveAttribute(
      'href',
      '/work/hwa-fong/',
    );
    await page.touchscreen.tap(195, 444);
    await expect(page).toHaveURL(/\/work\/hwa-fong\/$/);
  });

  test('steps with prev and next arrows, keeps focus, and lowers mobile orbit line opacity', async ({
    page,
  }) => {
    await page.goto('/');
    const prev = fan(page).getByRole('button', { name: '上一件作品' });
    const next = fan(page).getByRole('button', { name: '下一件作品' });
    await expect(prev).toBeVisible();
    await expect(next).toBeVisible();
    await expect(prev).toBeEnabled();
    await expect(next).toBeEnabled();

    const prevBox = await prev.boundingBox();
    const nextBox = await next.boundingBox();
    expect(prevBox?.width).toBeCloseTo(44, 0);
    expect(prevBox?.height).toBeCloseTo(44, 0);
    expect(nextBox?.width).toBeCloseTo(44, 0);
    expect(nextBox?.height).toBeCloseTo(44, 0);
    expect(prevBox!.x + prevBox!.width / 2).toBeCloseTo(113, 0);
    expect(prevBox!.y + prevBox!.height / 2).toBeCloseTo(588, 0);
    expect(nextBox!.x + nextBox!.width / 2).toBeCloseTo(277, 0);
    expect(nextBox!.y + nextBox!.height / 2).toBeCloseTo(588, 0);

    await next.tap();
    await atIndex(page, 1);
    await prev.tap();
    await atIndex(page, 0);
    await prev.tap();
    await atIndex(page, 6);

    await next.focus();
    await page.keyboard.press('Enter');
    await atIndex(page, 0);
    await expect(next).toBeFocused();
    await expect(page).toHaveURL(/\/$/);

    const orbitOpacity = await page
      .locator('.ambient-ring-line')
      .first()
      .evaluate((line) => getComputedStyle(line).strokeOpacity);
    expect(orbitOpacity).toBe('0.08');
  });

  test('uses roving focus and native activation with reduced motion', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const main = fan(page).locator('[tabindex="0"]');
    await main.focus();
    await page.keyboard.press('ArrowRight');
    expect(await fan(page).getAttribute('data-index')).toBe('1');
    expect(await fan(page).getAttribute('data-moving')).toBeNull();
    await expect(main).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await atIndex(page, 0);
    await page.keyboard.press('ArrowLeft');
    await atIndex(page, 6);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/work\/jhanyu\/$/);
  });

  test('takes one step per horizontal wheel gesture', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Mobile WebKit does not support mouse.wheel.',
    );
    await page.goto('/');
    await page.mouse.move(195, 444);
    await page.mouse.wheel(60, 0);
    await page.mouse.wheel(60, 0);
    await page.mouse.wheel(60, 0);
    await atIndex(page, 6);
    await expect(page).toHaveURL(/\/$/);
  });

  test('handles a short, fast touch flick and leaves vertical touch scrolling native', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'Native synthetic touch gestures use Chromium CDP.',
    );
    const session = await page.context().newCDPSession(page);
    const sendTouch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      x?: number,
      y?: number,
      timestamp?: number,
    ) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x !== undefined && y !== undefined ? [{ x, y }] : [],
        ...(timestamp === undefined ? {} : { timestamp }),
      });
    await page.goto('/');
    const now = Date.now() / 1000;
    await sendTouch('touchStart', 195, 444, now);
    await sendTouch('touchMove', 219, 444, now + 0.015);
    await sendTouch('touchEnd', undefined, undefined, now + 0.03);
    await atIndex(page, 1);
    await expect(page).toHaveURL(/\/$/);

    await sendTouch('touchStart', 195, 444);
    await sendTouch('touchMove', 195, 404);
    await sendTouch('touchMove', 194, 284);
    await sendTouch('touchEnd');
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0);
    await atIndex(page, 1);
  });

  test('matches the server pose and exposes the seven links without JavaScript', async ({
    page,
    browser,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const initialCard = fan(page).locator('[tabindex="0"]');
    await initialCard.focus();
    await page.keyboard.press('ArrowRight');
    await atIndex(page, 1);
    await page.keyboard.press('ArrowLeft');
    await atIndex(page, 0);
    const readableType = await page.locator('.phone-focus').evaluate((line) => {
      const { x, y, width, height } = line.getBoundingClientRect();
      return line.contains(
        document.elementFromPoint(x + width * 0.75, y + height / 2),
      );
    });
    expect(readableType).toBe(true);
    const main = fan(page).locator('[data-fan-card]').first();
    const mainImage = main.locator('img');
    await expect
      .poll(() =>
        mainImage.evaluate(
          (img) =>
            img instanceof HTMLImageElement &&
            img.complete &&
            img.currentSrc.includes('fan-card'),
        ),
      )
      .toBe(true);
    expect(await mainImage.boundingBox()).toEqual(await main.boundingBox());
    const enhanced = await pose(page);
    const staticContext = await browser.newContext({
      viewport: phone,
      javaScriptEnabled: false,
    });
    try {
      const staticPage = await staticContext.newPage();
      await staticPage.goto(page.url());
      const initial = await pose(staticPage);
      expect(initial).toEqual(enhanced);
      expect(initial.map(({ x, y, opacity }) => [x, y, opacity])).toEqual([
        [195, 444, '1'],
        [200, 564, '0.08'],
        [215, 664, '0.03'],
        [230, 764, '0'],
        [300, 99, '0'],
        [252.2, 231.7, '0.03'],
        [205, 364, '0.1'],
      ]);
      const cards = fan(staticPage).getByRole('link');
      await expect(cards).toHaveCount(8);
      await expect(
        fan(staticPage).getByRole('group').getByRole('link'),
      ).toHaveCount(7);
      await expect(
        fan(staticPage).locator('[data-fan-card]').first(),
      ).toHaveAttribute('href', '/work/88win/');
      await expect(staticPage.getByRole('heading', { level: 1 })).toHaveCount(
        1,
      );
      await expect(fan(staticPage).getByRole('button')).toHaveCount(0);
    } finally {
      await staticContext.close();
    }
  });

  test('shows one heading and passes axe', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(
      'UI/UX designer, SYUAN CI',
    );
    const hero = await new AxeBuilder({ page }).include('.hero').analyze();
    expect(hero.violations).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.filter(
        ({ impact }) => impact === 'serious' || impact === 'critical',
      ),
    ).toEqual([]);
  });

  test('stays centred with no horizontal scroll at 360', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 844 });
    await page.goto('/');
    expect(
      (await fan(page).locator('[data-fan-card]').first().boundingBox())?.x,
    ).toBeCloseTo(30);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360);
  });

  test('morphs the main card (88Win) into the featured window on scroll and reverses back to scroll 0', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    const initialPose = await pose(page);
    const scrollToY = async (top: number) => {
      await page.evaluate(
        (y) => scrollTo({ top: y, behavior: 'instant' }),
        top,
      );
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
          }),
      );
    };

    const D = await page.locator('featured-reveal').evaluate((element) => {
      const sticky = element.querySelector<HTMLElement>(
        '[data-featured-sticky]',
      )!;
      const stickyTop = Number.parseFloat(getComputedStyle(sticky).top);
      const documentTop = element.getBoundingClientRect().top + scrollY;
      return Math.max(1, documentTop - stickyTop);
    });
    expect(D).toBeCloseTo(530, 0);

    await scrollToY(D / 2);
    const morph = page.locator('[data-fan-morph]');
    await expect(morph).toBeVisible();

    const mid = await page.evaluate(() => {
      const parseVisibleRect = (el: HTMLElement) => {
        const box = el.getBoundingClientRect();
        const clip = getComputedStyle(el).clipPath;
        const match = clip.match(/inset\(([^)]+)\)/);
        if (!match) {
          return {
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
          };
        }
        const raw = match[1]!
          .split(/\s+round\s+/)[0]!
          .trim()
          .split(/\s+/);
        const vals = raw.map((v) => Number.parseFloat(v));
        const top = vals[0] ?? 0;
        const right = vals[1] ?? top;
        const bottom = vals[2] ?? top;
        const left = vals[3] ?? right;
        return {
          left: box.left + left,
          top: box.top + top,
          width: box.width - left - right,
          height: box.height - top - bottom,
        };
      };

      const mainCard = document.querySelector<HTMLElement>(
        '[data-fan-card][tabindex="0"]',
      )!;
      const featuredWindow = document.querySelector<HTMLElement>(
        '[data-featured-window]',
      )!;
      const morphCard = document.querySelector<HTMLElement>(
        '[data-fan-morph-card]',
      )!;
      const startBox = mainCard.getBoundingClientRect();
      return {
        start: {
          left: startBox.left,
          top: startBox.top,
          width: startBox.width,
          height: startBox.height,
        },
        moving: parseVisibleRect(morphCard),
        end: parseVisibleRect(featuredWindow),
        mainOpacity: getComputedStyle(mainCard).opacity,
        windowOpacity: getComputedStyle(featuredWindow).opacity,
      };
    });

    expect(mid.mainOpacity).toBe('0');
    expect(mid.windowOpacity).toBe('0');
    expect(mid.moving.left).toBeLessThan(mid.start.left);
    expect(mid.moving.left).toBeGreaterThan(mid.end.left);
    expect(mid.moving.top).toBeGreaterThan(mid.start.top);
    expect(mid.moving.top).toBeLessThan(mid.end.top);
    expect(mid.moving.width).toBeGreaterThan(mid.start.width);
    expect(mid.moving.width).toBeLessThan(mid.end.width);
    expect(mid.moving.height).toBeGreaterThan(mid.start.height);
    expect(mid.moving.height).toBeLessThan(mid.end.height);

    // Fan input is ignored while scrollY > 0.1 D.
    await fan(page)
      .getByRole('button', { name: '下一件作品' })
      .click({ force: true });
    await expect(fan(page)).toHaveAttribute('data-index', '0');

    await scrollToY(D);
    await expect(morph).toBeHidden();
    const end = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('[data-featured-window]')!;
      const box = el.getBoundingClientRect();
      return {
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
        opacity: getComputedStyle(el).opacity,
      };
    });
    expect(end.opacity).toBe('1');
    expect(end.left).toBeCloseTo(0, 0);
    expect(end.width).toBeCloseTo(390, 0);
    expect(end.height).toBeCloseTo(387.8, 0);

    await scrollToY(0);
    await expect(morph).toBeHidden();
    await expect(page.locator('[data-featured-window]')).toHaveCSS(
      'opacity',
      '1',
    );
    expect(await pose(page)).toEqual(initialPose);
    await expect(page.locator('.hero')).toHaveCSS('opacity', '1');
    await expect(page.locator('.hero')).toHaveCSS('transform', 'none');
  });

  test('morphs another main work (DURO) with its fan image into the featured window', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    await fan(page).getByRole('button', { name: '下一件作品' }).tap();
    await atIndex(page, 1);

    const card0Src = await fan(page)
      .locator('[data-fan-card]')
      .nth(0)
      .locator('img')
      .evaluate((img: HTMLImageElement) => img.currentSrc);
    const card1Src = await fan(page)
      .locator('[data-fan-card]')
      .nth(1)
      .locator('img')
      .evaluate((img: HTMLImageElement) => img.currentSrc);
    expect(card1Src).toBeTruthy();
    expect(card1Src).not.toBe(card0Src);

    const D = await page.locator('featured-reveal').evaluate((element) => {
      const sticky = element.querySelector<HTMLElement>(
        '[data-featured-sticky]',
      )!;
      const stickyTop = Number.parseFloat(getComputedStyle(sticky).top);
      const documentTop = element.getBoundingClientRect().top + scrollY;
      return Math.max(1, documentTop - stickyTop);
    });

    await page.evaluate(
      (y) => scrollTo({ top: y, behavior: 'instant' }),
      D / 2,
    );
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );

    const morph = page.locator('[data-fan-morph]');
    await expect(morph).toBeVisible();
    await expect
      .poll(() =>
        page
          .locator('[data-fan-morph-fan]')
          .evaluate((img: HTMLImageElement) => img.currentSrc),
      )
      .toBe(card1Src);
    await expect(page.locator('[data-featured-window]')).toHaveCSS(
      'opacity',
      '0',
    );

    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), D);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
    await expect(morph).toBeHidden();
    await expect(page.locator('[data-featured-window]')).toHaveCSS(
      'opacity',
      '1',
    );
  });

  test('disables the scroll morph under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => scrollTo({ top: 265, behavior: 'instant' }));
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
    await expect(page.locator('[data-fan-morph]')).toBeHidden();
    await expect(fan(page).locator('[data-fan-card][tabindex="0"]')).toHaveCSS(
      'opacity',
      '1',
    );
    await expect(page.locator('[data-featured-window]')).toHaveCSS(
      'opacity',
      '1',
    );
  });
});

test('desktop shows one heading and never requests a fan image', async ({
  page,
}) => {
  await page.setViewportSize(desktop);
  const requests = new Set<string>();
  page.on('request', (request) => requests.add(request.url()));
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(fan(page)).toBeHidden();
  await expect(page.locator('[data-fan-morph]')).toBeHidden();
  await page.evaluate(() => scrollTo({ top: 400, behavior: 'instant' }));
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  await expect(page.locator('[data-fan-morph]')).toBeHidden();
  const fanSources = await fan(page)
    .locator('source')
    .evaluateAll((sources) =>
      sources.flatMap((source) =>
        (source.getAttribute('srcset') ?? '')
          .split(',')
          .map(
            (entry) =>
              new URL(entry.trim().split(/\s+/)[0]!, document.baseURI).href,
          ),
      ),
    );
  expect(fanSources.length).toBeGreaterThan(0);
  expect(fanSources.filter((url) => requests.has(url))).toEqual([]);
  expect([...requests].filter((url) => url.includes('fan-card'))).toEqual([]);
  const orbitOpacity = await page
    .locator('.ambient-ring-line')
    .first()
    .evaluate((line) => getComputedStyle(line).strokeOpacity);
  expect(orbitOpacity).toBe('0.14');
});
