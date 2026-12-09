// Renders the desktop icon sources from the brand mark (apps/app/public/favicon.svg):
// the app icon on Apple's 1024 grid (824 square, 100 margin) and the tray icon.
// Then `pnpm --filter @therapysts/desktop icons` turns app-icon.png into every platform size.
import { Resvg } from '@resvg/resvg-js';
import { writeFileSync } from 'node:fs';

const mark = (stroke) =>
  `<g fill="none" stroke="${stroke}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"><path d="M26 18 C28 42 42 58 64 61"/><path d="M74 18 C74 52 62 76 38 88"/></g>`;

const app = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect x="100" y="100" width="824" height="824" rx="185" fill="#2A56A8"/><g transform="translate(215 215) scale(5.94)">${mark('#FFFFFF')}</g></svg>`;
// Black on transparent: macOS tints it for light and dark menu bars (iconAsTemplate).
const tray = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g transform="translate(4 4) scale(0.92)">${mark('#000000')}</g></svg>`;

const png = (svg, size) => new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
writeFileSync(new URL('../src-tauri/app-icon.png', import.meta.url), png(app, 1024));
writeFileSync(new URL('../src-tauri/icons/tray.png', import.meta.url), png(tray, 64));
