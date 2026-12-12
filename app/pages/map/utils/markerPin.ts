import type { AmapApi } from '../amap';
import { markerCategoryIconMarkup } from '../markerIcons';
import type { MapItem, MapItemCategory } from '../type';

export const MARKER_PIN_SIZE = 36;
export const MARKER_TAP_SLOP_PX = 10;
export const MARKER_TAP_MAX_MS = 600;
const SYNTHETIC_MOUSE_GUARD_MS = 450;

export const MARKER_SCALE = {
  idle: 1,
  hover: 1.4,
  selected: 1.45,
} as const;

type PendingTap = {
  readonly pointerId: number;
  readonly pointerType: string;
  readonly startX: number;
  readonly startY: number;
  readonly startTime: number;
};

export type MarkerPinEventTarget = Pick<
  EventTarget,
  'addEventListener' | 'removeEventListener'
>;

export type MarkerPinInteractionOptions = {
  readonly onSelect: () => void;
  readonly onHoverStart: () => void;
  readonly onHoverEnd: () => void;
  readonly globalTarget?: MarkerPinEventTarget;
  readonly now?: () => number;
};

const markerPinMarkup = (category: MapItemCategory) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" aria-hidden="true" style="display:block;filter:drop-shadow(0 1px 2px rgb(15 23 42 / .2))">
    <path d="M12 2c-3.87 0-7 3.13-7 7 0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7Z" fill="var(--c-panel)" stroke="var(--map-pin-outline,var(--c-icon))" stroke-width="1" stroke-linejoin="round" style="transition:stroke 160ms ease"/>
  </svg>${markerCategoryIconMarkup(category)}`;

export const applyMarkerPinState = (
  root: HTMLDivElement,
  selected: boolean,
) => {
  const body = root.querySelector<HTMLDivElement>('[data-map-pin-body]');
  if (!body) return;
  body.dataset.selected = selected ? 'true' : 'false';
  body.style.setProperty(
    '--map-pin-outline',
    selected ? 'var(--c-primary)' : 'var(--c-icon)',
  );
  body.style.transform = `scale(${
    selected ? MARKER_SCALE.selected : MARKER_SCALE.idle
  })`;
};

export const applyMarkerPinHover = (root: HTMLDivElement, hovered: boolean) => {
  const body = root.querySelector<HTMLDivElement>('[data-map-pin-body]');
  if (!body) return;
  const selected = body.dataset.selected === 'true';
  body.style.transform = `scale(${
    selected
      ? MARKER_SCALE.selected
      : hovered
        ? MARKER_SCALE.hover
        : MARKER_SCALE.idle
  })`;
};

export const createMarkerPin = (
  item: MapItem,
  selected: boolean,
): HTMLDivElement => {
  const root = document.createElement('div');
  root.className =
    "group relative flex h-9 w-9 cursor-pointer touch-none items-end justify-center outline-none before:absolute before:-inset-1 before:content-['']";
  root.style.setProperty('-webkit-tap-highlight-color', 'transparent');
  root.style.userSelect = 'none';
  root.dataset.mapItemId = item.id;

  const body = document.createElement('div');
  body.dataset.mapPinBody = 'true';
  body.dataset.selected = selected ? 'true' : 'false';
  body.style.setProperty(
    '--map-pin-outline',
    selected ? 'var(--c-primary)' : 'var(--c-icon)',
  );
  body.className =
    'pointer-events-none relative h-9 w-9 origin-bottom transition-transform duration-200 ease-out will-change-transform';
  body.style.transform = `scale(${
    selected ? MARKER_SCALE.selected : MARKER_SCALE.idle
  })`;
  body.innerHTML = markerPinMarkup(item.category);
  root.appendChild(body);
  return root;
};

type PointerLikeEvent = Event & {
  readonly pointerId?: number;
  readonly pointerType?: string;
  readonly isPrimary?: boolean;
  readonly button?: number;
  readonly clientX?: number;
  readonly clientY?: number;
};

/**
 * 高德 2.0 对自定义 content Marker 的 touch 判定有两个缺陷：
 * 1. touchmove 位移 > 1px 就判为拖拽并丢弃点击；
 * 2. touchstart 不调 preventDefault，位移 <= 1px 时 touchend 与后续合成鼠标事件会
 *    双发 click（把选中瞬间 toggle 回未选中），并伪造 mouseover 让触屏悬出气泡。
 * 这里直接在图钉 DOM 上用 PointerEvent 识别轻点与纯鼠标悬停，绕开高德的覆盖物事件。
 */
export const bindMarkerPinInteractions = (
  root: MarkerPinEventTarget,
  {
    onSelect,
    onHoverStart,
    onHoverEnd,
    globalTarget = window,
    now = () => performance.now(),
  }: MarkerPinInteractionOptions,
): (() => void) => {
  let pendingTap: PendingTap | null = null;
  let suppressSyntheticMouseUntil = -Infinity;

  const detachGlobalListeners = () => {
    globalTarget.removeEventListener('pointerdown', onGlobalPointerDown);
    globalTarget.removeEventListener('pointerup', onGlobalPointerUp);
    globalTarget.removeEventListener('pointercancel', onGlobalPointerCancel);
  };

  const cancelPendingTap = () => {
    if (!pendingTap) return;
    pendingTap = null;
    detachGlobalListeners();
  };

  const onGlobalPointerDown: EventListener = (rawEvent) => {
    const event = rawEvent as PointerLikeEvent;
    if (pendingTap && (event.pointerId ?? 0) !== pendingTap.pointerId) {
      cancelPendingTap();
    }
  };

  const onGlobalPointerUp: EventListener = (rawEvent) => {
    const event = rawEvent as PointerLikeEvent;
    if (!pendingTap || (event.pointerId ?? 0) !== pendingTap.pointerId) return;
    const tap = pendingTap;
    cancelPendingTap();

    const endTime = now();
    const distance = Math.hypot(
      (event.clientX ?? tap.startX) - tap.startX,
      (event.clientY ?? tap.startY) - tap.startY,
    );
    if (distance > MARKER_TAP_SLOP_PX) return;
    if (endTime - tap.startTime > MARKER_TAP_MAX_MS) return;

    if (tap.pointerType !== 'mouse') {
      suppressSyntheticMouseUntil = endTime + SYNTHETIC_MOUSE_GUARD_MS;
    }
    onSelect();
  };

  const onGlobalPointerCancel: EventListener = (rawEvent) => {
    const event = rawEvent as PointerLikeEvent;
    if (!pendingTap || (event.pointerId ?? 0) !== pendingTap.pointerId) return;
    cancelPendingTap();
  };

  const onPointerDown: EventListener = (rawEvent) => {
    const event = rawEvent as PointerLikeEvent;
    const pointerType = event.pointerType ?? 'mouse';
    const currentTime = now();

    if (pointerType === 'mouse' && currentTime < suppressSyntheticMouseUntil) {
      return;
    }
    if (event.isPrimary === false) {
      cancelPendingTap();
      return;
    }
    if (pointerType === 'mouse' && (event.button ?? 0) !== 0) return;

    cancelPendingTap();
    pendingTap = {
      pointerId: event.pointerId ?? 0,
      pointerType,
      startX: event.clientX ?? 0,
      startY: event.clientY ?? 0,
      startTime: currentTime,
    };
    globalTarget.addEventListener('pointerdown', onGlobalPointerDown);
    globalTarget.addEventListener('pointerup', onGlobalPointerUp);
    globalTarget.addEventListener('pointercancel', onGlobalPointerCancel);
  };

  const onTouchEnd: EventListener = (event) => {
    // 仅在刚确认为有效触屏轻点时阻止合成 mousedown/click，避免高德 mousedown
    // 调用 cancelMapAnimate() 打断选中后的 panTo 平移动画；不调 stopPropagation，
    // 让高德绑在 document 上的 touchend 正常回收拖拽监听。
    if (now() < suppressSyntheticMouseUntil && event.cancelable) {
      event.preventDefault();
    }
  };

  const onPointerEnter: EventListener = (rawEvent) => {
    const event = rawEvent as PointerLikeEvent;
    if (event.pointerType !== 'mouse') return;
    if (now() < suppressSyntheticMouseUntil) return;
    onHoverStart();
  };

  const onPointerLeave: EventListener = (rawEvent) => {
    const event = rawEvent as PointerLikeEvent;
    if (event.pointerType !== 'mouse') return;
    onHoverEnd();
  };

  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('touchend', onTouchEnd, { passive: false });
  root.addEventListener('pointerenter', onPointerEnter);
  root.addEventListener('pointerleave', onPointerLeave);

  return () => {
    cancelPendingTap();
    root.removeEventListener('pointerdown', onPointerDown);
    root.removeEventListener('touchend', onTouchEnd);
    root.removeEventListener('pointerenter', onPointerEnter);
    root.removeEventListener('pointerleave', onPointerLeave);
  };
};

/** 高德的 offset 是 content 左上角相对图钉尖坐标的位移。 */
export const markerOffset = (api: AmapApi) =>
  new api.Pixel(-MARKER_PIN_SIZE / 2, -MARKER_PIN_SIZE);
