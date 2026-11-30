import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Pixabay clips through our own origin, so WebGL can draw them (the VR mode screen); the CDN
      // sends no CORS headers. Production does the same with a rewrite in vercel.json.
      '/pxv': {
        target: 'https://cdn.pixabay.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/pxv/, '/video'),
      },
    },
  },
})
