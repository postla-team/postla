import { defineConfig } from 'vitest/config';

// Lets tests import code that uses the @gitroom/* aliases
export default defineConfig({
  resolve: { tsconfigPaths: true },
});
