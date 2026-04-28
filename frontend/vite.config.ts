import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/scenes': 'http://localhost:8000',
      '/pointcloud': 'http://localhost:8000',
      '/cameras': 'http://localhost:8000',
      '/health': 'http://localhost:8000',
    },
  },
})
