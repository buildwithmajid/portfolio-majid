import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { cloudflare } from '@cloudflare/vite-plugin';

const useCloudflare = process.env.CF_DEPLOY === '1';

export default defineConfig({
  plugins: [react(), tailwindcss(), ...(useCloudflare ? [cloudflare()] : [])],
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'three-vendor': ['three', '@react-three/fiber', '@react-three/drei'],
          'motion-vendor': ['framer-motion', 'lucide-react'],
        },
      },
    },
  },
});
