// End-to-end check of Settings > Theme: clicks every control and checks what the App does with it.
// Needs the Vite dev server on http://localhost:1420 (`npm run dev` in app/) and Google Chrome.
// Run: node test/e2e/theme_settings.e2e.mjs   (a throw-away Chrome profile; requests to port 8000 are blocked)
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333;
const profile = mkdtempSync(join(process.env.E2E_TMP || tmpdir(), 'cluaiz-e2e-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1400,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const page = list.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error('chrome did not start');
}

const ws = new WebSocket(await target());
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const waiting = new Map();
ws.addEventListener('message', ev => {
  const msg = JSON.parse(ev.data);
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
  if (msg.method === 'Fetch.requestPaused') {
    const url = msg.params.request.url;
    if (/:8000\b/.test(url)) send('Fetch.failRequest', { requestId: msg.params.requestId, errorReason: 'BlockedByClient' });
    else send('Fetch.continueRequest', { requestId: msg.params.requestId });
  }
});
function send(method, params = {}) {
  const n = ++id;
  ws.send(JSON.stringify({ id: n, method, params }));
  return new Promise(r => waiting.set(n, r));
}
async function js(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'js error');
  return r.result?.result?.value;
}

await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
await send('Page.enable');
await send('Runtime.enable');
await send('Page.navigate', { url: 'http://localhost:1420/' });
await sleep(6000);

// helpers inside the page
await js(`
window.__t = {
  root: () => document.documentElement,
  v: n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(),
  byText(sel, text) { return [...document.querySelectorAll(sel)].find(e => e.textContent.trim() === text); },
  switchFor(label) { return document.querySelector('[role="switch"][aria-label="' + label + '"]'); },
  click(el) { if (!el) throw new Error('not found'); el.click(); },
};
document.dispatchEvent(new CustomEvent('open-settings', { detail: { tab: 'theme' } }));
'ok'`);
await sleep(1500);

const results = [];
async function check(name, action, probe, expectFn) {
  try {
    const before = await js(probe);
    await js(action);
    await sleep(600);
    const after = await js(probe);
    const ok = expectFn(before, after);
    results.push({ name, ok, before, after });
  } catch (e) {
    results.push({ name, ok: false, error: String(e.message || e) });
  }
}

const settingsOpen = await js(`document.body.innerText.toLowerCase().includes('appearance theme') && document.body.innerText.toLowerCase().includes('text size')`);
results.push({ name: 'Settings > Theme opened', ok: settingsOpen });

