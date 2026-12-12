import { describe, expect, it } from 'vite-plus/test';
import {
  constrainPosition,
  rotationFromSteps,
} from '~/components/ui/image-preview';

describe('rotationFromSteps', () => {
  it('normalizes repeated quarter turns without accumulating full rotations', () => {
    expect([0, 1, 2, 3, 4].map(rotationFromSteps)).toEqual([
      0, 90, 180, -90, 0,
    ]);
    expect([0, -1, -2, -3, -4].map(rotationFromSteps)).toEqual([
      0, -90, 180, 90, 0,
    ]);
  });
});

describe('constrainPosition', () => {
  it('swaps width and height bounds on 90/270 degree rotations', () => {
    const viewer = { clientWidth: 400, clientHeight: 400 };
    const image = { offsetWidth: 400, offsetHeight: 200 };

    const upright = constrainPosition({ x: 999, y: 999 }, 2, viewer, image, 0);
    const rotated = constrainPosition({ x: 999, y: 999 }, 2, viewer, image, 1);

    expect(upright).toEqual({ x: 224, y: 24 });
    expect(rotated).toEqual({ x: 24, y: 224 });
  });
});
