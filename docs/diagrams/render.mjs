// README 다이어그램을 PNG로 만든다 (라이트/다크 각각, 2배 해상도). 원본은 src/*.html.
//   node docs/diagrams/render.mjs            # 전부
//   node docs/diagrams/render.mjs erd        # 하나만
// 폰트: Pretendard가 설치돼 있으면 그대로 쓰고, 없으면 PRETENDARD_DIR(Pretendard-*.otf가 있는 폴더)을 지정한다.
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
// 프론트 e2e용으로 설치된 Playwright를 쓴다 (frontend에서 npm ci 후). 없으면 전역 playwright.
function loadChromium() {
  for (const [base, pkg] of [[join(here, '../../frontend/package.json'), '@playwright/test'], [import.meta.url, 'playwright']]) {
    try { return createRequire(base)(pkg).chromium; } catch { /* 다음 후보 */ }
  }
  throw new Error('Playwright를 찾지 못했습니다. frontend에서 npm ci를 먼저 실행하세요.');
}
const chromium = loadChromium();
const src = join(here, 'src');
const only = process.argv.slice(2);
const names = readdirSync(src).filter(f => f.endsWith('.html')).map(f => f.replace('.html', ''))
  .filter(n => only.length === 0 || only.includes(n));

const fontDir = process.env.PRETENDARD_DIR;
const weights = { Regular: 400, Medium: 500, SemiBold: 600, Bold: 700, ExtraBold: 800 };
const fontCss = fontDir && existsSync(fontDir)
  ? Object.entries(weights).map(([n, w]) =>
      `@font-face{font-family:'Pretendard';font-weight:${w};src:url('${pathToFileURL(join(fontDir, `Pretendard-${n}.otf`))}')}`).join('\n')
  : '';

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1100, height: 900 } });
await page.addInitScript(css => { window.__fontCss = css; }, fontCss);
for (const name of names) {
  // <html data-single>이면 테마 구분 없이 한 장만 (예: 영상 썸네일)
  const single = readFileSync(join(src, `${name}.html`), 'utf8').includes('<html lang="ko" data-single>');
  for (const theme of single ? ['light'] : ['light', 'dark']) {
    await page.goto(pathToFileURL(join(src, `${name}.html`)).href + `?theme=${theme}`);
    await page.waitForFunction(() => window.__drawn === true);
    // 사진이 들어간 한 장짜리는 JPEG로 (PNG면 1.7MB)
    const out = join(here, single ? `${name}.jpg` : `${name}.${theme}.png`);
    await page.locator('#canvas').screenshot(single ? { path: out, type: 'jpeg', quality: 85 } : { path: out, omitBackground: true });
    console.log('wrote', out);
  }
}
await browser.close();