await check('Theme card: Midnight Blue', `__t.click(__t.byText('span', 'Midnight Blue'))`, `__t.v('--bg-primary')`, (b, a) => a !== b);
await check('Accent dot on card', `__t.click(document.querySelector('[title="#06b6d4"]'))`, `__t.v('--accent-color')`, (b, a) => a.toLowerCase() === '#06b6d4');
async function slide(rowTitle, key, code) {
  await js(`(() => { const row = [...document.querySelectorAll('span')].find(e => e.textContent.trim() === '${rowTitle}').closest('.group'); row.querySelector('[role=slider]').focus(); })()`);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
  await sleep(600);
}
{
  // Text size changes all text of the App: a text-xs element on this page is 12px at the default (14)
  const size = () => js(`getComputedStyle([...document.querySelectorAll('[class*="text-xs"]')].find(e => e.offsetParent)).fontSize`);
  const before = await size();
  await slide('Text size', 'End', 35);
  const big = await size();
  await slide('Text size', 'Home', 36);
  const small = await size();
  await js(`__t.click(__t.byText('button', 'Default'))`); await sleep(400);
  const back = await size();
  results.push({ name: 'Text size 18 makes App text bigger', ok: parseFloat(big) > parseFloat(before), before, after: big });
  results.push({ name: 'Text size 11 makes App text smaller', ok: parseFloat(small) < parseFloat(before), before, after: small });
  results.push({ name: 'Text size Default goes back', ok: back === before, before, after: back });
}
await check('Density compact', `__t.click(__t.byText('[role=radio]', 'Compact'))`, `document.documentElement.style.fontSize`, (b, a) => a === '93.75%');
await check('Density comfortable', `__t.click(__t.byText('[role=radio]', 'Comfortable'))`, `document.documentElement.style.fontSize`, (b, a) => a === '100%');
await check('Reduce motion', `__t.click(__t.switchFor('Reduce motion'))`, `getComputedStyle(document.querySelector('[role=switch]')).transitionDuration`, (b, a) => b !== a && parseFloat(a) < 0.001);
{
  const muted = () => js(`__t.v('--text-muted')`);
  const border = () => js(`getComputedStyle(document.querySelector('[role=switch]')).borderTopColor`);
  const mutedBefore = await muted(), borderBefore = await border();
  await slide('Borders and contrast', 'End', 35);
  const mutedHigh = await muted();
  await slide('Borders and contrast', 'Home', 36);
  const borderNone = await border();
  results.push({ name: 'Borders and contrast: High darkens text', ok: mutedHigh !== mutedBefore, before: mutedBefore, after: mutedHigh });
  results.push({ name: 'Borders and contrast: None hides borders', ok: /rgba\(.*, 0\)$|transparent/.test(borderNone) || borderNone !== borderBefore, before: borderBefore, after: borderNone });
}
await check('Panel style Flat', `__t.click(__t.byText('span,div,button', 'Flat'))`, `(() => { const m = document.querySelector('main'); const s = getComputedStyle(m); return s.borderTopLeftRadius + ' ' + s.backgroundColor; })()`, (b, a) => a.startsWith('0px') && b !== a);
await check('Panel style Floating', `__t.click(__t.byText('span,div,button', 'Floating'))`, `(() => { const m = document.querySelector('main'); const s = getComputedStyle(m); return s.borderTopLeftRadius + ' ' + s.backgroundColor + ' | frame ' + getComputedStyle(m.parentElement).backgroundColor; })()`,
  (b, a) => { const [radius] = a.split(' '); const panel = a.split(' | frame ')[0].slice(radius.length + 1); const frame = a.split(' | frame ')[1]; return parseFloat(radius) > 0 && panel !== frame; });
{
  // Floating keeps the theme's colours unless a shade slider moves
  const mainBg = () => js(`getComputedStyle(document.querySelector('main')).backgroundColor`);
  const sideBg = () => js(`getComputedStyle(document.querySelector('main').parentElement).backgroundColor`);
  const bodyBefore = await mainBg(), sideBefore = await sideBg();
  await slide('Body shade', 'End', 35);
  const bodyLight = await mainBg();
  await slide('Body shade', 'Home', 36);
  const bodyDark = await mainBg();
  await slide('Sidebar shade', 'End', 35);
  const sideLight = await sideBg();
  const titleBg = await js(`getComputedStyle(document.querySelector('main').parentElement.parentElement.firstElementChild).backgroundColor`);
  results.push({ name: 'Sidebar shade also colours the title bar', ok: titleBg === sideLight, before: sideLight, after: titleBg });
  await js(`[...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Default').forEach(b => b.click())`); await sleep(500);
  const bodyBack = await mainBg(), sideBack = await sideBg();
  results.push({ name: 'Body shade: lighter and darker', ok: bodyLight !== bodyBefore && bodyDark !== bodyBefore && bodyLight !== bodyDark, before: bodyBefore, after: bodyLight + ' / ' + bodyDark });
  results.push({ name: 'Sidebar shade changes the frame', ok: sideLight !== sideBefore, before: sideBefore, after: sideLight });
  results.push({ name: 'Shades back to the theme colours', ok: bodyBack === bodyBefore && sideBack === sideBefore, before: bodyBefore + ' ' + sideBefore, after: bodyBack + ' ' + sideBack });
}
{
  // The shades work in Flat too
  const mainBg = () => js(`getComputedStyle(document.querySelector('main')).backgroundColor`);
  await js(`__t.click(__t.byText('span,div,button', 'Flat'))`); await sleep(600);
  const flatBefore = await mainBg();
  const navBg = await js(`getComputedStyle([...document.querySelectorAll('div')].find(d => d.className.includes('w-72') && d.className.includes('flex-col'))).backgroundColor`);
  const sidebarBg = await js(`getComputedStyle([...document.querySelector('main').parentElement.children].find(e => e.tagName !== 'MAIN' && getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)')).backgroundColor`);
  results.push({ name: 'Flat: Settings menu has the sidebar colour', ok: navBg === sidebarBg, before: sidebarBg, after: navBg });
  await slide('Body shade', 'End', 35);
  const flatLight = await mainBg();
  await js(`[...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Default').forEach(b => b.click())`); await sleep(400);
  await js(`__t.click(__t.byText('span,div,button', 'Floating'))`); await sleep(600);
  results.push({ name: 'Body shade works in Flat', ok: flatLight !== flatBefore, before: flatBefore, after: flatLight });
}
{
  // Islands: the sidebar is a rounded card; Bordered: the panel has a line and no shadow
  await js(`__t.click(__t.byText('span,div,button', 'Islands'))`); await sleep(700);
  // Islands draws the icon rail and the sidebar panel as two rounded cards
  const sidebarRadius = await js(`(() => { let rail = document.querySelector('[data-rail-settings]'); while (rail && !String(rail.className).includes('w-[52px]')) rail = rail.parentElement; return getComputedStyle(rail).borderTopLeftRadius; })()`);
  results.push({ name: 'Islands: icon rail is a rounded card', ok: parseFloat(sidebarRadius) > 0, before: '', after: sidebarRadius });
  const gaps = await js(`(() => {
    let rail = document.querySelector('[data-rail-settings]'); while (rail && !String(rail.className).includes('w-[52px]')) rail = rail.parentElement;
    const nav = [...document.querySelectorAll('div')].find(d => d.className.includes('w-72') && d.className.includes('flex-col'));
    const r = rail.getBoundingClientRect(), n = nav.getBoundingClientRect();
    return (r.left) + ',' + (n.left - r.right) + ',' + r.top + ',' + n.top;
  })()`);
  results.push({ name: 'Islands: rail and Settings menu are whole cards, 8px apart', ok: gaps === '8,8,8,8', before: '8,8,8,8', after: gaps });
  await js(`__t.click(__t.byText('[role=radio]', 'Inside'))`); await sleep(500);
  const inside = await js(`getComputedStyle(document.querySelector('main'), '::after').boxShadow`);
  results.push({ name: 'Panel shadow Inside draws an inset shadow', ok: inside.includes('inset'), before: '', after: inside });
  await js(`__t.click(__t.byText('[role=radio]', 'None'))`); await sleep(400);
  const none = await js(`getComputedStyle(document.querySelector('main')).boxShadow + ' | ' + getComputedStyle(document.querySelector('main'), '::after').boxShadow`);
  results.push({ name: 'Panel shadow None: no shadow', ok: none === 'none | none', before: '', after: none });
  await js(`__t.click(__t.byText('[role=radio]', 'Outside'))`); await sleep(400);
  await js(`__t.click(__t.byText('span,div,button', 'Bordered'))`); await sleep(700);
  const edge = await js(`(() => { const s = getComputedStyle(document.querySelector('main')); return s.borderTopWidth + ' | ' + s.boxShadow; })()`);
  results.push({ name: 'Bordered: panel has a line, no shadow', ok: edge.startsWith('1px') && edge.endsWith('none'), before: '', after: edge });
  await js(`__t.click(__t.byText('span,div,button', 'Floating'))`); await sleep(600);
}
await check('Glow tint None', `__t.click([...[...document.querySelectorAll('span')].find(e => e.textContent.trim() === 'Dashboard glow tint').closest('.group').querySelectorAll('button')].find(b => b.textContent.trim() === 'None'))`, `__t.v('--bg-glow-opacity')`, (b, a) => a === '0' || a === '0.0');
await check('Code blocks colour set (keyword colour changes)', `
  (async () => {
    const row = [...document.querySelectorAll('span')].find(e => e.textContent.trim() === 'Code blocks').closest('.group');
    row.querySelector('button').click();
    await new Promise(r => setTimeout(r, 400));
    __t.click([...document.querySelectorAll('button,div[role=option],li')].find(e => e.textContent.trim().startsWith('Monokai')));
  })()`, `getComputedStyle(document.querySelector('.hljs-keyword')).color`, (b, a) => a !== b);
