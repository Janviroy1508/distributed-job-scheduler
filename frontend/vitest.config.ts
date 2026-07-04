import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Configure Vitest test runner using JSDOM simulation environment
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/tests/setup.ts',
  },
});
