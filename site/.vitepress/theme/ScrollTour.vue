<script setup lang="ts">
// The home page's scroll tour (see tour.ts for the timeline math). A sticky stage pinned over a tall
// track: first the practice screen flies together from its parts, then each feature takes one screen
// of scroll, the camera easing into the part of the real screenshot that shows it. Reduced motion
// still scrubs with the scroll, opacity only (no tilt, zoom or slide); ?motion=static gives a stacked list.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { withBase } from 'vitepress';
import {
  assembled, camera, captionLook, clamp, follow, layerLook, ramp, stepAt, total, unitsAt, INTRO, type Step,
} from './tour';
import practice from './tour/practice.webp';
import live from './tour/live.webp';
import marks from './tour/marks.webp';
import swap from './tour/swap.webp';
import library from './tour/library.webp';
import session from './tour/session.webp';
import progress from './tour/progress.webp';
import meet from './tour/meet.webp';
import phoneHome from './tour/phone-home.webp';
import phoneAnswer from './tour/phone-answer.webp';
import phoneMeet from './tour/phone-meet.webp';
import phoneCanvas from './tour/phone-canvas.webp';

const SHOTS: Record<string, string> = { practice, live, marks, swap, library, session, progress, meet };
const PHONES: Record<string, string> = { home: phoneHome, answer: phoneAnswer, meet: phoneMeet, canvas: phoneCanvas };
const ALT: Record<string, string> = {
  practice: 'Practice: today\'s drill, chosen from your weakest area',
  live: 'A live session: the question, the coach\'s verdict and fixes',
  marks: 'The prep canvas marking each phrase of a spoken answer',
  swap: 'Swap roles: Mock answers from your own story',
  library: 'The story library with numbers and areas',
  session: 'A past session with its recording, transcript and analysis',
  progress: 'Progress: a heatmap of verdicts per area',
  meet: 'The Meet add-on main stage with a STAR whiteboard',
};

const steps: Step[] = [
  { id: 'practice', shot: 'practice', phone: 'home', cam: { x: 36, y: 34, z: 1.7 },
    kicker: 'Practice', title: 'Starts where you\'re weakest.',
    body: 'Today\'s drill is picked from the areas you struggled with last time, and the ones you haven\'t touched in a while.',
    link: '/guide/features#practice' },
  { id: 'interviewer', shot: 'live', cam: { x: 26, y: 24, z: 1.8 },
    kicker: 'Live interviewer', title: 'Asks out loud. Listens. Follows up.',
    body: 'A voice interviewer asks the question and probes your answer. Hands-free: say "redo", "next" or "hint".',
    link: '/guide/features#live-session' },
  { id: 'coach', shot: 'live', cam: { x: 76, y: 46, z: 1.55 },
    kicker: 'Coach', title: 'A verdict, then three fixes.',
    body: 'Between answers the coach names one strength and up to three fixes, checked against your own stories and the numbers you left out.',
    link: '/guide/features#live-session' },
  { id: 'marks', shot: 'marks', phone: 'canvas', cam: { x: 40, y: 27, z: 1.6 },
    kicker: 'Prep canvas', title: 'Every phrase, marked as you speak.',
    body: 'On track, drifting, redo. The canvas colours your answer live and keeps a whiteboard for the outline.',
    link: '/guide/canvas' },
  { id: 'swap', shot: 'swap', phone: 'answer', cam: { x: 38, y: 50, z: 1.4 },
    kicker: 'Swap roles', title: 'Stuck? Hear it answered.',
    body: '"Answer it for me" flips the seats: you ask, and Mock answers from your own story, with your numbers.',
    link: '/guide/canvas' },
  { id: 'library', shot: 'library', cam: { x: 68, y: 40, z: 1.35 },
    kicker: 'Library', title: 'Your stories. Your numbers.',
    body: 'STAR stories with the metrics that make them land, mapped to the areas your loop assesses. Import from CSV.',
    link: '/guide/areas-and-import' },
  { id: 'session', shot: 'session', cam: { x: 38, y: 36, z: 1.45 },
    kicker: 'History', title: 'Replay any answer.',
    body: 'Every session keeps its recording, transcript and a card per answer: STAR split, "I vs we", pace and fillers.',
    link: '/guide/features#history' },
  { id: 'progress', shot: 'progress', cam: { x: 82, y: 30, z: 1.6 },
    kicker: 'Progress', title: 'See the whole loop at once.',
    body: 'A heatmap of verdicts per area, the trend over time, and the weakest answer to drill next.',
    link: '/guide/features#progress' },
  { id: 'meet', shot: 'meet', phone: 'meet', cam: { x: 45, y: 42, z: 1.3 },
    kicker: 'Google Meet', title: 'Bring it into a real call.',
    body: 'Mock joins a Meet call as the interviewer, with the canvas on the main stage. A friend can sit in.',
    link: '/guide/meet' },
];

