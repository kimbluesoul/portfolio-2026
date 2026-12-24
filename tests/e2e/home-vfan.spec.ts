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
    await expect(page).toHaveURL(/\/work\/huifa\/$/);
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

  test('scrolls normally on phones without runway, grow, or fade', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    expect(
      await page.locator('[class*="fan-morph"], [data-fan-morph]').count(),
    ).toBe(0);

    const layout = await page.locator('#work-88win').evaluate((element) => ({
      height: element.clientHeight,
      position: getComputedStyle(element).position,
      pin: getComputedStyle(element.closest('.pin')!).position,
    }));
    expect(layout.height).toBe(844);
    expect(layout.position).toBe('static');
    expect(layout.pin).toBe('static');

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
        const cardWindow =
          document.querySelector<HTMLElement>('#work-88win .media')!;
        const stage = document.querySelector<HTMLElement>('#work-88win')!;
        return {
          heroOpacity: Number(getComputedStyle(hero).opacity),
          heroVisibility: getComputedStyle(hero).visibility,
          heroInlineOpacity: hero.style.opacity,
          heroInlineTransform: hero.style.transform,
          windowOpacity: Number(getComputedStyle(cardWindow).opacity),
          windowInlineOpacity: cardWindow.style.opacity,
          windowInlineTransform: cardWindow.style.transform,
          clipPath: getComputedStyle(cardWindow).clipPath,
          stageTransform: stage.style.transform,
        };
      });

    for (const top of [0, 150, 300, 600, 0]) {
      await scrollToY(top);
      const state = await readState();
      expect(state.heroOpacity).toBe(1);
      expect(state.heroVisibility).toBe('visible');
      expect(state.heroInlineOpacity).toBe('');
      expect(state.heroInlineTransform).toBe('');
      expect(state.windowOpacity).toBe(1);
      expect(state.windowInlineOpacity).toBe('');
      expect(state.windowInlineTransform).toBe('');
      expect(state.clipPath).toBe('none');
      expect(state.stageTransform).toBe('');
    }
  });
});

test('desktop shows one heading and only downloads desktop fan sources', async ({
  page,
}) => {
  await page.setViewportSize(desktop);
  const requests = new Set<string>();
  page.on('request', (request) => requests.add(request.url()));
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  const centre = fan(page).locator('[data-fan-card]').first();
  await expect(centre).toBeVisible();
  await expect(centre).toHaveAttribute('data-title', '01 — 88Win');
  await expect(page.locator('#work-88win .media')).toHaveCSS('opacity', '1');
  const phoneSources = await fan(page)
    .locator('source[media*="<"]')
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
  expect(phoneSources.length).toBeGreaterThan(0);
  expect(phoneSources.filter((url) => requests.has(url))).toEqual([]);
  const current = await centre
    .locator('img')
    .evaluate((img) => (img as HTMLImageElement).currentSrc);
  expect(current).toContain('fan-card');
  expect(requests.has(current)).toBe(true);
  const orbitOpacity = await page
    .locator('.ambient-ring-line')
    .first()
    .evaluate((line) => getComputedStyle(line).strokeOpacity);
  expect(orbitOpacity).toBe('0.14');
});

