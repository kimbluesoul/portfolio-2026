import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const slugs = ['88win', 'hwa-fong', 'fitzone', 'sss', 'amd', 'jhanyu', 'huifa'];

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

test.describe('desktop stage', () => {
  test.use({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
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
      const active = page.locator('#work article:not([inert])');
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
    await expect(page.locator('#work article:not([inert])')).toHaveCount(0);
  });

  test('long jumps only paint the endpoints, adjacent index links animate', async ({
    page,
  }) => {
    await page.goto('/#work-huifa');
    await expect(page.locator('#work article:not([inert])')).toHaveId(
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
    await expect(page.locator('#work article:not([inert])')).toHaveId(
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
    await expect(page.locator('#work article:not([inert])')).toHaveId(
      'work-hwa-fong',
    );
    await page.locator('.site-header a[href="#contact"]').click();
    await expect(page.locator('#contact')).toBeInViewport();
    await expect(page.locator('html')).not.toHaveAttribute('data-stage-jump');
    await page.locator('a[href="#top"]').click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await expect(page.locator('h1')).toBeVisible();
  });

  test('direct link, reload, case back links and the revised Next chain', async ({
    page,
  }) => {
    await page.goto('/#work-jhanyu');
    const current = page.locator('#work article:not([inert])');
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
      await expect(page.locator('#work article:not([inert])')).toHaveId(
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
    }
  });

  test('work layout at narrow and wide sizes', async ({ page }) => {
    await page.goto('/#work-fitzone');
    for (const [width, height] of [
      [1280, 720],
      [1024, 768],
      [2560, 1440],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() =>
        scrollTo({ top: innerHeight * 1.15 * 3.17, behavior: 'instant' }),
      );
      await expect(page.locator('#work article:not([inert])')).toHaveId(
        'work-fitzone',
      );
      const result = await page.evaluate(() => {
        const rect = (s: string) =>
          document.querySelector(s)!.getBoundingClientRect();
        const card = rect('#work-fitzone .media'),
          index = rect('#work nav');
        return [
          document.documentElement.scrollWidth <= innerWidth,
          card.left > rect('#work-fitzone .description').right,
          card.right < index.left,
          index.bottom < rect('#work-fitzone .action').top,
        ];
      });
      expect(result).toEqual([true, true, true, true]);
    }
  });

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
        await expect(page.locator('#work article:not([inert])')).toHaveId(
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