// The intro's pieces: regions of the practice screen (in %), each flying in from its own depth.
const tiles = [
  { x: 0, y: 0, w: 17, h: 100, dx: -18, dy: 6, z: 3 },     // sidebar
  { x: 17, y: 0, w: 83, h: 9, dx: 4, dy: -22, z: 5 },      // top bar
  { x: 17, y: 9, w: 38, h: 47, dx: -8, dy: -6, z: 7 },     // today's drill
  { x: 17, y: 56, w: 38, h: 44, dx: -10, dy: 16, z: 4 },   // weakest answer, Meet
  { x: 55, y: 9, w: 45, h: 14, dx: 16, dy: -10, z: 8 },    // readiness
  { x: 55, y: 23, w: 45, h: 77, dx: 18, dy: 12, z: 6 },    // today's queue
];
const tileStyle = (k: (typeof tiles)[number]) => ({
  left: k.x + '%', top: k.y + '%', width: k.w + '%', height: k.h + '%',
  backgroundImage: `url(${practice})`,
  backgroundSize: `${(100 / k.w) * 100}% ${(100 / k.h) * 100}%`,
  backgroundPosition: `${k.w >= 100 ? 0 : (k.x / (100 - k.w)) * 100}% ${k.h >= 100 ? 0 : (k.y / (100 - k.h)) * 100}%`,
});

const track = ref<HTMLElement | null>(null);
const mode = ref<'play' | 'static'>('play');
const still = ref(false);   // prefers-reduced-motion: still scrubbed by scroll, but nothing tilts, zooms or slides
const t = ref(0);
let target = 0, cur = 0, raf = 0, vh = 0, top0 = 0, len = 0;

const U = total(steps.length);
const trackHeight = `calc(${U * 100}svh + 100svh)`;

function measure() {
  const el = track.value; if (!el) return;
  vh = window.innerHeight;
  top0 = el.getBoundingClientRect().top + window.scrollY;
  len = el.offsetHeight - vh;
}
function frame() {
  raf = 0;
  cur = follow(cur, target);
  t.value = unitsAt(top0 - cur, len, steps.length);
  if (cur !== target) raf = requestAnimationFrame(frame);
}
function onScroll() { target = window.scrollY; if (!raf) raf = requestAnimationFrame(frame); }
function onResize() { measure(); onScroll(); }

let mq: MediaQueryList | null = null;
function applyMotion() {
  // Like the reference tour, reduced motion still plays with the scroll, gently: opacity only.
  // ?motion=static forces the stacked list, ?motion=full the full motion.
  const q = location.search;
  mode.value = /[?&]motion=static\b/.test(q) ? 'static' : 'play';
  still.value = !!mq?.matches && !/[?&]motion=full\b/.test(q);
}
onMounted(() => {
  mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  applyMotion();
  mq.addEventListener?.('change', applyMotion);
  measure();
  cur = target = window.scrollY;
  t.value = unitsAt(top0 - cur, len, steps.length);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
  // fonts and images can shift the track after mount
  window.addEventListener('load', onResize, { once: true });
  setTimeout(onResize, 400);
});
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll);
  window.removeEventListener('resize', onResize);
  mq?.removeEventListener?.('change', applyMotion);
  if (raf) cancelAnimationFrame(raf);
});

// ---- the look, all from t ----
const a = computed(() => assembled(t.value));
const at = computed(() => stepAt(t.value, steps.length));
const cam = computed(() => camera(t.value, steps));
const outro = computed(() => ramp(t.value, U - 0.75, U - 0.25));

