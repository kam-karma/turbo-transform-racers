import { defineConfig, type Plugin } from 'vitest/config'

/**
 * One game, one build per portal. Only the portal SDK script in index.html differs; the game
 * picks up whichever SDK is present at run time (src/platform/ads.ts).
 *  - `vite build`                   → Poki build (dist/), Poki SDK script as in index.html.
 *  - `VITE_DEMO=1 vite build`       → public demo: no portal script, rewarded videos granted.
 *  - `vite build --mode crazygames` → CrazyGames build (dist-crazygames/): CrazyGames SDK v3
 *    script instead of Poki's.
 */
const demo = process.env.VITE_DEMO === '1'
const CRAZYGAMES_SDK = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'
const POKI_BLOCK = /\s*<!-- Poki SDK[\s\S]*?poki-sdk\.js"><\/script>/

function portalSdk(crazygames: boolean): Plugin {
  return {
    name: 'portal-sdk',
    transformIndexHtml(html) {
      if (!demo && !crazygames) return html
      const withoutPoki = html.replace(POKI_BLOCK, '')
      if (!crazygames) return withoutPoki
      // First in <head>: the SDK must define window.CrazyGames before the game module runs.
      return { html: withoutPoki, tags: [{ tag: 'script', attrs: { src: CRAZYGAMES_SDK }, injectTo: 'head-prepend' }] }
    },
  }
}

// Portals serve a game from a sub-path, so every asset URL must be relative.
export default defineConfig(({ mode }) => {
  const crazygames = mode === 'crazygames'
  return {
    base: './',
    build: {
      target: 'es2020',
      chunkSizeWarningLimit: 900,
      outDir: crazygames ? 'dist-crazygames' : 'dist',
    },
    plugins: [portalSdk(crazygames)],
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
      setupFiles: ['src/i18n/testSetup.ts'],
    },
  }
})
