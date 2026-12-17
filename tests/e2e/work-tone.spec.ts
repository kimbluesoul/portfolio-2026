import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';

// Expected colours come from the spec so a wrong CSS mapping fails the test.
const tones = {
  '88win': { text: '#085eab', fill: '#0a6abf', on: '#ffffff', soft: '#dcebf9' },
  'hwa-fong': {
    text: '#a04808',
    fill: '#f07c1e',
    on: '#1c2333',
    soft: '#1c2333',
  },
  fitzone: { text: '#7a5e00', fill: '#f5c400', on: '#1c2333', soft: '#1c2333' },
  sss: { text: '#1e5d61', fill: '#1e5d61', on: '#ffffff', soft: '#d6eaeb' },
  amd: { text: '#172a88', fill: '#172a88', on: '#ffffff', soft: '#dde1f5' },
  huifa: { text: '#014099', fill: '#014099', on: '#ffffff', soft: '#d9e4f5' },
  jhanyu: { text: '#ac4900', fill: '#ee711d', on: '#1c2333', soft: '#1c2333' },
};

function rgb(hex: string) {
  const channels = [1, 3, 5].map((start) =>
    Number.parseInt(hex.slice(start, start + 2), 16),
  );
  return `rgb(${channels.join(', ')})`;
}

async function computedColor(
  locator: Locator,
  property: 'color' | 'background-color',
  hex: string,
) {
  await expect(locator).toHaveCSS(property, rgb(hex));
  return locator.evaluate(
    (element, name) => getComputedStyle(element).getPropertyValue(name),
    property,
  );
}

for (const [slug, tone] of Object.entries(tones)) {
  test(`${slug} applies its work tone and passes axe contrast`, async ({
    isMobile,
    page,
  }) => {
    const width = isMobile ? 390 : 1920;
    await page.setViewportSize({ width, height: isMobile ? 844 : 1080 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/work/${slug}/`);
    await expect(page.locator('html')).toHaveAttribute('data-work-tone', slug);

    const accent = page.locator('.hero-headline .accent').first();
    const arrow = page.locator('.next-arrow');
    const measured = [
      await computedColor(
        page.locator('.site-header .brand svg'),
        'color',
        tone.text,
      ),
      await computedColor(
        page.locator('.site-header [aria-current="page"]'),
        'color',
        tone.text,
      ),
      await computedColor(
        page.locator('.case-hero .case-eyebrow'),
        'color',
        tone.text,
      ),
      await computedColor(
        accent,
        'color',
        slug === 'fitzone' ? '#1c2333' : tone.text,
      ),
      await computedColor(
        page.locator('.overview .case-eyebrow'),
        'color',
        tone.text,
      ),
      await computedColor(arrow, 'background-color', tone.fill),
      await computedColor(arrow.locator('.next-arrow-glyph'), 'color', tone.on),
    ];

    if (slug === 'fitzone') {
      const stroke = rgb(tone.fill);
      await expect(accent).toHaveCSS(
        'background-image',
        `linear-gradient(${stroke}, ${stroke})`,
      );
    }

    // Give axe access to case sections normally deferred until scrolled into view.
    await page.locator('.case-section').evaluateAll((sections) => {
      for (const section of sections) {
        if (section instanceof HTMLElement)
          section.style.contentVisibility = 'visible';
      }
    });
    const { violations } = await new AxeBuilder({ page })
      .withRules(['color-contrast'])
      .analyze();
    expect(violations).toEqual([]);

    const card = page.locator('a.link-card').first();
    await page.keyboard.press('Tab');
    await card.focus();
    await expect(card).toHaveCSS('background-color', rgb(tone.fill));
    await expect(card.locator('strong')).toHaveCSS('color', rgb(tone.on));
    await expect(card.locator('.link-description')).toHaveCSS(
      'color',
      rgb(tone.soft),
    );
    await card.blur();

    if (!isMobile) {
      await card.hover();
      measured.push(await computedColor(card, 'background-color', tone.fill));
      for (const selector of ['strong', '.link-eyebrow', '.link-arrow']) {
        await expect(card.locator(selector)).toHaveCSS('color', rgb(tone.on));
      }
      await expect(card.locator('.link-description')).toHaveCSS(
        'color',
        rgb(tone.soft),
      );
    }

    const nextLink = page.locator(
      '.next-project .case-container > a:not(.back-link)',
    );
    const glyph = arrow.locator('.next-arrow-glyph');
    await nextLink.focus();
    await expect(arrow).toHaveCSS('background-color', rgb('#1c2333'));
    await expect(glyph).toHaveCSS('color', rgb('#ffffff'));
    await nextLink.blur();

    if (!isMobile) {
      await nextLink.hover();
      await expect(arrow).toHaveCSS('background-color', rgb('#1c2333'));
      await expect(glyph).toHaveCSS('color', rgb('#ffffff'));
    }

    process.stdout.write(
      `WORK_TONE | ${slug} | ${width} | ${measured.join(' | ')} |\n`,
    );
  });
}

const siteBlue = 'rgb(31, 59, 214)';
const siteSurfaces = [
  {
    name: 'Home',
    path: '/',
    selector: '.site-header .brand svg',
    property: 'color',
  },
  {
    name: 'About',
    path: '/#about',
    selector: '#about .resume-link',
    property: 'background-color',
  },
  {
    name: 'Resume',
    path: '/resume/',
    selector: '.site-header .brand svg',
    property: 'color',
  },
  {
    name: '404',
    path: '/404/',
    selector: '.not-found-page .resume-link',
    property: 'background-color',
  },
];

for (const { name, path, selector, property } of siteSurfaces) {
  test(`${name} uses site blue`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('html')).not.toHaveAttribute('data-work-tone');
    await expect(page.locator(selector)).toHaveCSS(property, siteBlue);
  });
}

test('the DURO footer uses the site palette', async ({ page }) => {
  await page.goto('/work/hwa-fong/');
  const footer = page.locator('.site-footer');
  await expect(footer).toHaveCSS('--color-bg-brand', '#1f3bd6');
  await expect(footer.locator('.contact-title')).toHaveCSS(
    'color',
    'rgb(255, 255, 255)',
  );
});