const planeStyle = computed(() => {
  const e = still.value ? 1 : a.value, o = still.value ? 0 : outro.value;
  const s = (0.72 + 0.28 * e) * (1 - 0.12 * o);
  return { transform: `rotateX(${52 * (1 - e)}deg) rotateZ(${-28 * (1 - e)}deg) scale(${s}) translateY(${14 * (1 - e) - 6 * o}%)` };
});
const tileLook = (k: (typeof tiles)[number], i: number) => {
  const e = still.value ? 1 : a.value, r = 1 - e;
  const appear = still.value ? ramp(t.value, 0.1 + i * 0.15, 0.3 + i * 0.15)   // pieces light up one by one
    : 0.35 + 0.65 * ramp(t.value, i * 0.05, i * 0.05 + 0.3);   // already there, faint, at t = 0
  return {
    ...tileStyle(k),
    opacity: t.value > INTRO + 0.02 ? 0 : appear,
    transform: `translate3d(${k.dx * r}%, ${k.dy * r}%, ${k.z * 26 * r}px)`,
    boxShadow: r > 0.02 ? `0 ${20 * r}px ${50 * r}px rgba(0,0,0,${0.55 * r})` : 'none',
  };
};
const bezel = computed(() => ramp(t.value, INTRO * 0.55, INTRO - 0.05));
const screenOn = computed(() => (t.value >= INTRO ? 1 : 0));
const camStyle = computed(() => ({ transformOrigin: `${cam.value.x}% ${cam.value.y}%`, transform: `scale(${still.value ? 1 : cam.value.z})` }));
const shotOpacity = (key: string) => layerLook(t.value, steps, key);
const phoneOpacity = (key: string) => layerLook(t.value, steps, key, 'phone');
const phoneIn = computed(() => {
  let o = 0; for (const k of Object.keys(PHONES)) o = Math.max(o, phoneOpacity(k));
  return o;
});
const phoneStyle = computed(() => ({ opacity: phoneIn.value, transform: `translate3d(0, ${still.value ? 0 : (1 - phoneIn.value) * 18}%, 0)` }));
const introCap = computed(() => 1 - ramp(t.value, INTRO * 0.35, INTRO * 0.7));
const capStyle = (i: number) => {
  const v = captionLook(t.value, i), s = t.value - INTRO - i;
  return { opacity: v, transform: `translate3d(0, ${still.value ? 0 : (s < 0.5 ? 1 - v : v - 1) * 24}px, 0)`, visibility: v > 0.001 ? 'visible' : 'hidden' } as const;
};
const dot = (i: number) => (at.value.i === i ? 1 : 0);
const hint = computed(() => 1 - clamp(t.value / 0.25));
const bar = computed(() => clamp(t.value / U));
const shotKeys = Object.keys(SHOTS);
const phoneKeys = Object.keys(PHONES);
</script>

