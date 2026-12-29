import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const slugs = ['88win', 'hwa-fong', 'fitzone', 'sss', 'amd', 'jhanyu', 'huifa'];

async function simulateToolbar(page: Page, height: number) {
  // Load the fixture as a same-origin stylesheet under the site's CSP.
  await page.route('**/toolbar-simulation.css', (route) =>
    route.fulfill({
      contentType: 'text/css',
      body: `@media (height: ${height}px) { html:has(work-stage) { --stage-layout-height: calc(100vh - 74px); } }`,
    }),
  );
  await page.addStyleTag({ url: '/toolbar-simulation.css' });
}

async function edgePixels(page: Page, fills: string[], row?: number) {
  const png = await page.screenshot({ scale: 'css' });
  return page.evaluate(
    async ({ image, fills, row }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${image}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = 1;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, -(row ?? img.height - 1));
      // The moving cards can cross the bottom row in the middle of the stage.
      const edges = [0, img.width - 8].map(
        (x) => ctx.getImageData(x, 0, 8, 1).data,
      );
      const colors = fills.map((fill) => {
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data];
      });
      return edges.flatMap((edge) =>
        Array.from({ length: edge.length / 4 }, (_, i) =>
          colors.some((color) =>
            color.every((channel, j) => channel === edge[4 * i + j]),
          ),
        ),
      );
    },
    { image: png.toString('base64'), fills, row },
  );
}

test.describe('iPad with a larger paint viewport', () => {
  test.use({
    deviceScaleFactor: 1,
    hasTouch: true,
    reducedMotion: 'no-preference',
  });

  test('toolbar collapse preserves DURO geometry and paints the full stage through About', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1180, height: 746 });
    await page.goto('/#work-hwa-fong');
    await page.evaluate(() => document.fonts.ready);
    const active = page.locator('#work article[data-standing]');
    const panel = active.locator('.panel');
    const header = page.locator('.site-header');
    const about = page.locator('.about-reveal');
    const wave = page.locator('.about-wave');
    const duroGeometry = () =>
      active.evaluate((article) => {
        const elements = [
          ...article.querySelectorAll(
            '.media, h2, .name, .description, .action',
          ),
          document.querySelector('#work nav')!,
        ];
        return elements.flatMap((element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          return [x, y, width, height];
        });
      });
    await expect(active).toHaveId('work-hwa-fong');
    const before = await duroGeometry();
    const start = await page.evaluate(() => scrollY);
    // Apply the override on the same resize that expands the visible viewport.
    await simulateToolbar(page, 820);
    await page.setViewportSize({ width: 1180, height: 820 });
    await expect(active).toHaveId('work-hwa-fong');
    await expect(panel).toHaveCSS('height', '820px');
    expect(await page.evaluate(() => scrollY)).toBe(start);
    const after = await duroGeometry();
    const maxGeometryDelta = Math.max(
      ...after.map((n, i) => Math.abs(n - before[i]!)),
    );
    expect(maxGeometryDelta).toBeLessThanOrEqual(1);

    const step = 746 * 1.15;
    const scroll = (top: number) =>
      page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), top);
    const panelBottoms = [];
    for (const [i, id] of slugs.entries()) {
      await scroll((i + 1.17) * step);
      await expect(active).toHaveId(`work-${id}`);
      const bottom = await panel.evaluate(
        (element) => element.getBoundingClientRect().bottom,
      );
      expect(Math.abs(bottom - 820), id).toBeLessThanOrEqual(1);
      panelBottoms.push(bottom);
    }

    // Check moments during a swipe without letting mandatory snapping move off them.
    await page.evaluate(() => {
      document.documentElement.style.scrollSnapType = 'none';
    });
    await scroll(1.67 * step);
    const incoming = page.locator('#work-hwa-fong .panel');
    await expect(incoming).toHaveCSS('clip-path', /^path\(/);
    const workFills = await page
      .locator('#work-88win .panel, #work-hwa-fong .panel')
      .evaluateAll((panels) =>
        panels.map((panel) => getComputedStyle(panel).backgroundColor),
      );
    expect(await edgePixels(page, workFills)).toEqual(Array(16).fill(true));

    const aboutStart = 7.34 * step;
    const surface = await about.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    const huifa = await page
      .locator('#work-huifa .panel')
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    await scroll(aboutStart + 410);
    await expect(wave).toBeVisible();
    expect(await edgePixels(page, [huifa, surface])).toEqual(
      Array(16).fill(true),
    );

    const aboutEnd = Math.ceil(aboutStart + 820);
    await scroll(aboutEnd);
    await expect(wave).toBeHidden();
    await expect(header).not.toHaveAttribute('data-stage-tone');
    await expect(page.locator('#work article:visible')).toHaveCount(0);
    const aboutTop = await about.evaluate(
      (element) => element.getBoundingClientRect().top,
    );
    expect(Math.abs(aboutTop)).toBeLessThanOrEqual(1);
    const belowHeader = await header.evaluate(
      (element) => Math.ceil(element.getBoundingClientRect().bottom) + 1,
    );
    expect(await edgePixels(page, [surface], belowHeader)).toEqual(
      Array(16).fill(true),
    );

    await scroll(aboutEnd - 2);
    await expect(wave).toBeVisible();
    await expect(header).toHaveAttribute('data-stage-tone', '');
    expect(await edgePixels(page, [surface], belowHeader)).toEqual(
      Array(16).fill(true),
    );
    await page.evaluate(() => {
      document.documentElement.style.removeProperty('scroll-snap-type');
    });
    await scroll(7.17 * step);
    await expect(active).toHaveId('work-huifa');
    await expect(header).toHaveAttribute('data-stage-tone', 'huifa');
    console.info('iPad landscape', {
      panelBottoms,
      maxGeometryDelta,
      scrollY: start,
      aboutTop,
    });
  });

  test('portrait About lands at the top with the toolbar collapsed', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto('/#work-huifa');
    await simulateToolbar(page, 1180);
    const header = page.locator('.site-header');
    await expect(header).toHaveAttribute('data-stage-tone', 'huifa');
    await header.locator('a[href="/#about"]').tap();
    await expect(header).not.toHaveAttribute('data-stage-tone');
    const aboutTop = await page
      .locator('.about-reveal')
      .evaluate((element) => element.getBoundingClientRect().top);
    expect(Math.abs(aboutTop)).toBeLessThanOrEqual(1);
    console.info('iPad portrait', { aboutTop });
  });
});

