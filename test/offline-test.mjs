// PWA/오프라인 테스트: https://vinsonpark.github.io/test/
// 사용법: cd test && npm i && npm test
import { chromium } from 'playwright';

const BASE = 'https://vinsonpark.github.io/test/';
const results = [];
const ok = (name) => { results.push(['PASS', name]); console.log(`  ✔ ${name}`); };
const fail = (name, extra) => { results.push(['FAIL', name]); console.error(`  ✘ ${name}${extra ? ` — ${extra}` : ''}`); };

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();

try {
  // 1) 정상 로드 (온라인)
  console.log('[1] 온라인 첫 방문');
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => document.title.includes('PWA') || document.title.includes('테스트'));
  ok('페이지 로드');

  // 2) 매니페스트 검증
  console.log('[2] PWA 매니페스트');
  const manifestResp = await context.request.get(BASE + 'manifest.webmanifest');
  const manifest = await manifestResp.json();
  manifest.name ? ok(`매니페스트 파싱 (name=${manifest.name})`) : fail('매니페스트 파싱');
  ['start_url', 'icons', 'display'].every((k) => manifest[k])
    ? ok('필수 필드 존재 (start_url/icons/display)')
    : fail('필수 필드 누락');
  const iconChecks = await Promise.all(manifest.icons.map(async (i) => {
    const r = await context.request.get(BASE + i.src.replace(/^\.\//, ''));
    return r.status() === 200;
  }));
  iconChecks.every(Boolean) ? ok('매니페스트 아이콘 200 OK') : fail('아이콘 리소스 실패');

  // 3) 서비스워커 등록/활성화 확인
  console.log('[3] 서비스워커');
  const registration = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return null;
    if (!reg.active) await new Promise((r) => setTimeout(r, 1000));
    return reg.active ? reg.active.scriptURL : null;
  });
  registration ? ok(`SW 활성화됨 (${registration})`) : fail('SW 활성화 실패');

  // 4) 프리캐시 확인
  console.log('[4] 캐시 저장');
  const cacheKeys = await page.evaluate(async () => {
    const names = await caches.keys();
    const entries = await Promise.all(names.map((n) => caches.open(n).then((c) => c.keys())));
    return entries.flat().map((r) => new URL(r.url).pathname);
  });
  cacheKeys.length >= 4
    ? ok(`캐시된 에셋 ${cacheKeys.length}개`)
    : fail('프리캐시 부족', `캐시 항목 ${cacheKeys.length}`);

  // 5) 오프라인 전환 후 재로딩
  console.log('[5] 오프라인 모드 전환 후 reload');
  await context.setOffline(true);
  const [response] = await Promise.all([
    page.reload({ waitUntil: 'load' }),
  ]);
  const body = await page.textContent('body');
  const shown = body.includes('캐시 로딩') || body.includes('Deploy');
  shown ? ok('재로딩 시 콘텐츠 정상 표시 (캐시 서빙)') : fail('캐시 서빙 실패', `본문: ${body.slice(0, 80)}`);

  const offBadge = await page.evaluate(() => document.body.classList.contains('offline'));
  offBadge ? ok('배지오프라인 상태 표시 배지') : fail('배지 오프라인 상태 표시 배지');

  const nav = await page.evaluate(() => {
    const n = performance.getEntriesByType('navigation')[0];
    return { size: n.transferSize, type: n.transferSize === 0 ? 'cache' : 'network' };
  });
  nav.size === 0
    ? ok('요청이 네트워크 없이 캐시에서 서빙됨 (transferSize=0)')
    : fail('네트워크 트래픽 발생', `transferSize=${nav.size}`);

  // 6) 오프라인에서도 SW가 캐시에서 하위 리소스 서빙
  console.log('[6] 오프라인 아이콘/매니페스트 fetch');
  const iconStatus = await page.evaluate(async () => {
    const r = await fetch('./icons/icon-192.png');
    return r.status;
  });
  // 오프라인이어도 SW 캐시 폴백으로 200 가능
  iconStatus === 200 ? ok('오프라인에서 아이콘 캐시 서빙') : fail('오프라인 아이콘 실패', `status=${iconStatus}`);

  // 7) 온라인 복귀
  console.log('[7] 온라인 복귀');
  await context.setOffline(false);
  await page.reload({ waitUntil: 'load' });
  const online = await page.evaluate(() => navigator.onLine);
  online ? ok('온라인 복귀 후 정상 상태') : fail('온라인 복귀 실패');
} catch (err) {
  fail('예외 발생', err.message);
} finally {
  await browser.close();
}

const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(`\n결과: ${results.length - failed}/${results.length} 통과`);
process.exit(failed ? 1 : 0);
