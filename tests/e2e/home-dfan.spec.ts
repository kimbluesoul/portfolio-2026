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
      const requests = new Set<string>();
      page.on('request', (request) => requests.add(request.url()));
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
      expect(phoneImages.filter((url) => requests.has(url))).toEqual([]);
      const unit = width / 1920;
      const start = await fan(page);
      // Temporary review capture for the draft PR, removed after collection.
      for (const p of width === 1920 ? [0, 0.5, 1] : [0]) {
        await scroll(page, Math.round(p * 1100 * unit));
        await page.evaluate(async () => {
          await Promise.all(
            Array.from(document.images)
              .filter(
                (img) =>
                  img.getBoundingClientRect().top < innerHeight &&
                  img.getBoundingClientRect().bottom > 0,
              )
              .map((img) => img.decode().catch(() => {})),
          );
        });
        const screen = await page.screenshot({ type: 'jpeg', quality: 80 });
        for (let offset = 0; offset < screen.length; offset += 6000)
          console.log(
            'DFANPIC',
            width,
            p,
            offset,
            screen.subarray(offset, offset + 6000).toString('base64'),
          );
        const metrics = await page
          .locator(
            '.phone-intro,.phone-display,.phone-name,.phone-focus,.desktop-caption,.fan-arrow,.work-heading h2,.work-heading p,#work .media,#work .card-copy',
          )
          .evaluateAll((elements) =>
            elements.map((element) => {
              const { x, y, width, height } = element.getBoundingClientRect();
              return [element.className, x, y + scrollY, width, height];
            }),
          );
        console.log('DFANMETRIC', width, p, JSON.stringify({ metrics, start }));
      }
      if (width === 1920)
        console.log(
          'DFANNET',
          JSON.stringify([...requests].map((url) => new URL(url).pathname)),
        );
      await scroll(page, 0);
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
    await scroll(page, 550);
    await expect(page.locator('work-fan')).toHaveAttribute('inert', '');
    await expect(page.locator('.fan-card:focus, #work a:focus')).toHaveCount(0);
    await expect(page.locator('#work')).toHaveCSS('opacity', '0');
    near((await fan(page))[1]!, [
      (1330 + 368) / 2,
      (630 + 2686 - 550) / 2,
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
    await expect(page.locator('.phone-copy')).toHaveCSS('opacity', '0');
    await expect(page.locator('#work')).toHaveCSS('opacity', '1');
    await expect(page.locator('#work').getByRole('link')).toHaveCount(7);
    await expect(page.locator('work-fan').getByRole('link')).toHaveCount(0);
    const end = await fan(page);
    const cells = page.locator('#work .media');
    await expect(cells).toHaveCount(7);
    for (let i = 0; i < 7; i++) {
      const { x, y, width, height } = (await cells.nth(i).boundingBox())!;
      const left = i ? 96 + ((i - 1) % 3) * 592 : 96;
      const top = i ? 1416 + Math.floor((i - 1) / 3) * 612 : 400;
      near([x, y], [left, top]);
      near([width, height], i ? [544, 340] : [1728, 720]);
      near(end[i]!, [x + width / 2, y + height / 2, 0, 0]);
      expect(await page.locator('#work a').nth(i).getAttribute('href')).toBe(
        await page.locator('[data-fan-card]').nth(i).getAttribute('href'),
      );
    }
    await scroll(page, 0);
    expect(await fan(page)).toEqual(start);
    await expect(page.locator('[data-fan-card]').nth(1)).toBeFocused();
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
        await scroll(page, 1100);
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
