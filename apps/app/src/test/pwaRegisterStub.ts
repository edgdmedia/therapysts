// vitest has no vite-plugin-pwa, so 'virtual:pwa-register/react' resolves here (vitest.config.ts).
// Tests that care replace it with vi.mock.
export function useRegisterSW() {
  return { needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} };
}
