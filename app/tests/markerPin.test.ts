import { describe, expect, it } from 'vite-plus/test';
import {
  bindMarkerPinInteractions,
  MARKER_TAP_MAX_MS,
  MARKER_TAP_SLOP_PX,
} from '~/pages/map/utils/markerPin';

type PointerEventFields = {
  readonly pointerId?: number;
  readonly pointerType?: string;
  readonly isPrimary?: boolean;
  readonly button?: number;
  readonly clientX?: number;
  readonly clientY?: number;
  readonly cancelable?: boolean;
};

const createPointerLikeEvent = (
  type: string,
  { cancelable = true, ...fields }: PointerEventFields = {},
): Event => Object.assign(new Event(type, { cancelable }), fields);

const setupPinHarness = () => {
  const root = new EventTarget();
  const globalTarget = new EventTarget();
  let clock = 1_000;
  let selects = 0;
  let hoverStarts = 0;
  let hoverEnds = 0;

  const dispose = bindMarkerPinInteractions(root, {
    globalTarget,
    now: () => clock,
    onSelect: () => {
      selects += 1;
    },
    onHoverStart: () => {
      hoverStarts += 1;
    },
    onHoverEnd: () => {
      hoverEnds += 1;
    },
  });

  return {
    root,
    globalTarget,
    dispose,
    advance: (ms: number) => {
      clock += ms;
    },
    counts: () => ({ selects, hoverStarts, hoverEnds }),
  };
};

