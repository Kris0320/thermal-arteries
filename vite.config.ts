import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // The token test reads the real stylesheet.
  test: { css: true },
  server: { port: 5180, open: true },
});
