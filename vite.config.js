import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react],
  // GitHub Pages project-site path for https://USERNAME.github.io/our-wedding/
  base: '/our-wedding/',
});
