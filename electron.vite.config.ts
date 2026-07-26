import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { buildRendererCsp } from './src/shared/renderer-security'

const packagedRendererCspPlugin = {
  name: 'plughub-packaged-renderer-csp',
  apply: 'build' as const,
  transformIndexHtml() {
    return [{
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: buildRendererCsp(false)
      },
      injectTo: 'head-prepend' as const
    }]
  }
}

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()]
  },
  preload: {
    plugins: [externalizeDepsPlugin()]
  },
  renderer: {
    server: {
      port: 5173,
      strictPort: true,
      host: '127.0.0.1'
    },
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-icons': ['lucide-react']
          }
        }
      }
    },
    // file:// responses do not pass through Electron webRequest. Inject the same
    // production CSP into the packaged HTML at build time.
    plugins: [react(), packagedRendererCspPlugin]
  }
})
