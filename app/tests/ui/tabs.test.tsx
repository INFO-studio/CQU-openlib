import { renderToStaticMarkup } from 'react-dom/server';
import { createGenerator } from 'unocss';
import { describe, expect, it } from 'vite-plus/test';
import {
  computeComfortScrollLeft,
  resolveScrollEdges,
  resolveScrollMaskVars,
  Tabs,
  wheelToHorizontalDelta,
} from '~/components/ui/tabs';
import config from '../../../uno.config';

describe('Tabs scroll helpers', () => {
  it('computes edge overflow flags and smooth mask custom property stops', () => {
    const none = resolveScrollEdges({
      scrollLeft: 0,
      clientWidth: 400,
      scrollWidth: 400,
    });
    expect(none).toEqual({
      canLeft: false,
      canRight: false,
      hasOverflow: false,
    });
    expect(resolveScrollMaskVars(none)).toEqual({
      '--tabs-mask-l-clear': '0px',
      '--tabs-mask-l-fade': '0px',
      '--tabs-mask-r-clear': '0px',
      '--tabs-mask-r-fade': '0px',
    });

    const rightOnly = resolveScrollEdges({
      scrollLeft: 0,
      clientWidth: 320,
      scrollWidth: 780,
    });
    expect(rightOnly).toEqual({
      canLeft: false,
      canRight: true,
      hasOverflow: true,
    });
    expect(resolveScrollMaskVars(rightOnly)).toEqual({
      '--tabs-mask-l-clear': '0px',
      '--tabs-mask-l-fade': '0px',
      '--tabs-mask-r-clear': '26px',
      '--tabs-mask-r-fade': '52px',
    });

    const both = resolveScrollEdges({
      scrollLeft: 120,
      clientWidth: 320,
      scrollWidth: 780,
    });
    expect(both).toEqual({
      canLeft: true,
      canRight: true,
      hasOverflow: true,
    });
    expect(resolveScrollMaskVars(both)).toEqual({
      '--tabs-mask-l-clear': '26px',
      '--tabs-mask-l-fade': '52px',
      '--tabs-mask-r-clear': '26px',
      '--tabs-mask-r-fade': '52px',
    });

    const leftOnly = resolveScrollEdges({
      scrollLeft: 460,
      clientWidth: 320,
      scrollWidth: 780,
    });
    expect(leftOnly).toEqual({
      canLeft: true,
      canRight: false,
      hasOverflow: true,
    });
    expect(resolveScrollMaskVars(leftOnly)).toEqual({
      '--tabs-mask-l-clear': '26px',
      '--tabs-mask-l-fade': '52px',
      '--tabs-mask-r-clear': '0px',
      '--tabs-mask-r-fade': '0px',
    });
  });

  it('keeps tabs inside the comfort zone steady while revealing clipped edge tabs', () => {
    // Already comfortably visible in the middle -> do not shift under the pointer
    expect(
      computeComfortScrollLeft({
        tabLeft: 140,
        tabWidth: 72,
        scrollLeft: 40,
        clientWidth: 400,
        scrollWidth: 900,
        isFirst: false,
        isLast: false,
      }),
    ).toBeNull();

    // Partially clipped near right edge -> scroll forward with peek padding (64px)
    expect(
      computeComfortScrollLeft({
        tabLeft: 390,
        tabWidth: 80,
        scrollLeft: 100,
        clientWidth: 400,
        scrollWidth: 900,
        isFirst: false,
        isLast: false,
      }),
    ).toBe(134);

    // Partially clipped near left edge -> scroll backward with peek padding (64px)
    expect(
      computeComfortScrollLeft({
        tabLeft: 120,
        tabWidth: 80,
        scrollLeft: 100,
        clientWidth: 400,
        scrollWidth: 900,
        isFirst: false,
        isLast: false,
      }),
    ).toBe(56);

    // First and last tabs snap cleanly to container bounds
    expect(
      computeComfortScrollLeft({
        tabLeft: 0,
        tabWidth: 72,
        scrollLeft: 80,
        clientWidth: 400,
        scrollWidth: 900,
        isFirst: true,
        isLast: false,
      }),
    ).toBe(0);

    expect(
      computeComfortScrollLeft({
        tabLeft: 820,
        tabWidth: 80,
        scrollLeft: 450,
        clientWidth: 400,
        scrollWidth: 900,
        isFirst: false,
        isLast: true,
      }),
    ).toBe(500);
  });

  it('maps vertical mouse wheel to horizontal scroll only while overflow can consume it', () => {
    // Non-overflowing list lets page scroll normally
    expect(
      wheelToHorizontalDelta({
        deltaX: 0,
        deltaY: 48,
        deltaMode: 0,
        scrollLeft: 0,
        clientWidth: 400,
        scrollWidth: 400,
      }),
    ).toBeNull();

    // Native horizontal trackpad swipe is left untouched
    expect(
      wheelToHorizontalDelta({
        deltaX: 60,
        deltaY: 12,
        deltaMode: 0,
        scrollLeft: 40,
        clientWidth: 400,
        scrollWidth: 900,
      }),
    ).toBeNull();

    // Vertical mouse wheel scrolls horizontally when space remains
    expect(
      wheelToHorizontalDelta({
        deltaX: 0,
        deltaY: 48,
        deltaMode: 0,
        scrollLeft: 40,
        clientWidth: 400,
        scrollWidth: 900,
      }),
    ).toBe(48);

    // Line-mode wheel (Firefox) converts lines to pixels
    expect(
      wheelToHorizontalDelta({
        deltaX: 0,
        deltaY: 3,
        deltaMode: 1,
        scrollLeft: 0,
        clientWidth: 400,
        scrollWidth: 900,
      }),
    ).toBe(84);

    // At the end of the list, release wheel back to vertical page scrolling
    expect(
      wheelToHorizontalDelta({
        deltaX: 0,
        deltaY: 48,
        deltaMode: 0,
        scrollLeft: 500,
        clientWidth: 400,
        scrollWidth: 900,
      }),
    ).toBeNull();
  });
});

