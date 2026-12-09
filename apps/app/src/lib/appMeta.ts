/** Sets a <meta name=…> in the head, adding it if missing. */
function setMeta(name: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.name = name;
    document.head.appendChild(el);
  }
  el.content = content;
}

/**
 * On a practice's address: the browser's colour bar in the practice's colour,
 * and the practice's name under the icon when an iPhone adds it to the home
 * screen (Safari reads apple-mobile-web-app-title when Add to Home Screen is
 * tapped; Android and desktop use the practice's manifest from the router).
 */
export function applyPracticeAppMeta(p: { name: string; shortName?: string | null; primaryColor?: string | null }) {
  if (p.primaryColor && /^#[0-9a-f]{6}$/i.test(p.primaryColor)) setMeta('theme-color', p.primaryColor);
  setMeta('apple-mobile-web-app-title', (p.shortName?.trim() || p.name).slice(0, 24));
}