<template>
  <section class="mtour" aria-label="A tour of Mock">
    <!-- ?motion=static: the same story, stacked, nothing moves -->
    <div v-if="mode === 'static'" class="mtour-static">
      <h2 class="mtour-h">Every part of your prep, in one loop.</h2>
      <figure v-for="st in steps" :key="st.id" class="mtour-fig">
        <img :src="SHOTS[st.shot]" :alt="ALT[st.shot]" loading="lazy" decoding="async" width="1600" height="1000">
        <figcaption>
          <span class="mtour-kicker">{{ st.kicker }}</span>
          <strong>{{ st.title }}</strong>
          <span>{{ st.body }}</span>
          <a :href="withBase(st.link)">Learn more</a>
        </figcaption>
      </figure>
    </div>

    <div v-else ref="track" class="mtour-track" :style="{ height: trackHeight }">
      <div class="mtour-pin">
        <div class="mtour-bar" aria-hidden="true"><i :style="{ transform: `scaleX(${bar})` }" /></div>
        <div class="mtour-intro" :style="{ opacity: introCap }" :aria-hidden="introCap < 0.5">
          <h2 class="mtour-h">Every part of your prep, in one loop.</h2>
          <p class="mtour-hint" :style="{ opacity: hint }">Scroll to take it apart</p>
        </div>

        <div class="mtour-stage">
          <div class="mtour-device">
            <div class="mtour-laptop">
              <div class="mtour-bezel" :style="{ opacity: bezel }" />
              <div class="mtour-plane" :style="planeStyle">
                <div class="mtour-tiles" aria-hidden="true">
                  <div v-for="(k, i) in tiles" :key="i" class="mtour-tile" :style="tileLook(k, i)" />
                </div>
                <div class="mtour-screen" :style="{ opacity: screenOn }">
                  <div class="mtour-cam" :style="camStyle">
                    <img v-for="k in shotKeys" :key="k" :src="SHOTS[k]" :alt="ALT[k]" class="mtour-shot"
                      :style="{ opacity: shotOpacity(k) }" decoding="async" width="1600" height="1000">
                  </div>
                </div>
              </div>
              <div class="mtour-base" :style="{ opacity: bezel, transform: `scaleX(${0.8 + 0.2 * bezel})` }" />
            </div>
            <div class="mtour-phone" :style="phoneStyle" aria-hidden="true">
              <img v-for="k in phoneKeys" :key="k" :src="PHONES[k]" alt="" class="mtour-shot"
                :style="{ opacity: phoneOpacity(k) }" decoding="async" width="520" height="1126">
            </div>
          </div>

          <div class="mtour-caps">
            <div v-for="(st, i) in steps" :key="st.id" class="mtour-cap" :style="capStyle(i)" :aria-hidden="at.i !== i">
              <span class="mtour-kicker">{{ st.kicker }}</span>
              <h3>{{ st.title }}</h3>
              <p>{{ st.body }}</p>
              <a :href="withBase(st.link)" :tabindex="at.i === i ? 0 : -1">Learn more ›</a>
            </div>
            <div class="mtour-cap mtour-end" :style="{ opacity: outro, visibility: outro > 0.001 ? 'visible' : 'hidden' }">
              <h3>Practise. Get coached. Try again.</h3>
              <div class="mtour-ctas">
                <a class="mtour-btn brand" :href="withBase('/app/')" target="_self">Open the app</a>
                <a class="mtour-btn" :href="withBase('/guide/getting-started')">Get started</a>
              </div>
            </div>
          </div>

          <ol class="mtour-dots" aria-hidden="true">
            <li v-for="(st, i) in steps" :key="st.id" :style="{ opacity: 0.35 + 0.65 * dot(i), transform: `scale(${1 + 0.4 * dot(i)})` }" />
          </ol>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.mtour {
  --mt-bg: #0b0c0e; --mt-text: #f1f3f4; --mt-dim: #9aa0a6; --mt-gold: #f9ab00; --mt-blue: #8ab4f8;
  background: var(--mt-bg); color: var(--mt-text); margin: 48px 0 24px; position: relative;
}
.mtour-h { font-size: clamp(28px, 4.6vw, 56px); line-height: 1.08; font-weight: 800; letter-spacing: -.03em; margin: 0; text-align: center; border: 0; padding: 0; }
.mtour-kicker { display: block; font: 600 13px/1 var(--vp-font-family-mono); letter-spacing: .08em; text-transform: uppercase; color: var(--mt-gold); margin-bottom: 12px; }

/* ---------- play: a sticky stage over a tall track ---------- */
.mtour-pin {
  position: sticky; top: var(--vp-nav-height, 64px); height: calc(100svh - var(--vp-nav-height, 64px));
  overflow: hidden; display: flex; align-items: center; justify-content: center;
}
.mtour-intro { position: absolute; top: 7%; left: 0; right: 0; padding: 0 24px; z-index: 3; pointer-events: none; }
.mtour-hint { text-align: center; color: var(--mt-dim); margin: 14px 0 0; font-size: 15px; }

