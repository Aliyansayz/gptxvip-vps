import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { codeConceptsApi } from './vitePlugins/codeConceptsApi';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');

  return {
    plugins: [react(), tailwindcss(), codeConceptsApi()],

    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },

    resolve: {
      alias: {
        // The agent catalog is a self-contained view and uses @/ for its local modules.
        '@': path.resolve(__dirname, 'src/devLushArea/agentMarketplace'),
      },
    },

    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      host: true,
      allowedHosts: ['gptx.vip'],
      proxy: {
        '/ws': { target: 'ws://127.0.0.1:8000', ws: true },
        '/api/health': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/api/auth': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/api/admin': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/api/blog': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/api/catalog': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/api/leads': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/api/compliance': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/api/plugins': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/api/seo': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/api/mcp': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/mcp': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/plugins': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/robots.txt': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/sitemap.xml': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/media': { target: 'http://127.0.0.1:8787', changeOrigin: false },
        '/api': { target: 'http://127.0.0.1:8000' },
      },
    },

    preview: {
      host: true,
      allowedHosts: ['gptx.vip'],
    },
  };
});
