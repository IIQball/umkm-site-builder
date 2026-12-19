// @ts-check
import fs from 'node:fs';
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import cloudflare from '@astrojs/cloudflare';

/** @returns {Map<string, string>} */
function loadLucideIconMap() {
  const map = new Map();
  const re = /export\s*\{[\s\S]*?default\s+as\s+(\w+)\s*\}\s*from\s*'(?:\.\.\/icons|\.\/)([^']+)'/g;
  for (const rel of ['icons/index.js', 'aliases/aliases.js', 'aliases/prefixed.js', 'aliases/suffixed.js']) {
    const fileUrl = new URL(`./node_modules/lucide-svelte/dist/${rel}`, import.meta.url);
    if (!fs.existsSync(fileUrl)) continue;
    for (const match of fs.readFileSync(fileUrl, 'utf8').matchAll(re)) {
      const slug = match[2].replace(/^\/+/, '').replace(/\.(svelte|js)$/, '');
      if (!map.has(match[1])) map.set(match[1], `lucide-svelte/icons/${slug}`);
    }
  }
  return map;
}

const lucideIconMap = loadLucideIconMap();
const lucideImportRe = /import\s+(?!type\b)\{([^}]+)\}\s*from\s*['"]lucide-svelte['"]\s*;?/g;

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: cloudflare({ imageService: 'compile' }),
  session: false,
  compressHTML: true,
  integrations: [
    svelte(),
  ],
  redirects: {
    '/reset-password': '/activation'
  },
  vite: {
    server: {
      allowedHosts: true,
    },
    optimizeDeps: {
      exclude: ['bun', 'lucide-svelte', '@astrojs/svelte', 'worker-mailer', 'three/examples/jsm/loaders/GLTFLoader.js'],
    },
    ssr: {
      noExternal: ['worker-mailer'],
    },
    build: {
      chunkSizeWarningLimit: 2000,
    },
    plugins: [
      {
        name: 'optimize-lucide-svelte-imports',
        enforce: 'pre',
        transform(code, id) {
          if (id.includes('node_modules') || !code.includes('lucide-svelte') || lucideIconMap.size === 0) {
            return null;
          }
          let changed = false;
          const next = code.replace(lucideImportRe, (full, specifiers) => {
            const lines = [];
            const fallback = [];
            for (const rawSpec of specifiers.split(',').map((/** @type {string} */ s) => s.trim()).filter(Boolean)) {
              if (rawSpec.startsWith('type ')) {
                fallback.push(rawSpec);
                continue;
              }
              const parts = rawSpec.split(/\s+as\s+/);
              const exported = parts[0].trim();
              const local = (parts[1] ?? parts[0]).trim();
              const target = lucideIconMap.get(exported);
              if (target) {
                lines.push(`import ${local} from '${target}';`);
              } else {
                fallback.push(rawSpec);
              }
            }
            if (lines.length === 0) return full;
            changed = true;
            if (fallback.length > 0) {
              lines.push(`import { ${fallback.join(', ')} } from 'lucide-svelte';`);
            }
            return lines.join('\n');
          });
          return changed ? { code: next, map: null } : null;
        },
      },
      {
        name: 'sanitize-daisy-layout-transition',
        enforce: 'post',
        transform(code, id) {
          if (id.includes('.css') || id.includes('global.css') || id.includes('type=style')) {
            if (code.includes('margin-top') && code.includes('transition-property')) {
              const next = code.replaceAll('transition-property: transform, margin-top', 'transition-property: transform');
              if (next !== code) {
                return { code: next, map: { mappings: '' } };
              }
            }
          }
          return null;
        },
      },
    ],
  },
});
