import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const tokensCss = readFileSync(
  new URL('../../src/styles/tokens.css', import.meta.url),
  'utf8',
);
const slugs = readdirSync(
  new URL('../../src/content/projects/', import.meta.url),
)
  .filter((file) => file.endsWith('.yaml'))
  .map((file) => file.slice(0, -'.yaml'.length));
const tokens = new Map(
  Array.from(
    tokensCss.matchAll(/--(tone-[\w-]+):\s*(#(?:[\da-f]{3}|[\da-f]{6}));/gu),
    (match) => [match[1], match[2]],
  ),
);

function luminance(hex: string) {
  const channel = (start: number) => {
    const srgb = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function expectContrast(foreground: string, background: string, label: string) {
  const a = luminance(foreground);
  const b = luminance(background);
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  expect(
    ratio,
    `${label}: ${foreground} on ${background}`,
  ).toBeGreaterThanOrEqual(4.5);
}

describe('work tone primitives', () => {
  it.each(slugs)('%s has a complete, accessible tone', (slug) => {
    const tone = (role: string) => {
      const name = `tone-${slug}-${role}`;
      const color = tokens.get(name);
      if (!color) throw new Error(`Missing or invalid --${name}`);
      return color.length === 4 ? color.replace(/[\da-f]/gu, '$&$&') : color;
    };

    const fill = tone('fill');
    const text = tone('text');
    const on = tone('on');
    const soft = tone('soft');
    tone('hover');

    for (const surface of ['#ffffff', '#f3f3f3', '#e6e6e6']) {
      expectContrast(text, surface, `${slug} text`);
    }
    expectContrast(on, fill, `${slug} on`);
    expectContrast(soft, fill, `${slug} soft`);
  });
});
