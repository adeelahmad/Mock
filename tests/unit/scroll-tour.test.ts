// The docs home page's scroll tour: its timeline is a pure function of scroll (site/.vitepress/theme/tour.ts).
import { describe, expect, it } from 'vitest';
import { assembled, camera, captionLook, layerLook, stepAt, total, unitsAt, INTRO, OUTRO, type Step } from '../../site/.vitepress/theme/tour';

const steps: Step[] = [
  { id: 'a', shot: 'one', phone: 'p', cam: { x: 30, y: 30, z: 2 }, kicker: '', title: '', body: '', link: '' },
  { id: 'b', shot: 'one', cam: { x: 70, y: 60, z: 1.5 }, kicker: '', title: '', body: '', link: '' },
  { id: 'c', shot: 'two', cam: { x: 50, y: 50, z: 1.2 }, kicker: '', title: '', body: '', link: '' },
];

describe('scroll tour timeline', () => {
  it('maps the track scroll onto units, clamped at both ends', () => {
    expect(unitsAt(100, 1000, 3)).toBe(0);
    expect(unitsAt(-500, 1000, 3)).toBeCloseTo(total(3) / 2);
    expect(unitsAt(-5000, 1000, 3)).toBe(INTRO + 3 + OUTRO);
    expect(unitsAt(0, 0, 3)).toBe(0);
  });
  it('knows the intro, each step and the outro', () => {
    expect(stepAt(0.7, 3).i).toBe(-1);
    expect(stepAt(INTRO + 1.25, 3)).toEqual({ i: 1, s: 0.25 });
    expect(stepAt(INTRO + 3.1, 3).i).toBe(3);
  });
  it('assembles the screen by the end of the intro', () => {
    expect(assembled(0)).toBe(0);
    expect(assembled(INTRO)).toBe(1);
  });
  it('shows one caption at a time', () => {
    expect(captionLook(INTRO + 0.5, 0)).toBe(1);
    expect(captionLook(INTRO + 0.5, 1)).toBe(0);
    expect(captionLook(INTRO + 0.99, 0)).toBeLessThan(0.1);
  });
  it('keeps a screenshot up across steps that share it and crossfades to the next', () => {
    expect(layerLook(INTRO + 1, steps, 'one')).toBe(1);
    expect(layerLook(INTRO + 2.5, steps, 'one')).toBe(0);
    expect(layerLook(INTRO + 2.5, steps, 'two')).toBe(1);
    expect(layerLook(INTRO + 99, steps, 'two')).toBe(1);   // the last screen stays for the outro
    expect(layerLook(INTRO + 1.5, steps, 'p', 'phone')).toBe(0);
  });
  it('zooms into the step\'s focus mid-step and rests at the whole screen at its edges', () => {
    expect(camera(INTRO + 0.6, steps)).toEqual({ x: 30, y: 30, z: 2 });
    expect(camera(INTRO + 0.01, steps).z).toBe(1);
    expect(camera(0.5, steps).z).toBe(1);
  });
});
