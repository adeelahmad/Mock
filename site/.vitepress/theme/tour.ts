// The home page's scroll tour: an apple.com-style walk through Mock, one feature per screen of scroll.
// Scroll is the timeline. Every visual is a pure function of t, the scroll position in "units"
// (one unit = one viewport of scroll), so scrolling down scrubs forward, up scrubs back, and nothing
// moves while the page is still. This file holds only that math so it can be tested without a DOM.

export interface Cam { x: number; y: number; z: number }   // focus point in % of the screen, zoom
export interface Step {
  id: string;
  shot: string;          // key of the desktop screenshot
  phone?: string;        // key of the phone screenshot, when the feature has one
  cam: Cam;
  kicker: string;
  title: string;
  body: string;
  link: string;
}

export const INTRO = 1.4;   // units spent assembling the screen
export const OUTRO = 0.8;   // units after the last step (the call to action)
export const FADE = 0.14;   // crossfade width between two screenshots, in units

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (v: number) => { const x = clamp(v); return x * x * (3 - 2 * x); };   // smoothstep
export const ramp = (t: number, a: number, b: number) => ease((t - a) / (b - a));

export const total = (steps: number) => INTRO + steps + OUTRO;

/** Page scroll -> tour units. top is the track's top relative to the viewport, len its height minus the pin's. */
export function unitsAt(top: number, len: number, steps: number): number {
  if (len <= 0) return 0;
  return clamp(-top / len) * total(steps);
}

/** Which step is on screen (-1 during the intro, steps.length during the outro) and how far into it, 0..1. */
export function stepAt(t: number, steps: number): { i: number; s: number } {
  const u = t - INTRO;
  if (u < 0) return { i: -1, s: clamp(t / INTRO) };
  if (u >= steps) return { i: steps, s: clamp((u - steps) / OUTRO) };
  const i = Math.floor(u);
  return { i, s: u - i };
}

/** Intro: how assembled the exploded screen is, 0 (pieces apart, tilted) .. 1 (flat, whole). */
export const assembled = (t: number) => ramp(t, 0.05, INTRO - 0.2);

/** How visible a step's caption is: in over its first 15%, out over its last 15%. */
export function captionLook(t: number, i: number): number {
  const s = t - INTRO - i;
  if (s < 0 || s > 1) return 0;
  return Math.min(ramp(s, 0, 0.15), 1 - ramp(s, 0.85, 1));
}

/** Opacity of a screenshot layer: 1 while any step that shows it is on screen, crossfading at the edges.
 *  Steps in a row on the same screenshot are one run, so the screen stays up between them without a dip. */
export function layerLook(t: number, steps: Step[], key: string, field: 'shot' | 'phone' = 'shot'): number {
  let o = 0;
  for (let i = 0; i < steps.length; i++) {
    if (steps[i][field] !== key) continue;
    let j = i; while (j + 1 < steps.length && steps[j + 1][field] === key) j++;
    const a = INTRO + i, b = INTRO + j + 1;
    // the first step's screen is already there when the intro ends; the last stays through the outro
    const fadeIn = i === 0 && field === 'shot' ? 1 : ramp(t, a - FADE / 2, a + FADE / 2);
    const fadeOut = j === steps.length - 1 ? 1 : 1 - ramp(t, b - FADE / 2, b + FADE / 2);
    o = Math.max(o, Math.min(fadeIn, fadeOut));
    i = j;
  }
  return o;
}

/** The camera: rests at the whole screen, eases into the step's focus point mid-step, and back out. */
export function camera(t: number, steps: Step[]): Cam {
  const { i, s } = stepAt(t, steps.length);
  if (i < 0 || i >= steps.length) return { x: 50, y: 50, z: 1 };
  const c = steps[i].cam;
  const k = Math.min(ramp(s, 0.12, 0.45), 1 - ramp(s, 0.72, 0.96));
  return { x: c.x, y: c.y, z: 1 + (c.z - 1) * k };
}

/** Lerp toward the real scroll position, so a wheel's steps glide. Returns the next value. */
export const follow = (cur: number, target: number, k = 0.2) => (Math.abs(target - cur) < 0.5 ? target : cur + (target - cur) * k);