for (const [width, height, reducedMotion] of [
  [390, 844, 'no-preference'],
  [360, 844, 'no-preference'],
  [768, 1024, 'no-preference'],
  [820, 1180, 'no-preference'],
  [768, 1024, 'reduce'],
  [820, 1180, 'reduce'],
  [744, 1133, 'no-preference'],
  [744, 1133, 'reduce'],
  [1024, 1366, 'no-preference'],
  [1024, 1366, 'reduce'],
] as const) {
  test(`About clears HUIFA and the header at ${width} × ${height} (${reducedMotion})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion });
    await page.goto('/#work-huifa');
    await page.evaluate(() => document.fonts.ready);
    const header = page.locator('.site-header');
    await expect(header).toHaveAttribute('data-stage-tone', 'huifa');
    const aboutLink = header.locator('a[href="/#about"]');
    if (width >= 640) {
      await expect
        .poll(() =>
          page
            .locator('#work-huifa')
            .evaluate((block) => Math.abs(block.getBoundingClientRect().top)),
        )
        .toBeLessThanOrEqual(1);
      await aboutLink.evaluate((link) => {
        link.addEventListener(
          'click',
          () =>
            requestAnimationFrame(() => {
              const header = document.querySelector('.site-header')!;
              document.documentElement.dataset.aboutFirstFrame = String(
                !header.hasAttribute('data-stage-tone') &&
                  getComputedStyle(header).transitionDuration === '0s',
              );
            }),
          { once: true },
        );
      });
    }
    await aboutLink.click();
    await expect(page.locator('#about-heading')).toBeInViewport();
    await expect(header).not.toHaveAttribute('data-stage-tone');
    const eyebrow = page.locator('#about .eyebrow').first();
    await expect(eyebrow).toBeInViewport();
    await expect
      .poll(() =>
        eyebrow.evaluate(
          (label) =>
            label.getBoundingClientRect().top -
            document.querySelector('.site-header')!.getBoundingClientRect()
              .bottom,
        ),
      )
      .toBeGreaterThanOrEqual(24);
    if (width >= 640) {
      await expect(page.locator('html')).toHaveAttribute(
        'data-about-first-frame',
        'true',
      );
      const aboutTop = await eyebrow.evaluate((label) => {
        const wrapper = label.closest('.about-reveal')!;
        const wrapperTop = wrapper.getBoundingClientRect().top;
        return {
          wrapper: wrapperTop,
          eyebrow: label.getBoundingClientRect().top - wrapperTop,
        };
      });
      expect(Math.abs(aboutTop.wrapper)).toBeLessThanOrEqual(2);
      expect(
        Math.abs(aboutTop.eyebrow - (48 + (width < 1024 ? 72 : 140))),
      ).toBeLessThanOrEqual(2);
      await expect
        .poll(() =>
          page.evaluate(() => {
            const header = document
              .querySelector('.site-header')!
              .getBoundingClientRect();
            return [...document.querySelectorAll('#work article')].some(
              (article) => {
                const block = article.getBoundingClientRect();
                return block.top < header.bottom && block.bottom > header.top;
              },
            );
          }),
        )
        .toBe(false);
    }
  });
}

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

const portrait = { width: 820, height: 1180 };
const landscape = { width: 1180, height: 820 };

async function moveStage(page: Page, position: number) {
  await page.locator('#work').evaluate(async (work, position) => {
    // Check a moment during a swipe without letting mandatory snapping move off it.
    document.documentElement.style.scrollSnapType = 'none';
    const step = 1.15 * work.getBoundingClientRect().height;
    scrollTo({ top: Math.ceil(position * step), behavior: 'instant' });
    const cards = [
      ...document.querySelectorAll<HTMLElement>(
        '#work .media, [data-fan-card]',
      ),
    ];
    let previous = '';
    let stillFrames = 0;
    await new Promise<void>((resolve) => {
      const sample = () => {
        const poses = cards.map(({ style }) => style.transform).join(';');
        stillFrames = poses === previous ? stillFrames + 1 : 0;
        previous = poses;
        if (stillFrames === 3) resolve();
        else requestAnimationFrame(sample);
      };
      requestAnimationFrame(() => requestAnimationFrame(sample));
    });
  }, position);
}

async function stageHits(page: Page) {
  return page.evaluate(() => {
    const centre = (element: Element) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    };
    const cardSelector =
      '#work .media, [data-fan-card]:not([data-fan-offstage])';
    const points = [...document.querySelectorAll(cardSelector)]
      .filter((card) => getComputedStyle(card).visibility === 'visible')
      .map((card) => ({ kind: 'card', ...centre(card) }))
      .filter(
        ({ x, y }) => x >= 0 && x < innerWidth && y >= 0 && y < innerHeight,
      );
    points.push({
      kind: 'button',
      ...centre(document.querySelector('#work .action')!),
    });
    const nav = document.querySelector(
      '#work nav:not([inert]) a[aria-current]',
    );
    if (nav && getComputedStyle(nav).visibility === 'visible')
      points.push({ kind: 'index', ...centre(nav) });
    const hit = ({ x, y }: { x: number; y: number }) =>
      document.elementFromPoint(x, y);
    const href = (element: Element | null) =>
      element?.closest('a')?.getAttribute('href') ?? null;
    const actual = points.map((point) => href(hit(point)));

    // Let the browser hit-test the painted button inside the wave. Expose
    // painted card surfaces here even if the live hit area is disabled.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
      ${cardSelector}, #work .action { pointer-events: auto !important; }
      #work article > a::after { pointer-events: none !important; }
    `);
    const styles = [...document.adoptedStyleSheets];
    const inert = [
      ...document.querySelectorAll<HTMLElement>(
        '#work article[inert], work-fan[inert]',
      ),
    ];
    try {
      document.adoptedStyleSheets = [...styles, sheet];
      inert.forEach((element) => (element.inert = false));
      return points.map((point, index) => {
        const element = hit(point);
        const action = element?.closest('.action');
        const expected = action
          ? href(action.closest('article')!.querySelector('a'))
          : href(element);
        return { ...point, expected, actual: actual[index] };
      });
    } finally {
      inert.forEach((element) => (element.inert = true));
      document.adoptedStyleSheets = styles;
    }
  });
}

async function expectDuroHold(page: Page) {
  await expect(page.locator('#work article[data-standing]')).toHaveId(
    'work-hwa-fong',
  );
  await expect
    .poll(() =>
      page.locator('#work').evaluate(async (work) => {
        const start = scrollY;
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
        const hold = 2.17 * 1.15 * work.getBoundingClientRect().height;
        return Math.max(Math.abs(scrollY - hold), Math.abs(scrollY - start));
      }),
    )
    .toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => history.state.stageWork)).toBe(
    'work-hwa-fong',
  );
}

