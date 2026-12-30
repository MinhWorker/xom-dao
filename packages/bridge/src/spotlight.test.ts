// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSpotlight, joinSpots, type LightBox, placeNote } from './spotlight.js';

const corner = { width: 156, height: 52 };
const size = { w: 300, h: 90 };
const cross = (a: LightBox, b: LightBox) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('the note beside the spot', () => {
  it('stays in the window, off the spot and off the corner', () => {
    for (const view of [
      { w: 844, h: 390 },
      { w: 640, h: 360 },
      { w: 390, h: 844 },
    ])
      for (let x = 0; x <= view.w - 60; x += 30)
        for (let y = 0; y <= view.h - 50; y += 30) {
          const spot = { x, y, w: 60, h: 50 };
          const note = { ...placeNote([spot], size, view, corner), ...size };
          expect(note.x).toBeGreaterThanOrEqual(0);
          expect(note.y).toBeGreaterThanOrEqual(0);
          expect(note.x + note.w).toBeLessThanOrEqual(view.w);
          expect(note.y + note.h).toBeLessThanOrEqual(view.h);
          expect(cross(note, spot)).toBe(false);
          expect(cross(note, { x: view.w - 156, y: 0, w: 156, h: 52 })).toBe(false);
        }
  });
});

describe('the spotlight', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  const press = (target: Element, x: number, y: number) =>
    target.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y,
        detail: 1,
      }),
    );

  it('lets touches through to the lit spot alone', () => {
    const button = document.createElement('button');
    document.body.append(button);
    const pressed = vi.fn();
    button.addEventListener('click', pressed);
    const light = createSpotlight();
    light.show({ id: 'a', text: 'Chạm', at: { x: 100, y: 100, w: 50, h: 50 } });
    press(button, 10, 10);
    expect(pressed).not.toHaveBeenCalled();
    press(button, 120, 120);
    expect(pressed).toHaveBeenCalledTimes(1);
    // A canvas may fill the window: what counts is the finger, not the middle of what it is on.
    const down = vi.fn();
    button.addEventListener('pointerdown', down);
    for (const x of [10, 120])
      button.dispatchEvent(
        new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: x, clientY: x }),
      );
    expect(down).toHaveBeenCalledTimes(1);
    light.show({ id: 'gone', text: 'Chưa có', at: '#nowhere' });
    press(button, 10, 10);
    expect(pressed).toHaveBeenCalledTimes(2);
    const two = [100, 300].map((x) => ({ x, y: 100, w: 50, h: 50 }));
    light.show({ id: 'two', text: 'Kéo sang', at: () => two, hand: 'drag' });
    press(button, 200, 120);
    expect(pressed).toHaveBeenCalledTimes(2);
    press(button, 320, 120);
    expect(pressed).toHaveBeenCalledTimes(3);
    light.show({ id: 'b', text: 'Cứ chơi', open: true });
    press(button, 10, 10);
    expect(pressed).toHaveBeenCalledTimes(4);
    light.remove();
    press(button, 10, 10);
    expect(pressed).toHaveBeenCalledTimes(5);
  });

  it('goes on from a step to read by a touch anywhere, but not at once', () => {
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const light = createSpotlight();
    const onNext = vi.fn();
    light.show({ id: 'a', text: 'Đọc', next: 'Tiếp', onNext });
    press(document.body, 5, 5);
    expect(onNext).not.toHaveBeenCalled();
    now += 1000;
    press(document.body, 5, 5);
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(light.id).toBe('a');
    light.show(null);
    expect(light.id).toBeNull();
    light.remove();
  });
});

describe('joinSpots', () => {
  it('makes one of those that overlap, also through a third', () => {
    const a = { x: 0, y: 0, w: 10, h: 10 };
    const b = { x: 15, y: 0, w: 10, h: 10 };
    const far = { x: 100, y: 0, w: 10, h: 10 };
    expect(joinSpots([a, b, far])).toEqual([a, b, far]);
    expect(joinSpots([a, b, far, { x: 5, y: 5, w: 12, h: 10 }])).toEqual([
      far,
      { x: 0, y: 0, w: 25, h: 15 },
    ]);
  });
});