test.describe('portrait tablet fan', () => {
  const viewport = { width: 820, height: 1180 };
  test.use({ viewport, hasTouch: true });

  test.beforeEach(({ browserName }) => {
    test.skip(
      browserName !== 'chromium',
      'Portrait hero checks run in Chromium.',
    );
  });

  for (const [width, height] of [
    [744, 1133],
    [768, 1024],
    [820, 1180],
    [1024, 1366],
  ] as const) {
    test('hero fits ' + width + ' × ' + height, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const geometry = await page.locator('.hero').evaluate((hero) => {
        const box = (selector: string) =>
          document.querySelector(selector)!.getBoundingClientRect();
        const card = box('.fan-card');
        const cue = box('.fan-cue');
        const texts = [
          '.phone-intro',
          '.phone-display',
          '.phone-name',
          '.phone-focus',
        ].map(box);
        return {
          heroEnd: hero.getBoundingClientRect().bottom,
          left: [
            card,
            box('.fan-caption'),
            texts[0]!,
            texts[2]!,
            texts[3]!,
          ].map(({ left }) => left),
          displayLeft: texts[1]!.left,
          cueBottom: cue.bottom,
          overflow: document.documentElement.scrollWidth - innerWidth,
          gaps: [...texts, card].map(
            (current, index) =>
              current.top -
              (index ? texts[index - 1]!.bottom : box('.site-header').bottom),
          ),
        };
      });
      const heroHeight = Math.max(height, width * 1.25);
      expect(Math.abs(geometry.heroEnd - heroHeight)).toBeLessThanOrEqual(2);
      for (const left of geometry.left)
        expect(Math.abs(left - width * 0.05)).toBeLessThanOrEqual(2);
      expect(
        Math.abs(
          geometry.displayLeft - (width * 0.05 - (5 * heroHeight) / 1180),
        ),
      ).toBeLessThanOrEqual(2);
      expect(geometry.cueBottom).toBeLessThanOrEqual(height);
      expect(geometry.overflow).toBe(0);
      for (const gap of geometry.gaps) expect(gap).toBeGreaterThanOrEqual(0);
    });
  }

  test('hero geometry and large images at 820 × 1180', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const values = await page.locator('.hero').evaluate((hero) => {
      const box = (selector: string) =>
        hero.querySelector(selector)!.getBoundingClientRect();
      const css = (selector: string) =>
        getComputedStyle(hero.querySelector(selector)!);
      const size = (selector: string) => parseFloat(css(selector).fontSize);
      const card = box('.fan-card');
      const prev = box('.fan-arrow--prev');
      const next = box('.fan-arrow--next');
      const dot = box('[data-fan-dot]');
      const inactiveDot = box('[data-fan-dot]:not([data-active])');
      const cue = box('.fan-cue');
      return {
        introTop: box('.phone-intro').top,
        introSize: size('.phone-intro'),
        displayTop: box('.phone-display').top,
        displaySize: size('.phone-display'),
        nameTop: box('.phone-name').top,
        nameSize: size('.phone-name'),
        focusTop: box('.phone-focus').top,
        focusSize: size('.phone-focus'),
        cardTop: card.top,
        cardWidth: card.width,
        cardHeight: card.height,
        radius: parseFloat(css('.fan-card').borderRadius),
        captionGap: box('.fan-caption').top - card.bottom,
        captionTitle: size('[data-fan-title]'),
        captionLabel: size('[data-fan-label]'),
        captionInlineGap: parseFloat(css('.fan-caption').columnGap),
        prevGap: prev.top - card.bottom,
        nextGap: next.top - card.bottom,
        prevSize: prev.width,
        prevHeight: prev.height,
        nextSize: next.width,
        nextHeight: next.height,
        prevCentre: prev.left + prev.width / 2,
        nextCentre: next.left + next.width / 2,
        circle: box('.fan-arrow-circle').width,
        icon: box('.fan-arrow svg').width,
        dotCentre: dot.top + dot.height / 2 - (prev.top + prev.height / 2),
        dotHeight: dot.height,
        activeDotWidth: dot.width,
        inactiveDotWidth: inactiveDot.width,
        inactiveDotHeight: inactiveDot.height,
        dotGap: inactiveDot.left - dot.right,
        cueGap: cue.top - card.bottom,
        cueSize: size('.fan-cue'),
        cueCentre: cue.left + cue.width / 2,
      };
    });
    const expected = {
      introTop: 128,
      introSize: 70,
      displayTop: 202,
      displaySize: 118,
      nameTop: 352,
      nameSize: 34,
      focusTop: 408,
      focusSize: 21,
      cardTop: 480,
      cardWidth: 738,
      cardHeight: (738 * 768) / 1520,
      radius: 18,
      captionGap: 29,
      captionTitle: 32,
      captionLabel: 21,
      captionInlineGap: 16,
      prevGap: 99,
      nextGap: 99,
      prevSize: 64,
      prevHeight: 64,
      nextSize: 64,
      nextHeight: 64,
      prevCentre: 282,
      nextCentre: 538,
      circle: 56,
      icon: 22,
      dotCentre: 0,
      dotHeight: 9,
      activeDotWidth: 32,
      inactiveDotWidth: 9,
      inactiveDotHeight: 9,
      dotGap: 12,
      cueGap: 233,
      cueSize: 21,
      cueCentre: 410,
    };
    for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
      expect(Math.abs(values[key] - expected[key]), key).toBeLessThanOrEqual(2);
    }

    for (const selector of ['.fan-card:first-child', '#work-88win .media']) {
      const image = page.locator(selector + ' img');
      await image.evaluate(async (img: HTMLImageElement) => {
        img.loading = 'eager';
        await img.decode();
      });
      const picture = await image.evaluate(
        (img: HTMLImageElement) =>
          Array.from(img.parentElement!.querySelectorAll('source')).find(
            (source) =>
              (!source.media || matchMedia(source.media).matches) &&
              source.srcset.includes(new URL(img.currentSrc).pathname),
          )?.sizes,
      );
      expect(picture).toBe('90vw');
    }
  });

  test('CSS pose matches the module, with the phone swipe and arrows', async ({
    browser,
    page,
  }) => {
    const noScript = await browser.newPage({
      viewport,
      javaScriptEnabled: false,
    });
    try {
      await page.goto('/');
      await noScript.goto(page.url());
      await atIndex(page, 0);
      const initial = await pose(page);
      expect(initial).toEqual(await pose(noScript));
      const fanReachesViewportTop = () =>
        page.evaluate(() => {
          for (let x = 20; x < innerWidth; x += 20) {
            if (
              document
                .elementsFromPoint(x, 1)
                .some((element) => element.matches('.fan-card'))
            )
              return true;
          }
          return false;
        });
      expect(await fanReachesViewportTop()).toBe(true);
      for (const [index, [x, y]] of [
        [0, 0],
        [11, 256],
        [43, 469],
        [75, 682],
        [224, -735],
        [122, -452],
        [21, -170],
      ].entries()) {
        expect(
          Math.abs(initial[index]!.x - initial[0]!.x - x!),
        ).toBeLessThanOrEqual(2);
        expect(
          Math.abs(initial[index]!.y - initial[0]!.y - y!),
        ).toBeLessThanOrEqual(2);
      }
      await page.mouse.move(410, 665);
      await page.mouse.down();
      await page.mouse.move(470, 665);
      await expect(page.locator('work-fan')).toHaveAttribute('data-moving');
      expect(await fanReachesViewportTop()).toBe(true);
      await page.mouse.up();
      await atIndex(page, 1);
      await page.locator('.fan-arrow--next').tap();
      await atIndex(page, 2);
    } finally {
      await noScript.close();
    }
  });
});