test.describe('landscape touch while the Home stage moves', () => {
  test.use({
    hasTouch: true,
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  });

  for (const viewport of [landscape, { width: 1024, height: 768 }]) {
    test(`visible cards and buttons open at ${viewport.width} × ${viewport.height}`, async ({
      page,
      browserName,
    }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(() => {
        addEventListener(
          'pageshow',
          ({ persisted }) => {
            document.documentElement.style.removeProperty('scroll-snap-type');
            document.documentElement.dataset.cached = String(persisted);
          },
          { capture: true },
        );
      });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const positions = [
        0.41,
        0.44,
        0.5,
        ...Array.from({ length: 41 }, (_, i) => (100 + 5 * i) / 100),
        7.1,
        7.6,
      ];
      const results = [];
      for (const position of positions) {
        await moveStage(page, position);
        const hits = await stageHits(page);
        for (const { kind, actual, expected } of hits)
          expect(actual, `${position.toFixed(2)} ${kind}`).toBe(expected);
        const button = hits.find(({ kind }) => kind === 'button')!;
        if (position === 7.6) expect(button.expected).toBeNull();
        else expect(button.expected).toMatch(/^\/work\/[^/]+\/$/);
        if (position === 0.5)
          expect(
            hits.some(
              ({ kind, expected }) =>
                kind === 'card' && expected === '/work/hwa-fong/',
            ),
          ).toBe(true);
        results.push({
          position,
          cards: [
            ...new Set(
              hits
                .filter(
                  ({ kind, expected }) =>
                    kind === 'card' && expected?.startsWith('/work/'),
                )
                .map(({ expected }) => expected),
            ),
          ],
          button: button.expected,
        });
      }
      console.info(
        'Home stage touch targets',
        viewport,
        JSON.stringify(results),
      );

      for (const [position, kind, slug] of [
        [0.41, 'button', 'fitzone'],
        [0.5, 'card', 'hwa-fong'],
        [1.45, 'card', '88win'],
        [1.45, 'button', '88win'],
        [1.9, 'card', 'hwa-fong'],
        [7.6, 'card', 'huifa'],
      ] as const) {
        if (position === 0.41 && viewport.width !== landscape.width) continue;
        await page.goto('/');
        await moveStage(page, position);
        const href = `/work/${slug}/`;
        const target = (await stageHits(page)).find(
          (hit) => hit.kind === kind && hit.expected === href,
        );
        expect(target, `${position.toFixed(2)} ${kind} ${slug}`).toBeDefined();
        await page.touchscreen.tap(target!.x, target!.y);
        await expect(page).toHaveURL(href);
        if (position === 1.9) {
          await page.goBack();
          await page.evaluate(() =>
            document.documentElement.style.removeProperty('scroll-snap-type'),
          );
          await expectDuroHold(page);
          if (browserName === 'chromium')
            await expect(page.locator('html')).toHaveAttribute(
              'data-cached',
              'false',
            );
        }
      }
    });
  }
});

test('Back restores the middle of the DURO hold from the back-forward cache', async ({
  browser,
  browserName,
  baseURL,
}) => {
  test.skip(
    browserName !== 'chromium',
    'This test enables the Chromium back-forward cache.',
  );
  const cachedBrowser = await browser.browserType().launch({
    channel: 'chromium',
    ignoreDefaultArgs: ['--disable-back-forward-cache'],
  });
  try {
    const page = await cachedBrowser.newPage({
      baseURL: baseURL!,
      viewport: landscape,
      hasTouch: true,
      reducedMotion: 'no-preference',
    });
    await page.addInitScript(() => {
      addEventListener(
        'pageshow',
        ({ persisted }) => {
          if (persisted) {
            document.documentElement.style.removeProperty('scroll-snap-type');
            document.documentElement.dataset.cached = '';
          }
        },
        { capture: true },
      );
    });
    await page.goto('/');
    await moveStage(page, 1.9);
    const target = (await stageHits(page)).find(
      ({ kind, expected }) => kind === 'card' && expected === '/work/hwa-fong/',
    );
    expect(target).toBeDefined();
    await page.touchscreen.tap(target!.x, target!.y);
    await expect(page).toHaveURL('/work/hwa-fong/');
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL('/');
    await expect(page.locator('html')).toHaveAttribute('data-cached');
    await page.evaluate(() =>
      document.documentElement.style.removeProperty('scroll-snap-type'),
    );
    await expectDuroHold(page);
  } finally {
    await cachedBrowser.close();
  }
});

test('moving stage cards leave the tab order and Ctrl-click preserves Home history', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'Ctrl-click opens a new tab in desktop Chromium.',
  );
  await page.setViewportSize(landscape);
  await page.goto('/#work');
  await page.locator('#work-88win > a').focus();
  await expect(page.locator('#work-88win > a')).toBeFocused();
  await moveStage(page, 1.45);
  await expect(
    page.locator('#work article[data-standing], #work article a:focus'),
  ).toHaveCount(0);
  await expect(
    page.locator('#work article:not([inert]) > a:not([tabindex="-1"])'),
  ).toHaveCount(0);
  await page.locator('#work nav a').first().focus();
  await page.keyboard.press('Shift+Tab');
  await expect(
    page.locator('#work article a:focus, [data-fan-card]:focus'),
  ).toHaveCount(0);

  const y = await page.evaluate(() => scrollY);
  await expect
    .poll(() => page.evaluate(() => history.state.stageScroll))
    .toBe(y);
  const before = await page.evaluate(() => history.state);
  const [tab] = await Promise.all([
    page.context().waitForEvent('page', { timeout: 5000 }),
    page.locator('#work-88win .media').click({ modifiers: ['Control'] }),
  ]);
  await expect(tab).toHaveURL('/work/88win/');
  await tab.close();
  await expect(page).toHaveURL('/#work');
  expect(await page.evaluate(() => history.state)).toEqual(before);
});

