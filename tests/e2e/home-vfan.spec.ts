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

  test('cross-fades hero and featured window on scroll without runway or grow', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    expect(
      await page.locator('[class*="fan-morph"], [data-fan-morph]').count(),
    ).toBe(0);

    const layout = await page.locator('featured-reveal').evaluate((element) => {
      const frame = element.querySelector<HTMLElement>(
        '[data-featured-frame]',
      )!;
      const sticky = element.querySelector<HTMLElement>(
        '[data-featured-sticky]',
      )!;
      return {
        revealHeight: element.clientHeight,
        frameHeight: frame.clientHeight,
        stickyPosition: getComputedStyle(sticky).position,
      };
    });
    expect(layout.revealHeight).toBe(layout.frameHeight);
    expect(layout.stickyPosition).not.toBe('sticky');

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

    const readState = () =>
      page.evaluate(() => {
        const hero = document.querySelector<HTMLElement>('.hero')!;
        const mainCard = document.querySelector<HTMLElement>(
          '[data-fan-card][tabindex="0"]',
        )!;
        const featuredWindow = document.querySelector<HTMLElement>(
          '[data-featured-window]',
        )!;
        const stage = document.querySelector<HTMLElement>(
          '[data-featured-stage]',
        )!;
        return {
          main: Number(getComputedStyle(mainCard).opacity),
          heroOpacity: Number(getComputedStyle(hero).opacity),
          heroVisibility: getComputedStyle(hero).visibility,
          windowOpacity: Number(getComputedStyle(featuredWindow).opacity),
          clipPath: getComputedStyle(featuredWindow).clipPath,
          stageTransform: stage.style.transform,
        };
      });

    const at0 = await readState();
    expect(at0.main).toBe(1);
    expect(Math.abs(at0.heroOpacity - 1)).toBeLessThanOrEqual(0.02);
    expect(at0.heroVisibility).toBe('visible');
    expect(at0.windowOpacity).toBeLessThanOrEqual(0.02);
    expect(at0.clipPath).toBe('none');
    expect(at0.stageTransform).toBe('');

    await scrollToY(150);
    const at150 = await readState();
    expect(at150.main).toBe(1);
    expect(Math.abs(at150.heroOpacity - 0.5)).toBeLessThanOrEqual(0.05);
    expect(at150.heroVisibility).toBe('visible');
    expect(Math.abs(at150.windowOpacity - 0.5)).toBeLessThanOrEqual(0.05);
    expect(at150.clipPath).toBe('none');
    expect(at150.stageTransform).toBe('');

    for (const top of [300, 600]) {
      await scrollToY(top);
      const state = await readState();
      expect(state.main).toBe(1);
      expect(state.heroOpacity).toBe(0);
      expect(state.heroVisibility).toBe('hidden');
      expect(state.windowOpacity).toBe(1);
      expect(state.clipPath).toBe('none');
      expect(state.stageTransform).toBe('');
    }

    await scrollToY(0);
    const back0 = await readState();
    expect(back0.main).toBe(1);
    expect(Math.abs(back0.heroOpacity - 1)).toBeLessThanOrEqual(0.02);
    expect(back0.heroVisibility).toBe('visible');
    expect(back0.windowOpacity).toBeLessThanOrEqual(0.02);
    expect(back0.clipPath).toBe('none');
    expect(back0.stageTransform).toBe('');
  });

  test('keeps hero and featured window at opacity 1 under reduced motion', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.hero')).toHaveCSS('opacity', '1');
    await expect(page.locator('.hero')).toHaveCSS('visibility', 'visible');
    await expect(page.locator('[data-featured-window]')).toHaveCSS(
      'opacity',
      '1',
    );

    await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );

    await expect(page.locator('.hero')).toHaveCSS('opacity', '1');
    await expect(page.locator('.hero')).toHaveCSS('visibility', 'visible');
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
  await expect(page.locator('[data-featured-window]')).toHaveCSS(
    'opacity',
    '1',
  );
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