describe('Tabs markup and UnoCSS utilities', () => {
  it('renders accessible tablist and keeps all panels mounted for static HTML', () => {
    expect(renderToStaticMarkup(<Tabs items={[]} />)).toBe('');

    const html = renderToStaticMarkup(
      <Tabs
        items={[
          { key: 'a', title: '大一上', children: <p>课程甲</p> },
          { key: 'b', title: '大一下', children: <p>课程乙</p> },
        ]}
      />,
    );

    expect(html).toContain('role="tablist"');
    expect((html.match(/role="tab"/g) ?? []).length).toBe(2);
    expect((html.match(/role="tabpanel"/g) ?? []).length).toBe(2);
    expect(html).toContain('课程甲');
    expect(html).toContain('课程乙');

    const navOnlyHtml = renderToStaticMarkup(
      <Tabs
        value={1}
        ariaLabel="站点大类"
        items={[
          { key: 'course', title: '课程' },
          { key: 'map', title: '地图', render: <a href="/map">地图</a> },
        ]}
      />,
    );
    expect(navOnlyHtml).toContain('aria-label="站点大类"');
    expect(navOnlyHtml).toContain('href="/map"');
    expect(navOnlyHtml).not.toContain('role="tabpanel"');
  });

  it('generates valid CSS for every utility class used in Tabs', async () => {
    const uno = await createGenerator(config);
    const utilities = [
      'data-[activation-direction=none]:transition-none',
      'aria-selected:text-ink',
      'aria-selected:[&_svg]:text-primary',
      'hover:[&_svg]:text-icon-strong',
      'group-hover/tab:bg-mist',
      'group-aria-selected/tab:group-hover/tab:bg-primary-faint',
      'group-active/tab:scale-[0.97]',
      'data-[starting-style]:opacity-0',
      'data-[starting-style]:data-[activation-direction=right]:translate-x-2',
      'data-[starting-style]:data-[activation-direction=left]:-translate-x-2',
      'data-[ending-style]:pointer-events-none',
      'data-[ending-style]:absolute',
      'data-[ending-style]:opacity-0',
      'data-[ending-style]:duration-[140ms]',
      'data-[ending-style]:ease-[cubic-bezier(0.4,0,1,1)]',
      'data-[ending-style]:data-[activation-direction=right]:-translate-x-1.5',
      'data-[ending-style]:data-[activation-direction=left]:translate-x-1.5',
      '[&:not([hidden])]:flow-root',
      '[&>:first-child]:mt-0',
      '[&>:last-child]:mb-0',
    ];

    const generated = await Promise.all(
      utilities.map(async (cls) => ({
        cls,
        css: (await uno.generate(cls, { preflights: false })).css,
      })),
    );
    const dead = generated
      .filter(({ css }) => !css.includes('{'))
      .map(({ cls }) => cls);

    expect(dead).toEqual([]);

    const compoundGroup = generated.find(
      ({ cls }) =>
        cls === 'group-aria-selected/tab:group-hover/tab:bg-primary-faint',
    );
    expect(compoundGroup?.css).toContain('[aria-selected="true"]');
    expect(compoundGroup?.css).toContain(':hover');
  });
});