test.describe('portrait tablet blocks', () => {
  test.use({ viewport: portrait, hasTouch: true });

  test.beforeEach(({ browserName }) => {
    test.skip(
      browserName !== 'chromium',
      'Portrait geometry and rotation run in Chromium.',
    );
  });

  for (const [width, height] of [
    [744, 1133],
    [768, 1024],
    [820, 1180],
    [1024, 1366],
  ] as const) {
    test(
      'seven screen-high blocks at ' + width + ' × ' + height,
      async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto('/');
        await page.evaluate(() => document.fonts.ready);
        const rows = await page
          .locator('#work article')
          .evaluateAll((articles) =>
            articles.map((article) => ({
              height: article.getBoundingClientRect().height,
              x: article.querySelector('.media')!.getBoundingClientRect().left,
              width: article.querySelector('.media')!.getBoundingClientRect()
                .width,
              position: getComputedStyle(article).position,
            })),
          );
        expect(rows).toHaveLength(7);
        for (const row of rows) {
          expect(Math.abs(row.height - height)).toBeLessThanOrEqual(2);
          expect(Math.abs(row.x - width * 0.05)).toBeLessThanOrEqual(2);
          expect(Math.abs(row.width - width * 0.9)).toBeLessThanOrEqual(2);
          expect(row.position).toBe('static');
        }
        await expect(page.locator('#work nav')).toBeHidden();
      },
    );
  }

  for (const [slug, nameSize] of [
    ['88win', 242],
    ['sss', 270],
  ] as const) {
    test(slug + ' block geometry at 820 × 1180', async ({ page }) => {
      await page.goto('/#work-' + slug);
      await page.evaluate(() => document.fonts.ready);
      const block = page.locator('#work-' + slug);
      const values = await block.evaluate((article) => {
        const box = (selector: string) =>
          article.querySelector(selector)!.getBoundingClientRect();
        const css = (selector: string) =>
          getComputedStyle(article.querySelector(selector)!);
        const style = getComputedStyle(article);
        const title = box('h2');
        const card = box('.media');
        const name = box('.name');
        const summary = box('.description p');
        const action = box('.action');
        return {
          topPadding: parseFloat(style.paddingTop),
          bottomPadding: parseFloat(style.paddingBottom),
          sidePadding: parseFloat(style.paddingLeft),
          titleSize: parseFloat(css('h2').fontSize),
          titleGap: card.top - title.bottom,
          cardWidth: card.width,
          cardHeight: card.height,
          radius: parseFloat(css('.media').borderRadius),
          nameGap: name.top - card.bottom,
          nameSize: parseFloat(css('.name').fontSize),
          nameLineHeight: name.height,
          summaryGap: summary.top - name.bottom,
          summarySize: parseFloat(css('.description p').fontSize),
          summaryLineHeight: parseFloat(css('.description p').lineHeight),
          actionGap: action.top - summary.bottom,
          actionHeight: action.height,
          actionSize: parseFloat(css('.action').fontSize),
          actionPadding: parseFloat(css('.action').paddingLeft),
          centreOffset:
            (title.top + action.bottom) / 2 -
            (article.getBoundingClientRect().top + (1180 + 110 - 48) / 2),
        };
      });
      const expected = {
        topPadding: 110,
        bottomPadding: 48,
        sidePadding: 41,
        titleSize: nameSize,
        titleGap: 48,
        cardWidth: 738,
        cardHeight: (738 * 768) / 1520,
        radius: 20,
        nameGap: 56,
        nameSize: 36,
        nameLineHeight: 36 * 1.35,
        summaryGap: 14,
        summarySize: 22,
        summaryLineHeight: 22 * 1.75,
        actionGap: 36,
        actionHeight: 64,
        actionSize: 22,
        actionPadding: 34,
        centreOffset: 0,
      };
      for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
        expect(Math.abs(values[key] - expected[key]), key).toBeLessThanOrEqual(
          2,
        );
      }
    });
  }

  for (const section of ['hero', 'sss', 'about', 'contact'] as const) {
    test(
      'rotation preserves ' + section + ' in both directions',
      async ({ page }) => {
        await page.goto(section === 'sss' ? '/#work-sss' : '/');
        const header = page.locator('.site-header');
        const work = page.locator('#work-sss');
        const active = page.locator('#work article[data-standing]');
        if (section === 'about')
          await header.locator('a[href="/#about"]').click();
        if (section === 'contact')
          await header
            .getByRole('link', { name: 'Contact', exact: true })
            .click();

        const assertSection = async (pinned: boolean) => {
          if (section === 'hero') {
            await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
            await expect(page.locator('work-fan')).not.toHaveAttribute('inert');
            await expect(page.locator('.fan-arrow--next')).toBeInViewport();
          } else if (section === 'sss') {
            if (pinned) {
              await expect(active).toHaveCount(1);
              await expect(active).toHaveId('work-sss');
              await expect
                .poll(() => page.evaluate(() => scrollY / (1.15 * innerHeight)))
                .toBeCloseTo(4.17, 2);
            } else {
              await expect
                .poll(async () => Math.abs((await work.boundingBox())!.y))
                .toBeLessThanOrEqual(2);
              await expect(
                page.locator('#work article:not([inert])'),
              ).toHaveCount(7);
              await expect(work.locator('.media')).toHaveCSS(
                'transform',
                'none',
              );
              await expect(work.locator('.media')).toHaveCSS(
                'visibility',
                'visible',
              );
            }
            await expect(header).toHaveAttribute('data-stage-tone', 'sss');
          } else if (section === 'about') {
            await expect(
              page.locator('#about .eyebrow').first(),
            ).toBeInViewport();
            await expect(header).not.toHaveAttribute('data-stage-tone');
          } else {
            await expect(page.locator('.back-to-top')).toBeInViewport();
            await expect
              .poll(() =>
                page.evaluate(
                  () =>
                    document.documentElement.scrollHeight -
                    (scrollY + innerHeight),
                ),
              )
              .toBeLessThanOrEqual(2);
            await expect(header).not.toHaveAttribute('data-stage-tone');
          }
        };

        await assertSection(false);
        await page.setViewportSize(landscape);
        await assertSection(true);
        await page.setViewportSize(portrait);
        await assertSection(false);
      },
    );
  }

  test('block links, header and playback use phone behaviour', async ({
    page,
  }) => {
    await page.goto('/');
    const header = page.locator('.site-header');
    const first = page.locator('#work-88win');
    await page.locator('.fan-cue').click();
    await expect(page).toHaveURL('/#work');
    await expect
      .poll(async () => Math.abs((await first.boundingBox())!.y))
      .toBeLessThanOrEqual(2);
    await expect(header).toHaveAttribute('data-stage-tone', '88win');
    await expect(header).toHaveCSS('backdrop-filter', 'blur(12px)');
    await expect(header).toHaveCSS(
      'background-color',
      'color(srgb 0.0392157 0.415686 0.74902 / 0.85)',
    );
    const video = first.locator('video');
    await expect(video.locator('source')).toHaveAttribute('src', /88win/);
    await expect(video).toHaveJSProperty('loop', false);
    await header.getByRole('link', { name: 'Contact', exact: true }).click();
    await expect(page.locator('.back-to-top')).toBeInViewport();
    await page.locator('.back-to-top').click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);

    await page.goto('/work/sss/');
    await page.locator('.case-hero .back-link').click();
    await expect(page).toHaveURL('/#work-sss');
    await expect
      .poll(async () =>
        Math.abs((await page.locator('#work-sss').boundingBox())!.y),
      )
      .toBeLessThanOrEqual(2);
  });

  test('axe in the hero and on the first block', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    for (const target of ['.hero', '#work-88win']) {
      await page
        .locator(target)
        .evaluate((element) => element.scrollIntoView({ behavior: 'instant' }));
      const result = await new AxeBuilder({ page })
        .include('.site-header')
        .include(target)
        .analyze();
      expect(
        result.violations.filter(
          ({ impact }) => impact === 'critical' || impact === 'serious',
        ),
      ).toEqual([]);
    }
  });
});

