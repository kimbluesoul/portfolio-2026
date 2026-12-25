import { expect, test, type Locator, type Page } from '@playwright/test';

const poses = [
  [1330, 630, 0, 1],
  [1360, 880, -13, 1],
  [1420, 1130, -26, 1],
  [1510, 1390, -39, 0],
  [1520, -130, 39, 0],
  [1430, 130, 26, 1],
  [1370, 380, 13, 1],
] as const;

async function fan(page: Page) {
  return page.locator('[data-fan-card]').evaluateAll((cards) =>
    cards.map((card) => {
      const box = card.getBoundingClientRect();
      const style = getComputedStyle(card);
      const matrix = new DOMMatrix(style.transform);
      return [
        box.x + box.width / 2,
        box.y + box.height / 2,
        (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI,
        Number(style.opacity),
      ];
    }),
  );
}

async function tilt(card: Locator) {
  return card.evaluate((element) => {
    const matrix = new DOMMatrix(getComputedStyle(element).transform);
    const degrees = 180 / Math.PI;
    return {
      x: Math.atan2(matrix.m23, Math.hypot(matrix.m13, matrix.m33)) * degrees,
      y: Math.atan2(-matrix.m13, matrix.m33) * degrees,
    };
  });
}

async function scroll(page: Page, top: number) {
  await page.evaluate(async (y) => {
    scrollTo({ top: y, behavior: 'instant' });
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
  }, top);
}

function near(actual: number[], expected: readonly number[]) {
  expected.forEach((value, i) =>
    expect(Math.abs(value - actual[i]!)).toBeLessThanOrEqual(i < 2 ? 2 : 0.01),
  );
}

test.describe('desktop work fan', () => {
  test.use({
    viewport: { width: 1920, height: 1080 },
    reducedMotion: 'no-preference',
  });
  test.beforeEach(({ browserName }, info) => {
    test.skip(
      browserName !== 'chromium' || info.project.name !== 'chromium-desktop',
      'Desktop geometry in Chromium.',
    );
  });

  for (const [width, height] of [
    [1920, 1080],
    [1280, 800],
    [1180, 820],
    [1024, 768],
  ] as const) {
    test(`initial pose, navigation and image selection at ${width}`, async ({
      page,
    }) => {
      const requests: string[] = [];
      page.on('request', (request) => requests.push(request.url()));
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('work-stage .pin')).toHaveCSS(
        'position',
        'sticky',
      );
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('.desktop-caption')).toHaveText('01 — 88Win');
      await expect(page.locator('img[fetchpriority="high"]')).toHaveCount(1);
      const phoneImages = await page
        .locator('.fan-card source[media*="<"]')
        .evaluateAll((sources) =>
          sources.flatMap((source) =>
            (source as HTMLSourceElement).srcset
              .split(',')
              .map(
                (item) =>
                  new URL(item.trim().split(' ')[0]!, location.href).href,
              ),
          ),
        );
      expect(phoneImages.length).toBeGreaterThan(0);
      const desktopSources = await page
        .locator('.fan-card source[media*=">"]')
        .evaluateAll((sources) =>
          sources.map((source) =>
            (source as HTMLSourceElement).srcset
              .split(',')
              .map((item) => item.trim().split(' ').at(-1)),
          ),
        );
      expect(desktopSources.length).toBeGreaterThanOrEqual(7);
      for (const widths of desktopSources)
        expect(widths).toEqual(['760w', '1520w']);
      const background = page.locator('#work-88win .media img');
      await expect(background).toHaveAttribute('loading', 'lazy');
      await expect(background).toHaveAttribute('decoding', 'async');
      await expect(
        page.locator('.fan-card').first().locator('img'),
      ).toHaveAttribute('fetchpriority', 'high');
      expect(phoneImages.filter((url) => requests.includes(url))).toEqual([]);
      const fanRequests = requests.filter((url) => url.includes('fan-card'));
      expect(fanRequests.length).toBeGreaterThan(0);
      expect(fanRequests.every((url) => url.includes('fan-card-desktop'))).toBe(
        true,
      );
      expect(new Set(fanRequests).size).toBe(fanRequests.length);
      if (width === 1920) {
        console.info(
          'home-dfan 1920 requests',
          JSON.stringify(requests.map((url) => new URL(url).pathname)),
        );
      }
      const unit = width / 1920;
      const centreCard = page.locator('[data-fan-card]').first();
      await page.mouse.move(width / 2, height / 2);
      await expect(centreCard).toHaveCSS('transform', /^matrix\(/);
      const start = await fan(page);
      poses.forEach(([x, y, r, o], i) =>
        near(start[i]!, [x * unit, y * unit, r, o]),
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const nav = await page.locator('.site-header').boundingBox();
      const intro = await page.locator('.phone-intro').boundingBox();
      expect(intro!.y).toBeGreaterThan(nav!.y + nav!.height);
      const centre = (await centreCard.boundingBox())!;
      near([centre.width, centre.height], [760 * unit, 384 * unit]);
      near([intro!.x, intro!.y], [96 * unit, 260 * unit]);
      for (const [selector, x, y] of [
        ['.desktop-caption', 96, 696],
        ['.fan-arrow--prev', 398, 689],
        ['.fan-arrow--next', 466, 689],
      ] as const) {
        const box = (await page.locator(selector).boundingBox())!;
        near([box.x, box.y], [x * unit, y * unit]);
      }
      expect(
        await page.evaluate(
          (scale) =>
            document
              .elementFromPoint(1330 * scale, 780 * scale)
              ?.closest('[data-fan-card]')
              ?.getAttribute('data-title'),
          unit,
        ),
      ).toBe('02 — DURO');
    });
  }

  test('steps, wraps, tabs and opens just the centred work', async ({
    page,
  }) => {
    await page.goto('/');
    const cards = page.locator('[data-fan-card]');
    const caption = page.locator('.desktop-caption');
    const next = page.getByRole('button', { name: '下一件作品' });
    const prev = page.getByRole('button', { name: '上一件作品' });
    const settled = async (index: number) => {
      await page.mouse.move(960, 540);
      await expect(page.locator('work-fan')).toHaveAttribute(
        'data-index',
        String(index),
      );
      await expect(page.locator('work-fan')).not.toHaveAttribute(
        'data-moving',
        '',
      );
      await expect(cards.nth(index)).toHaveCSS('transform', /^matrix\(/);
      near((await fan(page))[index]!, poses[0]);
      await expect(caption).toHaveText(
        (await cards.nth(index).getAttribute('data-title'))!,
      );
    };
    await cards.first().focus();
    await page.keyboard.press('Tab');
    await expect(prev).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(next).toBeFocused();
    await next.click();
    await settled(1);
    await expect(caption).toHaveText('02 — DURO');
    await prev.click();
    await settled(0);
    await prev.click();
    await settled(6);
    await expect(caption).toHaveText('07 — HUIFA');
    await cards.last().press('ArrowRight');
    await settled(0);
    await expect(cards.first()).toBeFocused();
    await page.mouse.click(1370, 310);
    await settled(6);
    await expect(page).toHaveURL(/\/$/);
    const href = await cards.last().getAttribute('href');
    await page.mouse.click(1330, 540);
    await expect(page).toHaveURL(new URL(href!, page.url()).href);
  });

  test('only the centre card follows the window pointer and carries tilt through a step', async ({
    page,
  }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const cards = page.locator('[data-fan-card]');
    const first = cards.first();
    const stationary = () =>
      page
        .locator(
          '[data-fan-card]:not(:first-child), .phone-copy, .desktop-caption, [data-fan-step]',
        )
        .evaluateAll((elements) =>
          elements.map((element) => {
            const { transform, opacity } = getComputedStyle(element);
            return {
              box: element.getBoundingClientRect().toJSON(),
              transform,
              opacity,
            };
          }),
        );
    const start = await stationary();
    for (const [edge, x, expected] of [
      ['left', 0, -9],
      ['right', 1919, 8.99],
    ] as const) {
      await page.mouse.move(x, 0);
      await expect
        .poll(async () => (await tilt(first)).y)
        .toBeCloseTo(expected, 2);
      const angle = await tilt(first);
      expect(angle.x).toBeCloseTo(7, 1);
      expect(await stationary()).toEqual(start);
      console.info(
        `home-dfan ${edge} edge tilt (degrees)`,
        JSON.stringify(angle),
      );
    }
    await first.press('ArrowRight');
    await expect(page.locator('work-fan')).toHaveAttribute('data-index', '1');
    await expect(page.locator('work-fan')).not.toHaveAttribute(
      'data-moving',
      '',
    );
    await expect(page.locator('.desktop-caption')).toHaveText(
      (await cards.nth(1).getAttribute('data-title'))!,
    );
    const duro = await tilt(cards.nth(1));
    expect(duro.x).toBeCloseTo(7, 1);
    expect(duro.y).toBeCloseTo(9, 1);
    const previous = await tilt(first);
    expect(previous.x).toBe(0);
    expect(Math.abs(previous.y)).toBe(0);
  });

  test('the tilted 88Win card matches the stage at the handover', async ({
    page,
  }) => {
    await page.goto('/');
    const hero = page.locator('.phone-hero');
    const fanCard = page.locator('[data-fan-card]').first();
    const stageCard = page.locator('#work-88win .media');
    const edges = (card: Locator) =>
      card.evaluate((element) => {
        const { left, top, right, bottom } = element.getBoundingClientRect();
        return [left, top, right, bottom];
      });
    await page.mouse.move(1890, 60);
    await expect.poll(async () => (await tilt(fanCard)).y).toBeCloseTo(8.72, 1);
    await scroll(page, Math.floor(1080 * 1.15 * 0.94));
    await expect
      .poll(() =>
        hero.evaluate((element) =>
          Number(
            (element as HTMLElement).style.getPropertyValue('--hero-opacity'),
          ),
        ),
      )
      .toBeLessThan(0.000001);
    await expect(fanCard).toBeVisible();
    await expect(stageCard).toBeHidden();
    const before = await edges(fanCard);
    await scroll(page, Math.ceil(1080 * 1.15) + 1);
    await expect(fanCard).toBeHidden();
    await expect(stageCard).toBeVisible();
    const after = await edges(stageCard);
    const differences = before.map((edge, i) => Math.abs(edge - after[i]!));
    for (const difference of differences)
      expect(difference).toBeLessThanOrEqual(2);
    console.info(
      'home-dfan tilted handover (left/top/right/bottom CSS px)',
      JSON.stringify(differences),
    );
  });

  test('one horizontal gesture, reversible handover and site-ordered cells', async ({
    page,
  }) => {
    await page.goto('/');
    const stage = page.locator('.fan-cards');
    const duro = page.locator('[data-fan-card]').nth(1);
    for (const deltaX of [90, 50, 20])
      await stage.dispatchEvent('wheel', { deltaX, deltaY: 1 });
    await expect(page.locator('work-fan')).toHaveAttribute('data-index', '1');
    await expect(page.locator('work-fan')).not.toHaveAttribute(
      'data-moving',
      '',
    );
    await page.mouse.move(960, 540);
    await expect(duro).toHaveCSS('transform', /^matrix\(/);
    const start = await fan(page);
    await page.locator('[data-fan-card]').nth(1).focus();
    await scroll(page, 646);
    const exitingFan = page.locator('work-fan[aria-hidden="true"]');
    await expect(exitingFan).toBeAttached();
    await expect(
      exitingFan.locator(
        'a:visible:not([tabindex="-1"]), button:visible:enabled',
      ),
    ).toHaveCount(0);
    await expect(exitingFan.getByRole('link')).toHaveCount(0);
    await exitingFan.locator('.fan-arrow--next').dispatchEvent('click');
    await expect(exitingFan).toHaveAttribute('data-index', '1');
    await expect(exitingFan).not.toHaveAttribute('data-moving', '');
    await expect(page.locator('.fan-card:focus, #work a:focus')).toHaveCount(0);
    await expect(page.locator('#work-88win .panel')).toHaveCSS(
      'clip-path',
      /^path/,
    );
    await expect(page.locator('#work article[data-standing]')).toHaveCount(0);
    expect(
      await page
        .locator('#work video')
        .evaluateAll((nodes) =>
          nodes.every((v) => (v as HTMLVideoElement).paused),
        ),
    ).toBe(true);
    await scroll(page, 1453);
    await expect(page.locator('#work article[data-standing]')).toHaveId(
      'work-88win',
    );
    await expect(page.locator('work-fan').getByRole('link')).toHaveCount(0);
    await expect(page.locator('#work article').getByRole('link')).toHaveCount(
      1,
    );
    await expect(page.locator('#work nav').getByRole('link')).toHaveCount(7);
    for (let i = 0; i < 7; i++)
      expect(
        await page.locator('#work article a').nth(i).getAttribute('href'),
      ).toBe(await page.locator('[data-fan-card]').nth(i).getAttribute('href'));
    await scroll(page, 0);
    await expect(page.locator('work-fan')).not.toHaveAttribute('aria-hidden');
    await page.mouse.move(960, 540);
    await expect(duro).toHaveCSS('transform', /^matrix\(/);
    expect(await fan(page)).toEqual(start);
  });

  test('the first fan card lands exactly on its stage media after a resize', async ({
    page,
  }) => {
    await page.goto('/');
    await page
      .locator('.fan-cards')
      .dispatchEvent('wheel', { deltaX: 90, deltaY: 0 });
    await expect(page.locator('work-fan')).toHaveAttribute('data-index', '1');
    await expect(page.locator('work-fan')).not.toHaveAttribute(
      'data-moving',
      '',
    );
    for (const [width, height] of [
      [1920, 1080],
      [1280, 800],
      [1024, 768],
    ] as const) {
      await page.setViewportSize({ width, height });
      await scroll(page, Math.round(height * 1.15 * 1.17));
      await expect(page.locator('#work article[data-standing]')).toHaveId(
        'work-88win',
      );
      const boxes = await page.evaluate(() =>
        ['[data-fan-card]', '#work-88win .media'].map((sel) => {
          const { left, top, right, bottom } = document
            .querySelector(sel)!
            .getBoundingClientRect();
          return [left, top, right, bottom];
        }),
      );
      boxes[0]!.forEach((edge, k) =>
        expect(Math.abs(edge - boxes[1]![k]!)).toBeLessThanOrEqual(2),
      );
      await expect(page.locator('[data-fan-card]').first()).toBeHidden();
      await expect(page.locator('#work-88win .media')).toBeVisible();
    }
  });

  for (const javaScriptEnabled of [true, false]) {
    test.describe(javaScriptEnabled ? 'reduced motion' : 'CSS fallback', () => {
      test.use({
        javaScriptEnabled,
        reducedMotion: javaScriptEnabled ? 'reduce' : 'no-preference',
      });
      test('static list, seven destinations and a scrolling hero', async ({
        page,
      }) => {
        await page.goto('/');
        const cards = page.locator('[data-fan-card]');
        const start = await fan(page);
        poses.forEach((pose, i) => near(start[i]!, pose));
        const next = page.getByRole('button', { name: '下一件作品' });
        if (javaScriptEnabled) {
          await page.mouse.move(1919, 0);
          await scroll(page, 0);
          expect(await fan(page)).toEqual(start);
          for (const card of await cards.all())
            await expect(card).toHaveCSS('transform', /^matrix\(/);
          await next.click();
          near((await fan(page))[1]!, poses[0]);
          await expect(page.locator('.desktop-caption')).toHaveText(
            '02 — DURO',
          );
        } else await expect(next).toHaveCount(0);
        const links = page.locator('#work').getByRole('link');
        await expect(links).toHaveCount(7);
        for (let i = 0; i < 7; i++) {
          await expect(links.nth(i)).toHaveAttribute(
            'href',
            (await cards.nth(i).getAttribute('href'))!,
          );
        }
        // A static page has no animation frame to wait for with JS off.
        await page.evaluate(() => {
          scrollTo({ top: 1100, behavior: 'instant' });
        });
        near((await fan(page))[javaScriptEnabled ? 1 : 0]!, [1330, -470, 0, 1]);
        await expect(page.locator('#work')).toHaveCSS('opacity', '1');
      });
    });
  }

  test('390 keeps the phone pose and single-column list', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('work-stage .pin')).toHaveCSS(
      'position',
      'static',
    );
    await expect(page.locator('.desktop-caption')).toBeHidden();
    await expect(page.locator('.fan-dots')).toBeVisible();
    near((await fan(page))[0]!, [195, 444, 0, 1]);
    await scroll(page, 200);
    near((await fan(page))[0]!, [195, 244, 0, 1]);
    await expect(page.locator('#work')).not.toHaveAttribute('inert', '');
    const blocks = await page
      .locator('#work article')
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect().top),
      );
    expect(blocks).toEqual([644, 1488, 2332, 3176, 4020, 4864, 5708]);
  });
});
