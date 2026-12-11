import { defineConfig } from 'vitest/config';

// No jsdom: this package must run in a browser, React Native and Node alike,
// so its tests run in plain Node with only what those runtimes all have.
export default defineConfig({
  test: {
    environment: 'node',
  },
});