test.describe('desktop stage', () => {
  test.use({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    hasTouch: false,
    isMobile: false,
    reducedMotion: 'no-preference',
  });
  test('seven holds, one active link, sizes and colours', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const order = await page
      .locator('[data-fan-card]')
      .evaluateAll((cards) => cards.map((card) => card.getAttribute('href')));
    expect(order).toEqual(slugs.map((slug) => '/work/' + slug + '/'));
    for (const [i, id] of slugs.entries()) {
      await page.evaluate(
        (i) => scrollTo({ top: 1080 * 1.15 * (i + 1.17), behavior: 'instant' }),
        i,
      );
      const active = page.locator('#work article[data-standing]');
      await expect(active).toHaveId('work-' + id);
      await expect(page.locator('#work nav [aria-current]')).toHaveAttribute(
        'href',
        '#work-' + id,
      );
      await expect(page.locator('.site-header')).toHaveAttribute(
        'data-stage-tone',
        id,
      );
      await expect(page.locator('#work .media:visible')).toHaveCount(1);
      const metrics = await active.evaluate((node) => {
        const rect = (sel: string) =>
          node.querySelector(sel)!.getBoundingClientRect();
        const title = rect('h2'),
          card = rect('.media'),
          desc = rect('.description'),
          button = rect('.action');
        const index = document
          .querySelector('#work nav')!
          .getBoundingClientRect();
        const style = getComputedStyle(node);
        const fill = style.getPropertyValue('--stage-bg').trim();
        return {
          fill,
          background: getComputedStyle(node.querySelector('.panel')!)
            .backgroundColor,
          sizes: [
            card.x,
            card.y,
            card.width,
            card.height,
            title.height,
            title.y,
            desc.x,
            desc.width,
            desc.bottom,
            button.width,
            button.height,
            button.right,
            button.bottom,
            index.right,
            index.y,
            index.height,
          ],
        };
      });
      const color = await page.evaluate((value) => {
        const el = document.createElement('span');
        el.style.color = value;
        document.body.append(el);
        const color = getComputedStyle(el).color;
        el.remove();
        return color;
      }, metrics.fill);
      expect(metrics.background).toBe(color);
      console.info(id, JSON.stringify(metrics));
      const expected = [
        460,
        379.2,
        1000,
        505.3,
        i === 2 ? 442.2 : 470,
        i === 2 ? 52 : 31.4,
        96,
        340,
        996,
        120,
        60,
        1824,
        996,
        1824,
        529.6,
        280,
      ];
      expected.forEach((n, j) =>
        expect(
          Math.abs(metrics.sizes[j]! - n),
          id + ' metric ' + j,
        ).toBeLessThanOrEqual(2),
      );
    }
  });

  test('mid-change uses one curved clip and two cards, pauses video', async ({
    page,
  }) => {
    await page.goto('/#work');
    await expect(page.locator('#work-88win .media')).toBeVisible();
    await page.evaluate(() =>
      scrollTo({ top: 1080 * 1.15 * 1.67, behavior: 'instant' }),
    );
    await expect(page.locator('#work .media:visible')).toHaveCount(2);
    await expect(page.locator('#work-88win .panel')).toHaveCSS(
      'clip-path',
      'none',
    );
    await expect(page.locator('#work-hwa-fong .panel')).toHaveCSS(
      'clip-path',
      /^path\(.*C/,
    );
    await expect(page.locator('#work [data-state="playing"]')).toHaveCount(0);
    await expect(page.locator('#work article[data-standing]')).toHaveCount(0);
  });

  test('long jumps only paint the endpoints, adjacent index links animate', async ({
    page,
  }) => {
    await page.goto('/#work-huifa');
    await expect(page.locator('#work article[data-standing]')).toHaveId(
      'work-huifa',
    );
    await page.evaluate(() => {
      const sample = () => {
        const ids = [...document.querySelectorAll('#work article')]
          .filter((a) => getComputedStyle(a).visibility === 'visible')
          .map((a) => a.id);
        const root = document.documentElement;
        const seen = new Set([
          ...(root.dataset.painted || '').split(' ').filter(Boolean),
          ...ids,
        ]);
        root.dataset.painted = [...seen].join(' ');
        if (!seen.has('work-88win')) requestAnimationFrame(sample);
      };
      sample();
    });
    await page.locator('.site-header a[href="/#work"]').click();
    await expect(page.locator('#work article[data-standing]')).toHaveId(
      'work-88win',
    );
    await expect(page.locator('html')).toHaveAttribute(
      'data-painted',
      'work-huifa work-88win',
    );
    await expect(page.locator('html')).not.toHaveAttribute('data-stage-jump');
    const next = page.locator('#work nav a').nth(1);
    const start = await page.evaluate(() => scrollY);
    await next.focus();
    expect(await page.evaluate(() => scrollY)).toBe(start);
    await next.press('Enter');
    await expect(page.locator('#work .media:visible')).toHaveCount(2);
    await expect(page.locator('#work article[data-standing]')).toHaveId(
      'work-hwa-fong',
    );
    await page.locator('.site-header a[href="#contact"]').click();
    await expect(page.locator('#contact')).toBeInViewport();
    await expect(page.locator('html')).not.toHaveAttribute('data-stage-jump');
    await page.locator('a[href="#top"]').click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await expect(page.locator('h1')).toBeVisible();
  });

  test('a late load keeps the new hold and only requests the starting still before scrolling', async ({
    page,
  }) => {
    const { promise, resolve } = Promise.withResolvers<void>();
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    // The first fan image is eager, so it holds load without blocking scripts.
    await page.route('**/*fan-card-desktop*', async (route) => {
      await promise;
      await route.continue();
    });
    await page.goto('/#work-sss', { waitUntil: 'domcontentloaded' });
    const active = page.locator('#work article[data-standing]');
    await expect(active).toHaveId('work-sss');
    const stills = await page
      .locator(
        '#work picture source[media="(width >= 48rem) and (orientation: landscape)"][sizes]',
      )
      .evaluateAll((nodes) =>
        nodes.map((node) =>
          (node as HTMLSourceElement).srcset.split(',').map((candidate) => {
            const [src, width] = candidate.trim().split(' ');
            return { url: new URL(src!, location.href).href, width };
          }),
        ),
      );
    const sss = stills[3]!.find(({ width }) => width === '1000w')!;
    await expect.poll(() => requests.includes(sss.url)).toBe(true);
    expect(stills.flat().filter(({ url }) => requests.includes(url))).toEqual([
      sss,
    ]);
    await page.evaluate(() => scrollTo(0, innerHeight * 1.15 * 5.17));
    await expect(active).toHaveId('work-amd');
    expect(await page.evaluate(() => document.readyState)).toBe('interactive');
    resolve();
    await page.waitForLoadState('load');
    await page.evaluate(
      () => new Promise<void>((done) => requestAnimationFrame(() => done())),
    );
    await expect(active).toHaveId('work-amd');
    await expect
      .poll(() =>
        page
          .locator('#work-sss img')
          .evaluate((img: HTMLImageElement) => img.currentSrc),
      )
      .toBe(sss.url);
    await expect(active.locator('.media')).toHaveCSS('width', '1000px');
  });

  test('reload and browser Back prefer the actual hold over the URL', async ({
    page,
  }) => {
    await page.goto('/#work-88win');
    const active = page.locator('#work article[data-standing]');
    await expect(active).toHaveId('work-88win');
    await page.evaluate(() => scrollTo(0, innerHeight * 1.15 * 4.17));
    await expect(active).toHaveId('work-sss');
    const y = await page.evaluate(() => scrollY);
    await page.reload();
    await expect(active).toHaveId('work-sss');
    expect(await page.evaluate(() => scrollY)).toBe(y);
    await active.locator('.media').click();
    await expect(page).toHaveURL('/work/sss/');
    await page.goBack();
    await expect(page).toHaveURL('/#work-88win');
    await expect(active).toHaveId('work-sss');
    expect(await page.evaluate(() => scrollY)).toBe(y);
  });

  test('first frames show the returning card while stage JS is delayed', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'CPU throttling requires CDP.');
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto('/work/sss/');
    // The outgoing case must have a composited frame to start a transition.
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    );
    await page.addInitScript(() => {
      const sample = () => {
        const root = document.documentElement;
        const hero = document.querySelector('.phone-copy');
        if (
          hero &&
          getComputedStyle(hero).visibility === 'visible' &&
          getComputedStyle(hero).opacity !== '0'
        )
          root.dataset.heroFlash = '';
        const media = document.querySelector('#work-sss .media');
        if (media) {
          const style = getComputedStyle(media);
          if (
            style.visibility === 'visible' &&
            style.viewTransitionName === 'case-media'
          )
            root.dataset.returnName = style.viewTransitionName;
        }
        if (!customElements.get('work-stage')) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    const { promise, resolve } = Promise.withResolvers<void>();
    await page.route('**/*.js', async (route) => {
      await promise;
      await route.continue();
    });
    await page.locator('.case-hero .back-link').click({ noWaitAfter: true });
    const root = page.locator('html');
    await expect(page.locator('#work-sss[data-preview] .media')).toBeVisible();
    await expect(root).toHaveAttribute('data-return-name', 'case-media');
    resolve();
    await page.waitForLoadState('load');
    await expect(page.locator('#work article[data-standing]')).toHaveId(
      'work-sss',
    );
    await expect(root).not.toHaveAttribute('data-hero-flash');
  });

  test('direct link, reload, case back links and the revised Next chain', async ({
    page,
  }) => {
    await page.goto('/#work-jhanyu');
    const current = page.locator('#work article[data-standing]');
    await expect(current).toHaveId('work-jhanyu');
    await page.reload();
    await expect(current).toHaveId('work-jhanyu');
    const button = await current.locator('.action').boundingBox();
    await page.mouse.click(
      button!.x + button!.width / 2,
      button!.y + button!.height / 2,
    );
    await expect(page).toHaveURL('/work/jhanyu/');
    await expect(page.locator('.case-hero .case-eyebrow')).toHaveText(
      'CASE STUDY 06 · 企業網站',
    );
    await expect(page.locator('.back-link[href="/#work-jhanyu"]')).toHaveCount(
      2,
    );
    await expect(
      page.locator('.next-project a[href="/work/huifa/"]'),
    ).toHaveCount(1);
    await page.locator('.case-hero .back-link').click();
    await expect(current).toHaveCount(1);
    await expect(current).toHaveId('work-jhanyu');
    for (const [slug, n, next] of [
      ['amd', '05', 'jhanyu'],
      ['huifa', '07', '88win'],
    ]) {
      await page.goto('/work/' + slug + '/');
      await expect(page.locator('.case-hero .case-eyebrow')).toHaveText(
        'CASE STUDY ' + n + ' · 企業網站',
      );
      await expect(
        page.locator('.next-project a[href="/work/' + next + '/"]'),
      ).toHaveCount(1);
    }
  });

  test('About covers the final wave on direct jumps from every work', async ({
    page,
  }) => {
    for (const id of slugs) {
      await page.goto('/#work-' + id);
      await expect(page.locator('#work article[data-standing]')).toHaveId(
        'work-' + id,
      );
      await page.locator('.site-header a[href="/#about"]').click();
      await expect(page.locator('#about-heading')).toBeInViewport();
      await expect(page.locator('html')).not.toHaveAttribute('data-stage-jump');
      await expect(page.locator('#work article:visible')).toHaveCount(0);
      await expect(page.locator('.about-wave')).toBeHidden();
      await expect(page.locator('.site-header')).not.toHaveAttribute(
        'data-stage-tone',
      );
      await expect
        .poll(() =>
          page
            .locator('#about')
            .evaluate((about) => Math.abs(about.getBoundingClientRect().top)),
        )
        .toBeLessThanOrEqual(1);
      await expect(page.locator('#contact')).toBeInViewport();
      expect(
        await page
          .locator('#contact')
          .evaluate(
            (footer) => footer.getBoundingClientRect().bottom - innerHeight,
          ),
      ).toBeGreaterThanOrEqual(-1);
    }
  });

  test('keyboard jumps focus About and Contact without outlining the sections', async ({
    page,
  }) => {
    for (const [name, id] of [
      ['About', 'about'],
      ['Contact', 'contact'],
    ] as const) {
      await page.goto('/');
      await page
        .locator('.site-header')
        .getByRole('link', { name, exact: true })
        .focus();
      await page.keyboard.press('Enter');

      const section = page.locator(`#${id}`);
      await expect(section).toBeFocused();
      await expect(page.locator(`#${id}:focus-visible`)).toBeFocused();
      await expect(section).toHaveCSS('outline-style', 'none');

      if (id === 'about') {
        await page.keyboard.press('Tab');
        const link = section.locator('a:focus');
        await expect(link).toBeFocused();
        await expect(link).toHaveCSS('outline-style', 'solid');
      }
    }
  });

  for (const [width, height] of [
    [1280, 720],
    [1920, 950],
    [1024, 768],
    [2560, 1440],
  ] as const) {
    test(`work layout and glyph clearance at ${width} × ${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/#work-88win');
      await page.evaluate(() => document.fonts.ready);
      for (const [i, slug] of slugs.entries()) {
        await page.evaluate(
          (index) =>
            scrollTo({
              top: innerHeight * 1.15 * (index + 1.17),
              behavior: 'instant',
            }),
          i,
        );
        const active = page.locator('#work article[data-standing]');
        await expect(active).toHaveId('work-' + slug);
        const result = await active.evaluate((article) => {
          const rect = (s: string) =>
            document.querySelector(s)!.getBoundingClientRect();
          const card = article.querySelector('.media')!.getBoundingClientRect(),
            index = rect('#work nav');
          // The line box extends above the ink. Measure each capital from
          // its actual baseline, including the overshoot on curved glyphs.
          const context = document.createElement('canvas').getContext('2d')!;
          const inkTop = Math.min(
            ...[...article.querySelectorAll('.letter')].map((letter) => {
              const style = getComputedStyle(letter);
              context.font =
                style.fontWeight +
                ' ' +
                style.fontSize +
                ' ' +
                style.fontFamily;
              const baseline = document.createElement('span');
              baseline.style.display = 'inline-block';
              letter.append(baseline);
              const y = baseline.getBoundingClientRect().top;
              baseline.remove();
              return (
                y -
                context.measureText(letter.textContent!).actualBoundingBoxAscent
              );
            }),
          );
          return {
            size: [card.width, card.height],
            clearance:
              inkTop -
              Math.max(
                rect('.site-header .brand svg').bottom,
                rect('.site-header nav').bottom,
              ),
            layout: [
              document.documentElement.scrollWidth <= innerWidth,
              card.left >
                article.querySelector('.description')!.getBoundingClientRect()
                  .right,
              card.right < index.left,
              index.bottom <
                article.querySelector('.action')!.getBoundingClientRect().top,
            ],
          };
        });
        console.info(width, height, slug, result);
        expect(result.layout).toEqual([true, true, true, true]);
        expect(result.clearance, slug).toBeGreaterThan(0);
      }
    });
  }

  test('only the active work and its neighbour load after window load', async ({
    page,
  }) => {
    await page.goto('/#work-sss');
    await expect(page.locator('#work video source[src]')).toHaveCount(2);
    expect(
      await page
        .locator('#work video source[src]')
        .evaluateAll((nodes) => nodes.map((n) => n.closest('article')!.id)),
    ).toEqual(['work-sss', 'work-amd']);
  });

  test('axe at rest in the hero, dark and light works and About', async ({
    page,
  }) => {
    for (const hash of ['', '#work-88win', '#work-fitzone', '#about']) {
      await page.goto('/' + hash);
      if (hash.startsWith('#work'))
        await expect(page.locator('#work article[data-standing]')).toHaveId(
          hash.slice(1),
        );
      if (hash === '#about')
        await expect(page.locator('#about-heading')).toBeInViewport();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(850);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(({ id, nodes }) => [id, nodes.map((n) => n.target)]),
        hash,
      ).toEqual([]);
    }
  });
});

async function waitForStageRest(page: Page, expectScrollEnd = false) {
  await page.evaluate(
    (expectScrollEnd) =>
      new Promise<void>((resolve) => {
        const cards = [
          ...document.querySelectorAll<HTMLElement>(
            '#work .media, [data-fan-card]',
          ),
        ];
        let previous = '';
        let stable = 0;
        let ended = !expectScrollEnd || !('onscrollend' in window);
        const onEnd = () => {
          ended = true;
        };
        if (!ended) addEventListener('scrollend', onEnd, { once: true });
        const fallbackFrames = expectScrollEnd ? 45 : 15;
        const check = () => {
          const snapshot = [
            scrollY.toFixed(2),
            document.querySelector('#work article[data-standing]')?.id ?? '',
            ...cards.map(({ style }) => style.transform),
          ].join('|');
          stable = snapshot === previous ? stable + 1 : 0;
          previous = snapshot;
          if (stable >= 8 && (ended || stable >= fallbackFrames)) {
            removeEventListener('scrollend', onEnd);
            resolve();
          } else requestAnimationFrame(check);
        };
        requestAnimationFrame(() => requestAnimationFrame(check));
      }),
    expectScrollEnd,
  );
}

async function askStagePosition(page: Page, top: number) {
  const moved = await page.evaluate((top) => {
    const before = scrollY;
    scrollTo({ top, behavior: 'instant' });
    return Math.abs(scrollY - before) > 0.5;
  }, top);
  await waitForStageRest(page, moved);
  return page.evaluate(() => scrollY);
}

function stageScrollSnapshot() {
  const stage = document.querySelector<
    HTMLElement & { reloadPosition?: number }
  >('work-stage');
  return {
    stageScroll: history.state?.stageScroll ?? null,
    scrollY,
    maxScroll: document.documentElement.scrollHeight - innerHeight,
    reloadPosition: stage?.reloadPosition ?? null,
  };
}

test.describe('landscape touch scroll snapping', () => {
  test.use({
    hasTouch: true,
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  });

  for (const viewport of [landscape, { width: 1024, height: 768 }]) {
    const size = `${viewport.width} × ${viewport.height}`;
    const step = 1.15 * viewport.height;
    const aboutStop = 7.34 * step + viewport.height;

    test(`rests on stops and animates adjacent index taps at ${size}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await page.waitForLoadState('load');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('html')).toHaveCSS(
        'scroll-snap-type',
        'y mandatory',
      );

      const markerCheck = await page.evaluate(() => {
        const stops = [
          ...document.querySelectorAll<HTMLElement>('work-stage > .stage-stop'),
        ];
        return {
          count: stops.length,
          zeroHeight: stops.every(
            (stop) => stop.getBoundingClientRect().height === 0,
          ),
          noPointer: stops.every(
            (stop) => getComputedStyle(stop).pointerEvents === 'none',
          ),
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      });
      expect(markerCheck).toEqual({
        count: 8,
        zeroHeight: true,
        noPointer: true,
        overflow: 0,
      });

      const stops = [
        { y: 0, id: null },
        ...slugs.map((slug, k) => ({
          y: (k + 1.17) * step,
          id: `work-${slug}`,
        })),
      ];
      const active = page.locator('#work article[data-standing]');
      const table: Array<{
        asked: string;
        askedPx: number;
        finalPx: number;
        stop: string;
      }> = [];

      const ask = (top: number) => askStagePosition(page, top);

      for (const ratio of [0.4, 0.7, 1.6, 1.7, 3.9]) {
        const askedPx = ratio * step;
        const finalPx = await ask(askedPx);
        const match = stops.find((stop) => Math.abs(finalPx - stop.y) <= 1);
        expect(match, `ratio ${ratio} -> ${finalPx}`).toBeDefined();
        if (match!.id === null) {
          await expect(active).toHaveCount(0);
          await expect(page.locator('work-fan')).not.toHaveAttribute(
            'aria-hidden',
          );
        } else {
          await expect(active).toHaveId(match!.id);
        }
        table.push({
          asked: `${ratio.toFixed(2)} × step`,
          askedPx: Number(askedPx.toFixed(2)),
          finalPx: Number(finalPx.toFixed(2)),
          stop: match!.id ?? 'hero',
        });
      }

      const huifaStop = 7.17 * step;
      expect(Math.abs((await ask(huifaStop)) - huifaStop)).toBeLessThanOrEqual(
        1,
      );
      await expect(active).toHaveId('work-huifa');

      const halfway = (huifaStop + aboutStop) / 2;
      const halfwayFinal = await ask(halfway);
      const onHuifa = Math.abs(halfwayFinal - huifaStop) <= 1;
      const onAbout = Math.abs(halfwayFinal - aboutStop) <= 1;
      expect(onHuifa || onAbout, `halfway -> ${halfwayFinal}`).toBe(true);
      await expect(page.locator('.about-wave')).toBeHidden();
      if (onHuifa) {
        await expect(active).toHaveId('work-huifa');
      } else {
        await expect(active).toHaveCount(0);
        await expect(page.locator('.site-header')).not.toHaveAttribute(
          'data-stage-tone',
        );
      }
      table.push({
        asked: 'halfway HUIFA..About',
        askedPx: Number(halfway.toFixed(2)),
        finalPx: Number(halfwayFinal.toFixed(2)),
        stop: onHuifa ? 'work-huifa' : 'about',
      });

      // Adjacent index item taps animate smoothly forwards and backwards.
      await page.goto('/#work-88win');
      await page.waitForLoadState('load');
      await waitForStageRest(page);
      await expect(active).toHaveId('work-88win');
      const firstHold = await page.evaluate(() => scrollY);
      expect(Math.abs(firstHold - 1.17 * step)).toBeLessThanOrEqual(1);

      await page.evaluate(() => {
        (window as Window & { __snapSamples?: number[] }).__snapSamples = [];
        addEventListener(
          'scroll',
          () => {
            (
              window as Window & { __snapSamples?: number[] }
            ).__snapSamples?.push(scrollY);
          },
          { passive: true },
        );
      });
      await page.locator('#work nav a[href="#work-hwa-fong"]').tap();
      await expect(active).toHaveId('work-hwa-fong');
      await waitForStageRest(page);
      await expect(page.locator('html')).not.toHaveAttribute('data-stage-jump');
      const secondHold = await page.evaluate(() => scrollY);
      expect(Math.abs(secondHold - 2.17 * step)).toBeLessThanOrEqual(1);
      const forwardSamples = await page.evaluate(
        () =>
          (window as Window & { __snapSamples?: number[] }).__snapSamples ?? [],
      );
      expect(
        forwardSamples.some((y) => y > firstHold + 20 && y < secondHold - 20),
      ).toBe(true);

      await page.evaluate(() => {
        (window as Window & { __snapSamples?: number[] }).__snapSamples = [];
      });
      await page.locator('#work nav a[href="#work-88win"]').tap();
      await expect(active).toHaveId('work-88win');
      await waitForStageRest(page);
      await expect(page.locator('html')).not.toHaveAttribute('data-stage-jump');
      const returnHold = await page.evaluate(() => scrollY);
      expect(Math.abs(returnHold - 1.17 * step)).toBeLessThanOrEqual(1);
      const backwardSamples = await page.evaluate(
        () =>
          (window as Window & { __snapSamples?: number[] }).__snapSamples ?? [],
      );
      expect(
        backwardSamples.some((y) => y > returnHold + 20 && y < secondHold - 20),
      ).toBe(true);

      console.info('Home stage snap', viewport, JSON.stringify(table));
    });

    test(`keeps its scroll position when reloading inside About at ${size}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const huifaStop = 7.17 * step;
      await askStagePosition(page, huifaStop);
      await askStagePosition(page, (huifaStop + aboutStop) / 2);
      await page.goto('/#work-88win');
      await waitForStageRest(page);
      const active = page.locator('#work article[data-standing]');
      await expect(active).toHaveId('work-88win');
      await page.locator('#work nav a[href="#work-hwa-fong"]').tap();
      await expect(active).toHaveId('work-hwa-fong');
      await waitForStageRest(page);
      await page.locator('#work nav a[href="#work-88win"]').tap();
      await expect(active).toHaveId('work-88win');
      await waitForStageRest(page);

      await askStagePosition(page, aboutStop);
      const maxScroll = await page.evaluate(
        () => document.documentElement.scrollHeight - innerHeight,
      );
      expect(maxScroll).toBeGreaterThan(aboutStop + 40);
      const targetInterior = Math.round((aboutStop + maxScroll) / 2);
      const aboutInterior = await askStagePosition(page, targetInterior);
      expect(Math.abs(aboutInterior - targetInterior)).toBeLessThanOrEqual(1);

      const before = await page.evaluate(stageScrollSnapshot);
      await page.addInitScript(() => {
        const trace: unknown[] = [];
        Object.assign(window, { stageReloadTrace: trace });
        const record = (at: string, requested?: number) => {
          const stage = document.querySelector<
            HTMLElement & { reloadPosition?: number }
          >('work-stage');
          trace.push({
            at,
            requested,
            stageScroll: history.state?.stageScroll ?? null,
            stageWork: history.state?.stageWork ?? null,
            scrollY,
            maxScroll: document.documentElement
              ? document.documentElement.scrollHeight - innerHeight
              : null,
            reloadPosition: stage?.reloadPosition ?? null,
          });
        };
        record('init');
        const scroll = window.scrollTo.bind(window);
        window.scrollTo = function (
          options?: ScrollToOptions | number,
          y?: number,
        ) {
          if (typeof options === 'number') scroll(options, y!);
          else scroll(options);
          record('scrollTo', typeof options === 'number' ? y : options?.top);
        };
        for (const event of [
          'scroll',
          'scrollend',
          'load',
          'pageshow',
          'popstate',
          'hashchange',
        ]) {
          window.addEventListener(event, () => record(event), { once: true });
        }
      });
      await page.reload();
      await page.waitForLoadState('load');
      await page.evaluate(() => document.fonts.ready);
      await waitForStageRest(page);
      const after = await page.evaluate(stageScrollSnapshot);
      const during = await page.evaluate(
        () =>
          (window as Window & { stageReloadTrace?: unknown[] })
            .stageReloadTrace,
      );
      expect(
        Math.abs(after.scrollY - aboutInterior),
        JSON.stringify({ before, during, after }),
      ).toBeLessThanOrEqual(1);
    });

    test(`returns to a standing work with Back from a case page at ${size}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);

      const active = page.locator('#work article[data-standing]');
      const sssHold = await askStagePosition(page, 4.17 * step);
      expect(Math.abs(sssHold - 4.17 * step)).toBeLessThanOrEqual(1);
      await expect(active).toHaveId('work-sss');
      await page.locator('#work-sss .media').tap();
      await expect(page).toHaveURL('/work/sss/');
      await page.goBack();
      await expect(active).toHaveId('work-sss');
      await waitForStageRest(page);
      expect(
        Math.abs((await page.evaluate(() => scrollY)) - 4.17 * step),
      ).toBeLessThanOrEqual(1);
    });
  }

  test('About scrolls freely to the end and Contact lands as on main at 1024 × 768', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/');
    await page.waitForLoadState('load');
    await page.evaluate(() => document.fonts.ready);

    const step = 1.15 * 768;
    const aboutStop = 7.34 * step + 768;
    const ask = async (top: number) => {
      await page.evaluate(
        (y) => scrollTo({ top: y, behavior: 'instant' }),
        top,
      );
      await waitForStageRest(page);
      return page.evaluate(() => scrollY);
    };

    const contactLink = page
      .locator('.site-header')
      .getByRole('link', { name: 'Contact', exact: true });

    // Check Contact from the hero on a fresh load, before scrolling into About.
    await contactLink.tap();
    await expect(page.locator('html')).not.toHaveAttribute('data-stage-jump');
    await waitForStageRest(page);
    await expect(page.locator('#contact')).toBeInViewport();
    const { maxScroll, mainContactY, fromHero } = await page.evaluate(() => {
      const maxScroll = document.documentElement.scrollHeight - innerHeight;
      const contact = document.getElementById('contact')!;
      const rawTop =
        scrollY +
        contact.getBoundingClientRect().top -
        parseFloat(getComputedStyle(contact).scrollMarginTop);
      return {
        maxScroll,
        mainContactY: Math.max(0, Math.min(rawTop, maxScroll)),
        fromHero: scrollY,
      };
    });
    expect(maxScroll).toBeGreaterThan(aboutStop + 200);
    expect(Math.abs(fromHero - mainContactY), 'hero').toBeLessThanOrEqual(1);

    const aboutTable = [
      {
        asked: 'Contact from hero',
        askedPx: Number(mainContactY.toFixed(2)),
        finalPx: Number(fromHero.toFixed(2)),
      },
    ];
    for (const offset of [40, 120, 200]) {
      const target = aboutStop + offset;
      const finalPx = await ask(target);
      expect(
        Math.abs(finalPx - target),
        `About + ${offset}`,
      ).toBeLessThanOrEqual(1);
      aboutTable.push({
        asked: `About + ${offset}`,
        askedPx: Number(target.toFixed(2)),
        finalPx: Number(finalPx.toFixed(2)),
      });
    }

    const endPx = await ask(maxScroll);
    expect(Math.abs(endPx - maxScroll)).toBeLessThanOrEqual(1);
    aboutTable.push({
      asked: 'maxScroll',
      askedPx: maxScroll,
      finalPx: Number(endPx.toFixed(2)),
    });

    for (const [label, startY] of [
      ['About top', aboutStop],
      ['About middle', (aboutStop + maxScroll) / 2],
    ] as const) {
      const placed = await ask(startY);
      expect(Math.abs(placed - startY), label).toBeLessThanOrEqual(1);
      await contactLink.tap();
      await expect(page.locator('html')).not.toHaveAttribute('data-stage-jump');
      await waitForStageRest(page);
      const landed = await page.evaluate(() => scrollY);
      expect(Math.abs(landed - mainContactY), label).toBeLessThanOrEqual(1);
      await expect(page.locator('#contact')).toBeInViewport();
      aboutTable.push({
        asked: `Contact from ${label}`,
        askedPx: Number(mainContactY.toFixed(2)),
        finalPx: Number(landed.toFixed(2)),
      });
    }

    console.info('Home stage About snap 1024x768', JSON.stringify(aboutTable));
  });

  test('disables root snapping in portrait, with reduced motion, and on case pages', async ({
    page,
  }) => {
    for (const size of [
      portrait,
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto('/');
      await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
    }

    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const size of [landscape, { width: 1024, height: 768 }]) {
      await page.setViewportSize(size);
      await page.goto('/');
      await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
    }

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize(landscape);
    await page.goto('/work/88win/');
    await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
  });
});

test.describe('non-touch stage has no root scroll snapping', () => {
  test.use({
    hasTouch: false,
    isMobile: false,
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  });

  for (const size of [landscape, { width: 1024, height: 768 }]) {
    test(`computed scroll-snap-type is none at ${size.width} × ${size.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await page.goto('/');
      await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
    });
  }
});
