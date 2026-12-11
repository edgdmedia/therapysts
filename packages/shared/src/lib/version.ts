// Kept apart from changelog.ts so the account menu can compare versions
// without pulling the whole changelog into the main bundle.

/** Negative when a is older than b. Non-versions (null, "unknown") sort oldest. */
export function compareVersions(a: string | null | undefined, b: string | null | undefined): number {
  const parts = (v: string | null | undefined) => {
    const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v ?? '');
    return m ? m.slice(1).map(Number) : [-1, -1, -1];
  };
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}
