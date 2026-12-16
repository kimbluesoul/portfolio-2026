import { expect, test, type Page } from '@playwright/test';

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

// getBoundingClientRect includes the clipped part of a transformed card.
async function expectLanding(page: Page) {
  const results = await page.locator('[data-fan-card]').evaluateAll((cards) =>
    cards.map((card) => {
      const link = document.querySelector(
        `#work a[href="${card.getAttribute('href')}"]`,
      )!;
      const target = link
        .querySelector('[data-vt-media]')!
        .getBoundingClientRect();
      const rect = card.getBoundingClientRect();
      const style = getComputedStyle(card);
      const matrix = new DOMMatrix(style.transform);
      const inset = style.clipPath.match(/^inset\(([^)]*?)(?: round |\))/)![1]!;
      const [top = 0, right = top, bottom = top, left = right] = inset
        .split(' ')
        .map(Number.parseFloat);
      return {
        href: link.getAttribute('href'),
        actual: [
          rect.left + left * matrix.a,
          rect.top + top * matrix.d,
          rect.right - right * matrix.a,
          rect.bottom - bottom * matrix.d,
        ],
        expected: [target.left, target.top, target.right, target.bottom],
        crop: [top, right, bottom, left],
        transform: [matrix.a, matrix.b, matrix.c, matrix.d],
        opacity: style.opacity,
      };
    }),
  );
  expect(results).toHaveLength(7);
  for (const { href, actual, expected, crop, transform, opacity } of results) {
    expect(opacity).toBe('0');
    expect(transform).toEqual([transform[0], 0, 0, transform[0]]);
    expect(crop[0]).toBe(0);
    expect(crop[1]).toBe(crop[3]);
    expect(Math.min(crop[1]!, crop[2]!)).toBeLessThan(0.01);
    actual.forEach((edge, i) =>
      expect(Math.abs(edge - expected[i]!), String(href)).toBeLessThanOrEqual(
        2,
      ),
    );
  }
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
      await expect(page.locator('work-fan')).toHaveAttribute('data-morph', '');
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
      const background = page.locator('#work img.composite-background');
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
      const centre = (await page
        .locator('[data-fan-card]')
        .first()
        .boundingBox())!;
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
      await expect(page.locator('work-fan')).toHaveAttribute(
        'data-index',
        String(index),
      );
      await expect(page.locator('work-fan')).not.toHaveAttribute(
        'data-moving',
        '',
      );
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
    await expect(caption).toHaveText('07 — JHANYU');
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

  test('one horizontal gesture, reversible handover and site-ordered cells', async ({
    page,
  }) => {
    await page.goto('/');
    const stage = page.locator('.fan-cards');
    for (const deltaX of [90, 50, 20])
      await stage.dispatchEvent('wheel', { deltaX, deltaY: 1 });
    await expect(page.locator('work-fan')).toHaveAttribute('data-index', '1');
    await expect(page.locator('work-fan')).not.toHaveAttribute(
      'data-moving',
      '',
    );
    const start = await fan(page);
    await page.locator('[data-fan-card]').nth(1).focus();
    const works = page.locator('work-fan, #work').getByRole('link');
    await expect(works).toHaveCount(7);
    await scroll(page, 550);
    await expect(works).toHaveCount(7);
    await expect(page.locator('work-fan')).toHaveAttribute('inert', '');
    await expect(page.locator('.fan-card:focus, #work a:focus')).toHaveCount(0);
    await expect(page.locator('#work')).toHaveCSS('opacity', '0');
    const duro = (await page.locator('#work .media').nth(1).boundingBox())!;
    const scaledHeight = Math.max((duro.width * 384) / 760, duro.height);
    const trim = (scaledHeight - duro.height) / scaledHeight;
    const moving = (await page
      .locator('[data-fan-card]')
      .nth(1)
      .boundingBox())!;
    near((await fan(page))[1]!, [
      (1330 + duro.x + duro.width / 2) / 2,
      (630 + duro.y + duro.height / 2) / 2 + (moving.height * trim) / 4,
      0,
      1,
    ]);
    await scroll(page, 990);
    await expect(page.locator('#work')).toHaveCSS('opacity', '0.5');
    expect(
      await page
        .locator('#work video')
        .evaluateAll((videos) =>
          videos.every((video) => (video as HTMLVideoElement).paused),
        ),
    ).toBe(true);
    await scroll(page, 1100);
    await expect(works).toHaveCount(7);
    await expect(page.locator('.phone-copy')).toHaveCSS('opacity', '0');
    await expect(page.locator('#work')).toHaveCSS('opacity', '1');
    await expect(page.locator('#work').getByRole('link')).toHaveCount(7);
    await expect(page.locator('work-fan').getByRole('link')).toHaveCount(0);
    const cells = page.locator('#work .media');
    await expect(cells).toHaveCount(7);
    const featured = (await cells.first().boundingBox())!;
    near([featured.width, featured.height], [1728, 500]);
    const left = (await cells.nth(1).boundingBox())!;
    const right = (await cells.nth(2).boundingBox())!;
    near([left.y, left.width], [right.y, right.width]);
    expect(right.x).toBeGreaterThan(left.x + left.width);
    expect((await cells.nth(3).boundingBox())!.y).toBeGreaterThan(
      left.y + left.height,
    );
    for (let i = 0; i < 7; i++) {
      expect(await page.locator('#work a').nth(i).getAttribute('href')).toBe(
        await page.locator('[data-fan-card]').nth(i).getAttribute('href'),
      );
    }
    await scroll(page, 0);
    expect(await fan(page)).toEqual(start);
    await expect(page.locator('[data-fan-card]').nth(1)).toBeFocused();
  });

  test('each clipped card lands on its own media box, including after resize', async ({
    page,
  }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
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
      await scroll(page, Math.ceil((1100 * width) / 1920));
      await expect(page.locator('#work')).toHaveCSS('opacity', '1');
      await expectLanding(page);
    }
    const link = page.locator('#work a').first();
    await link.hover();
    await expect(link).not.toHaveCSS('transform', 'none');
    await expect(link.locator('.media-composite')).not.toHaveCSS(
      'transform',
      'none',
    );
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
    await expect(page.locator('work-fan')).not.toHaveAttribute(
      'data-morph',
      '',
    );
    await expect(page.locator('.desktop-caption')).toBeHidden();
    await expect(page.locator('.fan-dots')).toBeVisible();
    near((await fan(page))[0]!, [195, 444, 0, 1]);
    await scroll(page, 200);
    near((await fan(page))[0]!, [195, 244, 0, 1]);
    await expect(page.locator('#work')).not.toHaveAttribute('inert', '');
    expect(
      await page
        .locator('.project-grid')
        .evaluate(
          (grid) =>
            getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        ),
    ).toBe(1);
  });
});
