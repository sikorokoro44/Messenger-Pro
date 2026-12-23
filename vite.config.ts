import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { execSync } from 'node:child_process';
import {defineConfig} from 'vite';
import { transform as lightningTransform, browserslistToTargets } from 'lightningcss';

function appCommit(): string {
  const fromRender = process.env.RENDER_GIT_COMMIT;
  if (fromRender) return fromRender.slice(0, 12);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'unknown';
  }
}

// Unwrap `@layer name { ... }` blocks so Chromium 83 (which ignores
// unknown at-rules and their whole block) still applies the rules.
// Lightning CSS handles the rest of the syntax downgrading.
function unwrapLayers(css: string): string {
  let out = '';
  let i = 0;
  const n = css.length;
  while (i < n) {
    const idx = css.indexOf('@layer', i);
    if (idx === -1) {
      out += css.slice(i);
      break;
    }
    out += css.slice(i, idx);
    // find the opening brace
    let j = css.indexOf('{', idx);
    if (j === -1) {
      out += css.slice(idx);
      break;
    }
    // handle @layer foo, bar; (no braces) - keep as is
    const semi = css.indexOf(';', idx);
    if (semi !== -1 && semi < j) {
      out += css.slice(idx, semi + 1);
      i = semi + 1;
      continue;
    }
    // track braces
    let depth = 0;
    let k = j;
    for (; k < n; k++) {
      if (css[k] === '{') depth++;
      else if (css[k] === '}') {
        depth--;
        if (depth === 0) break;
      }
    }
    const inner = css.slice(j + 1, k);
    out += unwrapLayers(inner);
    i = k + 1;
  }
  return out;
}

export default defineConfig(() => {
  return {
    define: {
      __APP_COMMIT__: JSON.stringify(appCommit()),
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'inject-build-marker',
        transformIndexHtml(html) {
          return html.replace(
            '</head>',
            `    <meta name="app-build" content="${appCommit()}" />\n  </head>`
          );
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Flatten Tailwind v4 @layer and downgrade modern CSS for Chromium 83.
      {
        name: 'flatten-css-for-old-webview',
        apply: 'build',
        async closeBundle() {
          const distDir = path.resolve(__dirname, 'dist');
          const assetsDir = path.resolve(distDir, 'assets');
          if (!fs.existsSync(assetsDir)) return;
          const targets = browserslistToTargets(['chrome 83', 'safari 13', 'firefox 78']);
          const files = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
          for (const f of files) {
            const p = path.join(assetsDir, f);
            const code = fs.readFileSync(p);
            const { code: transformed } = lightningTransform({
              filename: f,
              code,
              targets,
              minify: false,
              visitor: () => ({
                Function: (fn: any) => {
                  if (fn && fn.name === 'color-mix') return { raw: 'transparent' };
                  return;
                },
              }),
            });
            let css = unwrapLayers(transformed.toString());
            // minify with esbuild
            const esbuild = await import('esbuild');
            const minified = await esbuild.transform(css, { loader: 'css', minify: true });
            fs.writeFileSync(p, minified.code);
          }
        },
      },
    ],
    build: {
      target: ['es2019', 'chrome70', 'safari13'],
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      allowedHosts: true as const,
    },

  };
});