// Mock docs theme: VitePress's default theme in the Mock brand (brand kit v1.0) — the app's own
// self-hosted DM Sans / JetBrains Mono and its blue (coaching) and gold (interview) accents.
// The home page gets the scroll tour (ScrollTour.vue) between the hero and the feature grid.
import { h } from 'vue';
import DefaultTheme from 'vitepress/theme';
import '@fontsource-variable/dm-sans/opsz.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import './brand.css';
import ScrollTour from './ScrollTour.vue';

export default {
  extends: DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, null, { 'home-features-before': () => h(ScrollTour) }),
};