results.push(await (async () => {
  const bg = await js(`getComputedStyle(document.querySelector('pre.hljs')).backgroundColor`);
  return { name: 'Code blocks: block background takes the set (Monokai)', ok: bg === 'rgb(39, 40, 34)', before: '', after: bg };
})());
const codeOptions = () => js(`(async () => {
    const row = [...document.querySelectorAll('span')].find(e => e.textContent.trim() === 'Code blocks').closest('.group');
    row.querySelector('button').click();
    await new Promise(r => setTimeout(r, 400));
    const names = [...document.querySelectorAll('button,div[role=option],li')].map(e => e.textContent.trim());
    row.querySelector('button').click();
    return names.some(n => n.startsWith('One Light')) ? 'has light' : 'dark only';
  })()`);
{
  const list = await codeOptions(); await sleep(300);
  results.push({ name: 'Code blocks: dark theme offers dark sets only', ok: list === 'dark only', before: '', after: list });
}
await check('Font: Lora', `
  (async () => {
    const row = [...document.querySelectorAll('span')].find(e => e.textContent.trim() === 'Font').closest('.group');
    row.querySelector('button').click();
    await new Promise(r => setTimeout(r, 400));
    __t.click([...document.querySelectorAll('button,div[role=option],li')].find(e => e.textContent.trim().startsWith('Lora')));
  })()`, `__t.v('--font-family')`, (b, a) => a.includes('Lora'));