.mtour-stage {
  position: relative; width: min(1240px, 94vw); height: 100%;
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(260px, 340px); align-items: center; gap: 4vw;
}
.mtour-device { position: relative; width: 100%; max-width: calc((100svh - 220px) * 1.6); justify-self: center; perspective: 1600px; }
.mtour-laptop { position: relative; }
.mtour-bezel {
  position: absolute; inset: -2.2% -1.6% -2.6%; border-radius: 18px 18px 6px 6px;
  background: linear-gradient(#2a2c30, #17181b); box-shadow: 0 0 0 1px rgba(255,255,255,.08) inset, 0 40px 90px -30px rgba(0,0,0,.9);
}
.mtour-plane { position: relative; aspect-ratio: 16 / 10; transform-style: preserve-3d; will-change: transform; }
.mtour-tiles { position: absolute; inset: 0; transform-style: preserve-3d; }
.mtour-tile { position: absolute; background-repeat: no-repeat; border-radius: 4px; will-change: transform, opacity; outline: 1px solid rgba(255,255,255,.06); }
.mtour-screen { position: absolute; inset: 0; overflow: hidden; border-radius: 6px; background: #000; }
.mtour-cam { position: absolute; inset: 0; will-change: transform; }
.mtour-shot { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
.mtour-base {
  position: relative; height: clamp(8px, 1.4vw, 16px); margin: 2.6% -7% 0; border-radius: 0 0 14px 14px;
  background: linear-gradient(#3a3c41, #1c1d20); transform-origin: 50% 0;
}
.mtour-base::before { content: ''; position: absolute; left: 42%; right: 42%; top: 0; height: 40%; border-radius: 0 0 8px 8px; background: #121315; }
.mtour-phone {
  position: absolute; right: -4%; bottom: -6%; width: 19%; aspect-ratio: 390 / 844; overflow: hidden;
  border-radius: 14% / 6.5%; border: clamp(4px, .55vw, 8px) solid #1b1c1f; background: #000;
  box-shadow: 0 0 0 1px rgba(255,255,255,.12), 0 30px 60px -20px rgba(0,0,0,.9); will-change: transform, opacity;
}

.mtour-caps { position: relative; min-height: 260px; }
.mtour-cap { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; will-change: transform, opacity; }
.mtour-cap h3 { font-size: clamp(24px, 2.6vw, 36px); line-height: 1.12; font-weight: 800; letter-spacing: -.02em; margin: 0 0 14px; color: var(--mt-text); }
.mtour-cap p { color: var(--mt-dim); font-size: 17px; line-height: 1.55; margin: 0 0 16px; }
.mtour-cap a { color: var(--mt-blue); font-weight: 600; text-decoration: none; }
.mtour-cap a:hover { text-decoration: underline; }
.mtour-ctas { display: flex; gap: 12px; flex-wrap: wrap; }
.mtour-cap .mtour-btn { display: inline-block; padding: 10px 20px; border-radius: 999px; border: 1px solid #5f6368; color: var(--mt-text); text-decoration: none; }
.mtour-cap .mtour-btn.brand { background: #1a73e8; border-color: #1a73e8; color: #fff; }

.mtour-dots { position: absolute; right: -2vw; top: 50%; transform: translateY(-50%); list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.mtour-dots li { width: 6px; height: 6px; border-radius: 50%; background: var(--mt-text); margin: 0; }

/* how far through the tour, filled by the scroll */
.mtour-bar { position: absolute; left: 0; right: 0; top: 0; height: 3px; background: rgba(255,255,255,.08); z-index: 4; }
.mtour-bar i { display: block; height: 100%; background: linear-gradient(90deg, #1a73e8, #f9ab00); transform-origin: 0 50%; }

/* phones and narrow windows: the device on top, the words under it */
@media (max-width: 959px) {
  .mtour-stage { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto; align-content: center; gap: 28px; }
  .mtour-device { max-width: min(92vw, calc((100svh - 64px - 300px) * 1.6)); }
  .mtour-phone { width: 24%; right: -2%; }
  .mtour-caps { min-height: 210px; text-align: center; }
  .mtour-cap { justify-content: flex-start; }
  .mtour-cap p { font-size: 15px; }
  .mtour-ctas { justify-content: center; }
  .mtour-dots { right: 50%; top: auto; bottom: 14px; transform: translateX(50%); flex-direction: row; }
  .mtour-intro { top: 5%; }
}

/* ---------- static (?motion=static) ---------- */
.mtour-static { padding: 64px 24px; max-width: 1100px; margin: 0 auto; display: grid; gap: 48px; }
.mtour-fig { margin: 0; display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 32px; align-items: center; }
.mtour-fig img { width: 100%; height: auto; border-radius: 10px; box-shadow: 0 0 0 1px rgba(255,255,255,.1); }
.mtour-fig figcaption { display: flex; flex-direction: column; gap: 8px; color: var(--mt-dim); }
.mtour-fig strong { color: var(--mt-text); font-size: 24px; line-height: 1.2; }
.mtour-fig a { color: var(--mt-blue); }
@media (max-width: 759px) { .mtour-fig { grid-template-columns: 1fr; gap: 16px; } }
</style>