describe('bindMarkerPinInteractions', () => {
  it('selects once on a touch tap with slight finger drift and suppresses synthetic mouse follow-ups', () => {
    const { root, globalTarget, advance, counts } = setupPinHarness();

    root.dispatchEvent(
      createPointerLikeEvent('pointerdown', {
        pointerId: 5,
        pointerType: 'touch',
        isPrimary: true,
        clientX: 200,
        clientY: 300,
      }),
    );
    advance(80);
    globalTarget.dispatchEvent(
      createPointerLikeEvent('pointerup', {
        pointerId: 5,
        pointerType: 'touch',
        isPrimary: true,
        clientX: 200 + 4,
        clientY: 300 + 5,
      }),
    );

    const touchEnd = createPointerLikeEvent('touchend', { cancelable: true });
    root.dispatchEvent(touchEnd);
    expect(touchEnd.defaultPrevented).toBe(true);

    // 即使某些 WebView 仍补发合成鼠标事件，也不应二次 toggle 或弹悬停气泡。
    advance(20);
    root.dispatchEvent(
      createPointerLikeEvent('pointerenter', { pointerType: 'mouse' }),
    );
    root.dispatchEvent(
      createPointerLikeEvent('pointerdown', {
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        clientX: 204,
        clientY: 305,
      }),
    );
    globalTarget.dispatchEvent(
      createPointerLikeEvent('pointerup', {
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        clientX: 204,
        clientY: 305,
      }),
    );

    expect(counts()).toEqual({ selects: 1, hoverStarts: 0, hoverEnds: 0 });
  });

  it('never triggers hover tips for touch or pen pointers', () => {
    const { root, counts } = setupPinHarness();

    root.dispatchEvent(
      createPointerLikeEvent('pointerenter', { pointerType: 'touch' }),
    );
    root.dispatchEvent(
      createPointerLikeEvent('pointerleave', { pointerType: 'touch' }),
    );
    root.dispatchEvent(
      createPointerLikeEvent('pointerenter', { pointerType: 'pen' }),
    );
    root.dispatchEvent(
      createPointerLikeEvent('pointerleave', { pointerType: 'pen' }),
    );

    expect(counts()).toEqual({ selects: 0, hoverStarts: 0, hoverEnds: 0 });
  });

  it('ignores map pans that start on a marker pin', () => {
    const { root, globalTarget, advance, counts } = setupPinHarness();

    root.dispatchEvent(
      createPointerLikeEvent('pointerdown', {
        pointerId: 3,
        pointerType: 'touch',
        isPrimary: true,
        clientX: 100,
        clientY: 100,
      }),
    );
    advance(120);
    globalTarget.dispatchEvent(
      createPointerLikeEvent('pointerup', {
        pointerId: 3,
        pointerType: 'touch',
        isPrimary: true,
        clientX: 100 + MARKER_TAP_SLOP_PX + 1,
        clientY: 100,
      }),
    );

    const touchEnd = createPointerLikeEvent('touchend', { cancelable: true });
    root.dispatchEvent(touchEnd);
    expect(touchEnd.defaultPrevented).toBe(false);
    expect(counts().selects).toBe(0);
  });

  it('cancels pending tap when a second finger joins for pinch-zoom or on long press', () => {
    const { root, globalTarget, advance, counts } = setupPinHarness();

    root.dispatchEvent(
      createPointerLikeEvent('pointerdown', {
        pointerId: 1,
        pointerType: 'touch',
        isPrimary: true,
        clientX: 120,
        clientY: 160,
      }),
    );
    globalTarget.dispatchEvent(
      createPointerLikeEvent('pointerdown', {
        pointerId: 2,
        pointerType: 'touch',
        isPrimary: false,
        clientX: 220,
        clientY: 260,
      }),
    );
    globalTarget.dispatchEvent(
      createPointerLikeEvent('pointerup', {
        pointerId: 1,
        pointerType: 'touch',
        isPrimary: true,
        clientX: 120,
        clientY: 160,
      }),
    );

    // 长按超过阈值同样不判为轻点选中。
    root.dispatchEvent(
      createPointerLikeEvent('pointerdown', {
        pointerId: 7,
        pointerType: 'touch',
        isPrimary: true,
        clientX: 120,
        clientY: 160,
      }),
    );
    advance(MARKER_TAP_MAX_MS + 1);
    globalTarget.dispatchEvent(
      createPointerLikeEvent('pointerup', {
        pointerId: 7,
        pointerType: 'touch',
        isPrimary: true,
        clientX: 120,
        clientY: 160,
      }),
    );

    expect(counts().selects).toBe(0);
  });

  it('supports desktop mouse hover, primary click, and cleanup disposal', () => {
    const { root, globalTarget, advance, dispose, counts } = setupPinHarness();

    root.dispatchEvent(
      createPointerLikeEvent('pointerenter', { pointerType: 'mouse' }),
    );
    // 右键不应选中。
    root.dispatchEvent(
      createPointerLikeEvent('pointerdown', {
        pointerId: 1,
        pointerType: 'mouse',
        button: 2,
        clientX: 50,
        clientY: 50,
      }),
    );
    globalTarget.dispatchEvent(
      createPointerLikeEvent('pointerup', {
        pointerId: 1,
        pointerType: 'mouse',
        button: 2,
        clientX: 50,
        clientY: 50,
      }),
    );
    // 左键正常选中。
    root.dispatchEvent(
      createPointerLikeEvent('pointerdown', {
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        clientX: 50,
        clientY: 50,
      }),
    );
    advance(40);
    globalTarget.dispatchEvent(
      createPointerLikeEvent('pointerup', {
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        clientX: 52,
        clientY: 51,
      }),
    );
    root.dispatchEvent(
      createPointerLikeEvent('pointerleave', { pointerType: 'mouse' }),
    );

    expect(counts()).toEqual({ selects: 1, hoverStarts: 1, hoverEnds: 1 });

    // dispose 后正在进行的手势与后续事件均不再生效。
    root.dispatchEvent(
      createPointerLikeEvent('pointerdown', {
        pointerId: 9,
        pointerType: 'mouse',
        button: 0,
        clientX: 50,
        clientY: 50,
      }),
    );
    dispose();
    globalTarget.dispatchEvent(
      createPointerLikeEvent('pointerup', {
        pointerId: 9,
        pointerType: 'mouse',
        button: 0,
        clientX: 50,
        clientY: 50,
      }),
    );
    root.dispatchEvent(
      createPointerLikeEvent('pointerenter', { pointerType: 'mouse' }),
    );

    expect(counts()).toEqual({ selects: 1, hoverStarts: 1, hoverEnds: 1 });
  });
});
