import {
  defineConfig,
  presetAttributify,
  presetIcons,
  presetWind3,
  transformerDirectives,
  transformerVariantGroup,
} from 'unocss';
import { LAYOUT_BREAKPOINTS } from './app/theme/breakpoints';
import { colors, paletteCss } from './app/theme/colors';
import { height, layoutCss, minHeight, spacing } from './app/theme/layout';

export default defineConfig({
  presets: [
    presetWind3({
      dark: {
        dark: '[data-theme="dark"]',
        light: '[data-theme="light"]',
      },
    }),
    presetAttributify(),
    presetIcons({ scale: 1.05 }),
  ],
  transformers: [transformerDirectives(), transformerVariantGroup()],
  preflights: [{ getCSS: () => `${paletteCss}\n\n${layoutCss}` }],
  theme: {
    breakpoints: LAYOUT_BREAKPOINTS,
    colors: {
      ...colors,
      /* Filled per instance by Admonition's inline style. */
      callout: 'var(--callout)',
      'callout-bg': 'var(--callout-bg)',
      'callout-title': 'var(--callout-title)',
    },
    spacing,
    height,
    minHeight,
    zIndex: {
      sticky: '100',
      modal: '200',
      popover: '300',
    },
    boxShadow: {
      'rail-active': 'inset 2px 0 0 var(--c-primary)',
      'chip-outline': 'inset 0 0 0 1px var(--c-icon)',
      'radio-dot': 'inset 0 0 0 0.28rem var(--c-primary)',
      'drop-ring': '0 0 0 4px var(--c-primary-soft)',
    },
    /* Singular — uno reads theme[`gridTemplate${Column|Row}`]. */
    gridTemplateColumn: {
      /* The three shell layouts. Sidebar and toc collapse at their breakpoints,
         and the header carries an extra auto column for its actions. */
      docs: 'var(--layout-sidebar) minmax(0,1fr)',
      'docs-toc': 'var(--layout-sidebar) minmax(0,1fr) var(--layout-toc)',
      'docs-header': 'var(--layout-sidebar) minmax(0,1fr) auto',
    },
    fontFamily: {
      display: 'var(--font-display)',
      sans: 'var(--font-sans)',
      mono: 'var(--font-mono)',
    },
    animation: {
      keyframes: {
        'skeleton-shimmer':
          '{0%{background-position:100% 0}100%{background-position:-100% 0}}',
      },
      durations: {
        'skeleton-shimmer': '1.35s',
      },
      timingFns: {
        'skeleton-shimmer': 'ease-in-out',
      },
      counts: {
        'skeleton-shimmer': 'infinite',
      },
    },
  },
  shortcuts: {
    'docs-prose': 'flex flex-col gap-[0.35rem] break-words',
    'docs-title-row':
      'mb-2 flex items-center gap-2 [&>h1]:m-0 [&>h1]:min-w-0 [&>h1]:flex-1 [&>button]:shrink-0 [&>button]:self-center',
    /* Homepage variant: same row as title, but the manual link sits on the right. */
    'docs-home-title-row':
      'mb-2 flex items-center gap-3 [&>h1]:m-0 [&>h1]:min-w-0 [&>h1]:flex-1',
    'docs-kbd':
      'inline-flex h-[1.125rem] min-w-[1.125rem] shrink-0 items-center justify-center rounded-[0.25rem] border border-line bg-panel px-1 font-mono text-[0.6875rem] font-medium leading-none text-muted select-none',
    'docs-figcaption':
      'mt-[-0.15rem] mb-[0.85rem] text-center text-[0.8125rem] leading-[1.45] text-muted',
    'cqu-logo-container':
      'mx-auto my-5 box-border flex h-64 w-64 max-w-full items-center justify-center rounded-[5px] bg-[#eee] p-2.5 [&_img]:m-0 [&_img]:block [&_img]:h-auto [&_img]:max-h-full [&_img]:w-auto [&_img]:max-w-full [&_img]:object-contain',
    'cqu-logo': 'm-0! block h-auto max-h-full w-auto max-w-full object-contain',
    /* Launchpad-style optical blur-dissolve for modal overlays and popups. */
    'modal-backdrop':
      'bg-backdrop opacity-100 backdrop-blur-[4px] transition-[opacity,backdrop-filter] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[starting-style]:opacity-0 data-[starting-style]:backdrop-blur-none data-[ending-style]:opacity-0 data-[ending-style]:backdrop-blur-none data-[ending-style]:duration-[160ms] data-[ending-style]:ease-[cubic-bezier(0.4,0,1,1)] motion-reduce:transition-none',
    'modal-dissolve':
      'scale-100 opacity-100 transition-[opacity,transform,filter] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 data-[starting-style]:blur-[8px] data-[ending-style]:scale-[0.985] data-[ending-style]:opacity-0 data-[ending-style]:blur-[6px] data-[ending-style]:duration-[160ms] data-[ending-style]:ease-[cubic-bezier(0.4,0,1,1)] motion-reduce:transition-none',
    'modal-sheet-dissolve':
      'translate-y-0 opacity-100 transition-[opacity,transform,filter] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[starting-style]:translate-y-2 data-[starting-style]:opacity-0 data-[starting-style]:blur-[6px] data-[ending-style]:translate-y-1.5 data-[ending-style]:opacity-0 data-[ending-style]:blur-[5px] data-[ending-style]:duration-[160ms] data-[ending-style]:ease-[cubic-bezier(0.4,0,1,1)] motion-reduce:transition-none',
    'modal-drawer-dissolve':
      'translate-x-0 opacity-100 transition-[opacity,transform,filter] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[starting-style]:-translate-x-2 data-[starting-style]:opacity-0 data-[starting-style]:blur-[6px] data-[ending-style]:-translate-x-1.5 data-[ending-style]:opacity-0 data-[ending-style]:blur-[5px] data-[ending-style]:duration-[160ms] data-[ending-style]:ease-[cubic-bezier(0.4,0,1,1)] motion-reduce:transition-none',
    /* Anchored popups (Select / Popover) unfold from their trigger origin. */
    'popup-dissolve':
      'origin-[var(--transform-origin)] translate-y-0 scale-100 opacity-100 transition-[opacity,transform,filter] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[starting-style]:scale-[0.96] data-[starting-style]:opacity-0 data-[starting-style]:blur-[4px] data-[starting-style]:data-[side=bottom]:-translate-y-1 data-[starting-style]:data-[side=top]:translate-y-1 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:blur-[3px] data-[ending-style]:duration-[130ms] data-[ending-style]:ease-[cubic-bezier(0.4,0,1,1)] motion-reduce:transition-none',
    /* Smooth border + soft halo transition on form inputs; focus+hover stacks cleanly over hover. */
    'field-focus':
      'border-line shadow-[0_0_0_0px_transparent] transition-[border-color,box-shadow,background-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-rule focus:border-primary focus:shadow-[0_0_0_3px_var(--c-primary-faint)] focus:hover:border-primary focus:hover:shadow-[0_0_0_3px_var(--c-primary-soft)] motion-reduce:transition-none',
    'field-focus-within':
      'border-line shadow-[0_0_0_0px_transparent] transition-[border-color,box-shadow,background-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-rule focus-within:border-primary focus-within:shadow-[0_0_0_3px_var(--c-primary-faint)] focus-within:hover:border-primary focus-within:hover:shadow-[0_0_0_3px_var(--c-primary-soft)] motion-reduce:transition-none',
  },
  // Emitted into HTML via preprocess / markdown — not always visible to the scanner.
  safelist: ['docs-figcaption', 'cqu-logo-container', 'cqu-logo'],
});
