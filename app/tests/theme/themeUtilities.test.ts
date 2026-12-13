import { createGenerator } from 'unocss';
import { describe, expect, it } from 'vite-plus/test';
import config from '../../../uno.config';

/**
 * A theme entry under the wrong key fails silently: the class is simply never
 * generated and the element renders unstyled. That has bitten us three times
 * (`bg-primary-faint`, `grid-cols-*` under the plural key, `h-header` where
 * only spacing was set). So: take every name the theme defines, build the
 * utility it promises, and check something came out.
 */

const theme = config.theme as Record<string, Record<string, unknown>>;

const kebab = (s: string) =>
  s.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);

const names = (key: string) => Object.keys(theme[key] ?? {});

/** Theme keys uno actually reads. A typo here means the whole group is dead. */
const GROUPS: Array<[key: string, prefix: string]> = [
  ['colors', 'text-'],
  ['spacing', 'gap-'],
  ['height', 'h-'],
  ['minHeight', 'min-h-'],
  ['zIndex', 'z-'],
  ['gridTemplateColumn', 'grid-cols-'],
  ['boxShadow', 'shadow-'],
];

describe('theme utilities', () => {
  it.each(GROUPS)('%s is a key uno reads', (key) => {
    expect(names(key).length).toBeGreaterThan(0);
  });

  it('generates a class for every theme entry', async () => {
    const uno = await createGenerator(config);
    const dead: string[] = [];

    for (const [key, prefix] of GROUPS) {
      for (const name of names(key)) {
        const cls = `${prefix}${kebab(name)}`;
        const { css } = await uno.generate(cls, { preflights: false });
        if (!css.includes('{')) dead.push(cls);
      }
    }

    expect(dead).toEqual([]);
  });

  it('generates the shortcuts', async () => {
    const uno = await createGenerator(config);
    const dead: string[] = [];

    for (const name of Object.keys(config.shortcuts ?? {})) {
      const { css } = await uno.generate(name, { preflights: false });
      if (!css.includes('{')) dead.push(name);
    }

    expect(dead).toEqual([]);
  });

  it('keeps focused field border higher specificity than hover border', async () => {
    const uno = await createGenerator(config);
    const { css } = await uno.generate(
      [
        'field-focus',
        'field-focus-within',
        'focus-visible:hover:border-primary',
        'data-[popup-open]:hover:border-primary',
      ],
      { preflights: false },
    );

    expect(css).toContain(
      '.field-focus:hover:focus{border-color:var(--c-primary)',
    );
    expect(css).toContain(
      '.field-focus-within:hover:focus-within{border-color:var(--c-primary)',
    );
    expect(css).toContain(':hover:focus-visible{border-color:var(--c-primary)');
    expect(css).toContain(
      ':hover[data-popup-open]{border-color:var(--c-primary)',
    );
  });
});