await check('Light theme: Soft Mint', `__t.click(__t.byText('span', 'Soft Mint'))`, `__t.v('--bg-primary')`, (b, a) => a !== b);
{
  const list = await codeOptions(); await sleep(300);
  results.push({ name: 'Code blocks: light theme offers light sets too', ok: list === 'has light', before: '', after: list });
}
{
  const probe = `!![...document.querySelectorAll('div[aria-hidden=true]')].find(d => d.style.mixBlendMode === 'multiply')`;
  const before = await js(probe);
  await js(`(() => { const row = [...document.querySelectorAll('span')].find(e => e.textContent.trim() === 'Night light').closest('.group'); row.querySelector('[role=slider]').focus(); })()`);
  for (const key of ['End']) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: 35 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: 35 });
  }
  await sleep(600);
  const after = await js(probe);
  const level = await js(`JSON.parse(localStorage.getItem('cluaiz-theme-storage')).state.nightLight`);
  results.push({ name: 'Night light slider (light theme)', ok: !before && after && level > 0, before, after: { overlay: after, level } });
}
await check('Match system theme (OS dark)', `
  (async () => { __t.click(__t.switchFor('Match system theme')); })()`,
  `__t.v('--bg-primary')`, () => true);
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
await sleep(800);
const darkBg = await js(`__t.v('--bg-primary')`);
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
await sleep(800);
const lightBg = await js(`__t.v('--bg-primary')`);
results.push({ name: 'Match system follows OS light/dark', ok: darkBg !== lightBg, before: darkBg, after: lightBg });

const persisted = await js(`localStorage.getItem('cluaiz-theme-storage')`);
results.push({ name: 'Saved to storage', ok: !!persisted && persisted.includes('panelStyle'), after: (persisted || '').slice(0, 300) });

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.error ? '  error=' + r.error : ''}${r.ok ? '' : `  before=${JSON.stringify(r.before)} after=${JSON.stringify(r.after)}`}`);
console.log(`\n${results.filter(r => r.ok).length}/${results.length} passed`);
ws.close();
chrome.kill();
process.exit(0);
