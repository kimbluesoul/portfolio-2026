import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const resumeUrl = new URL('../../src/content/resume.yaml', import.meta.url);
const resumeSource = readFileSync(resumeUrl, 'utf8');

describe('resume content', () => {
  it('matches the Home About tools and skills in order', () => {
    const siteSource = readFileSync(
      new URL('../../src/content/site.yaml', import.meta.url),
      'utf8',
    );
    const about = siteSource.split('\n  about:')[1]?.split(/\n {2}\w+:/u)[0];
    const resumeSkills = resumeSource
      .split('\n  skills:')[1]
      ?.split(/\n {2}\w+:/u)[0];

    for (const group of ['TOOLS', 'SKILLS']) {
      const homeList = about?.match(
        new RegExp(
          `^ {4}${group.toLowerCase()}:\r?\n((?: {6}- [^\r\n]+\r?\n)+)`,
          'mu',
        ),
      )?.[1];
      const resumeList = resumeSkills?.match(
        new RegExp(
          `^ {6}- label: ${group}\r?\n {8}tags:\r?\n((?: {10}- [^\r\n]+\r?\n)+)`,
          'mu',
        ),
      )?.[1];

      expect(homeList, `Missing Home About ${group}`).toBeDefined();
      expect(resumeList, `Missing resume ${group}`).toBeDefined();
      expect(homeList?.trim().split(/\r?\n\s*/u)).toEqual(
        resumeList?.trim().split(/\r?\n\s*/u),
      );
    }
  });

  it('contains no CJK radical code points copied from the PDF text layer', () => {
    expect(resumeSource).not.toMatch(/[\u2e80-\u2fdf]/u);
  });

  it('lists exactly three personal projects', () => {
    const section = resumeSource
      .split('\n  personalProjects:')[1]
      ?.split(/\n {2}\w+:/u)[0];
    expect(section?.match(/^ {6}- /gmu)).toHaveLength(3);
  });

  it('links exactly six existing project slugs', () => {
    const slugs = [
      ...resumeSource.matchAll(/^\s+slug:\s+([a-z0-9-]+)$/gmu),
    ].map(([, slug]) => slug);

    expect(slugs).toHaveLength(6);
    expect(new Set(slugs).size).toBe(6);
    for (const slug of slugs) {
      expect(
        existsSync(
          new URL(`../../src/content/projects/${slug}.yaml`, import.meta.url),
        ),
        `Missing project content for ${slug}`,
      ).toBe(true);
    }
  });
});
