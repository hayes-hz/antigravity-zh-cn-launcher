'use strict';

/**
 * Antigravity 内置中文界面启动器（Windows）
 * - 不修改 Antigravity.exe / app.asar / language_server.exe
 * - 仅通过 127.0.0.1:19222 的 CDP 预文档注入 APP_CONFIG
 * - 右下角浮窗支持中英文切换，切换时用旧界面快照做无缝过渡
 * - `zh-CN` 启动中文；`restore` 恢复原始 app_storage 标志并启动默认英文
 */

const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const MODE = process.argv[2] === 'restore' ? 'restore' : 'zh-CN';
const PORT = 19222;
const LOCALAPPDATA = process.env.LOCALAPPDATA;
const APPDATA = process.env.APPDATA;
const EXE = path.join(LOCALAPPDATA, 'Programs', 'antigravity', 'Antigravity.exe');
const LANGUAGE_SERVER = path.join(LOCALAPPDATA, 'Programs', 'antigravity', 'resources', 'bin', 'language_server.exe');
const CONFIG = path.join(APPDATA, 'Antigravity', 'app_storage.json');
const SUPPORT = path.join(APPDATA, 'Antigravity', 'zh-cn-launcher');
const BACKUP_DIR = path.join(SUPPORT, 'backup');
const BACKUP = path.join(BACKUP_DIR, 'app_storage.before-zh-CN.json');
const LOG = path.join(SUPPORT, 'last-run.log');
const STATUS = path.join(SUPPORT, 'status.txt');
const STATE = path.join(SUPPORT, 'launcher-state.json');
const FLAG_KEY = 'jetski.developer.customFlagOverrides';
const FLAG_NAME = 'enable-i18n';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function buildInjectionSource(posterDataUrl = '') {
  return `(() => {
  const PREF_KEY = 'agy.locale.pref';
  const THEME_KEY = 'agy.theme.boot';
  const ALLOWED = { 'zh-CN': true, 'en': true };
  const BOOT_POSTER = ${JSON.stringify(posterDataUrl || '')};
  let initialLocale = 'zh-CN';
  try {
    const saved = sessionStorage.getItem(PREF_KEY);
    if (saved && ALLOWED[saved]) initialLocale = saved;
  } catch (_) {}
  let bootTheme = { bg: '#F5F5F5', scheme: 'light' };
  try {
    const savedTheme = JSON.parse(sessionStorage.getItem(THEME_KEY) || 'null');
    if (savedTheme && typeof savedTheme.bg === 'string' && savedTheme.bg) {
      bootTheme = { bg: savedTheme.bg, scheme: savedTheme.scheme === 'dark' ? 'dark' : 'light' };
    }
  } catch (_) {}
  const applyBootTheme = () => {
    try {
      const html = document.documentElement;
      if (!html) return;
      html.style.setProperty('background-color', bootTheme.bg, 'important');
      html.style.colorScheme = bootTheme.scheme;
      if (BOOT_POSTER) {
        html.style.setProperty('background-image', 'url("' + BOOT_POSTER + '")', 'important');
        html.style.setProperty('background-size', '100% 100%', 'important');
        html.style.setProperty('background-repeat', 'no-repeat', 'important');
        html.style.setProperty('background-position', 'center', 'important');
      }
      if (!document.getElementById('agy-boot-style')) {
        const styleEl = document.createElement('style');
        styleEl.id = 'agy-boot-style';
        styleEl.textContent = 'html{background-color:' + bootTheme.bg + ' !important;}body,#root{background-color:transparent !important;}';
        (document.head || html).appendChild(styleEl);
      }
    } catch (_) {}
  };
  let posterEl = null;
  const mountPosterOverlay = () => {
    if (!BOOT_POSTER || posterEl) return;
    try {
      const parent = document.body || document.documentElement;
      const html = document.documentElement;
      if (!parent || !html) return;
      posterEl = document.createElement('div');
      posterEl.id = 'agy-switch-poster';
      posterEl.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background-color:' + bootTheme.bg + ';background-image:url("' + BOOT_POSTER + '");background-size:100% 100%;background-repeat:no-repeat;background-position:center;pointer-events:none;opacity:1;transition:opacity .12s ease;will-change:opacity;';
      parent.appendChild(posterEl);
      html.style.removeProperty('background-image');
      html.style.removeProperty('background-size');
      html.style.removeProperty('background-repeat');
      html.style.removeProperty('background-position');
    } catch (_) {}
  };
  const revealApp = () => {
    if (!posterEl) return;
    const el = posterEl;
    posterEl = null;
    try {
      el.style.opacity = '0';
      setTimeout(() => { try { el.remove(); } catch (_) {} }, 160);
    } catch (_) {
      try { el.remove(); } catch (_) {}
    }
  };
  const waitAndReveal = () => {
    if (!BOOT_POSTER) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      const root = document.getElementById('root');
      const ready = document.readyState !== 'loading' && root && root.childElementCount > 0;
      if (ready || tries > 120) {
        clearInterval(timer);
        try {
          const start = Number(sessionStorage.getItem('agy.switch.t0') || 0);
          if (start) console.debug('__AGY_LOCALE_READY__', Date.now() - start);
        } catch (_) {}
        setTimeout(revealApp, ready ? 30 : 0);
      }
    }, 30);
  };
  const onDomReady = () => {
    applyBootTheme();
    mountPosterOverlay();
    waitAndReveal();
  };
  applyBootTheme();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onDomReady, { once: true });
  else onDomReady();
  window.__AGY_UI_LOCALE__ = initialLocale;
  const FORCE = { devMode: true, locale: initialLocale };
  const normalize = (value) => Object.assign({}, (value && typeof value === 'object') ? value : {}, FORCE);
  let current = normalize({});
  const define = (name) => {
    try {
      Object.defineProperty(window, name, {
        configurable: true,
        enumerable: true,
        get() { return current; },
        set(value) { current = normalize(value); }
      });
    } catch (error) {
      try { window[name] = current; } catch (_) {}
    }
  };
  define('__APP_CONFIG__');
  define('APP_CONFIG');

  const mountSwitcher = () => {
    try {
      if (!document.documentElement || document.getElementById('agy-locale-switcher-root')) return;
      const host = document.createElement('div');
      host.id = 'agy-locale-switcher-root';
      host.setAttribute('data-agy-locale-switcher', 'true');
      host.style.cssText = 'all: initial; position: fixed; right: 18px; bottom: 18px; z-index: 2147483647; pointer-events: auto;';
      const shadow = host.attachShadow({ mode: 'open' });
      const style = '.wrap{display:flex;align-items:center;gap:2px;padding:3px;border-radius:999px;background:rgba(24,24,27,.92);border:1px solid rgba(255,255,255,.18);box-shadow:0 6px 18px rgba(0,0,0,.22);font-family:system-ui,-apple-system,"Segoe UI","Microsoft YaHei",sans-serif;font-size:12px;line-height:1;user-select:none;backdrop-filter:blur(8px);}button{all:unset;cursor:pointer;padding:7px 11px;border-radius:999px;color:rgba(255,255,255,.72);font-weight:600;letter-spacing:.02em;transition:background .12s ease,color .12s ease,opacity .12s ease;white-space:nowrap;}button:hover{color:#fff;background:rgba(255,255,255,.12);}button.active,button.active:hover{background:#fff;color:#18181b;}button.switching{animation:agyPulse .55s ease-in-out infinite;}@keyframes agyPulse{0%,100%{opacity:1}50%{opacity:.5}}';
      const zhClass = initialLocale === 'zh-CN' ? 'active' : '';
      const enClass = initialLocale === 'en' ? 'active' : '';
      shadow.innerHTML = '<style>' + style + '</style>' +
        '<div class="wrap" role="group" aria-label="界面语言 / Interface language" title="切换界面语言 / Switch language">' +
        '<button type="button" data-locale="zh-CN" class="' + zhClass + '" aria-pressed="' + (initialLocale === 'zh-CN') + '">中文</button>' +
        '<button type="button" data-locale="en" class="' + enClass + '" aria-pressed="' + (initialLocale === 'en') + '">EN</button>' +
        '</div>';
      let switching = false;
      const localeButtons = shadow.querySelectorAll('button[data-locale]');
      localeButtons.forEach((button) => {
        button.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (switching) return;
          const target = button.getAttribute('data-locale');
          if (!ALLOWED[target] || target === initialLocale) return;
          switching = true;
          localeButtons.forEach((item) => {
            const active = item.getAttribute('data-locale') === target;
            item.classList.toggle('active', active);
            item.setAttribute('aria-pressed', String(active));
            item.classList.toggle('switching', active);
          });
          try {
            let resolvedBg = bootTheme.bg || '#F5F5F5';
            try {
              const probe = document.createElement('div');
              probe.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;background-color:var(--background);';
              (document.body || document.documentElement).appendChild(probe);
              const computed = getComputedStyle(probe).backgroundColor;
              probe.remove();
              if (computed && computed !== 'rgba(0, 0, 0, 0)' && computed !== 'transparent') resolvedBg = computed;
            } catch (_) {}
            const scheme = (document.documentElement.style.colorScheme === 'dark' || getComputedStyle(document.documentElement).colorScheme === 'dark') ? 'dark' : 'light';
            sessionStorage.setItem(THEME_KEY, JSON.stringify({ bg: resolvedBg, scheme }));
          } catch (_) {}
          try { sessionStorage.setItem(PREF_KEY, target); } catch (_) {}
          try { sessionStorage.setItem('agy.switch.t0', String(Date.now())); } catch (_) {}
          try { console.debug('__AGY_LOCALE_SWITCH__', target); } catch (_) {}
          setTimeout(() => { try { location.reload(); } catch (_) {} }, 700);
        }, true);
      });
      document.documentElement.appendChild(host);
    } catch (_) {}
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountSwitcher, { once: true });
  else mountSwitcher();
  window.addEventListener('load', mountSwitcher, { once: true });
})();`;
}

function log(message, data) {
  const suffix = data === undefined ? '' : `\n${typeof data === 'string' ? data : JSON.stringify(data, null, 2)}`;
  fs.appendFileSync(LOG, `[${new Date().toISOString()}] [${MODE}] ${message}${suffix}\n`, 'utf8');
}

function writeStatus(state, detail = '') {
  try {
    fs.writeFileSync(STATUS, `${state}\n${detail}\n`, 'utf8');
  } catch (_) {}
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

function writeJsonAtomic(file, value) {
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(value, null, 2), 'utf8');
  JSON.parse(fs.readFileSync(temp, 'utf8'));
  try {
    fs.renameSync(temp, file);
  } catch (error) {
    fs.copyFileSync(temp, file);
    try { fs.unlinkSync(temp); } catch (_) {}
  }
}

function powershell(script) {
  return execFileSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000
  }).trim();
}

function antigravityRunning() {
  try {
    const output = execFileSync('tasklist', ['/FI', 'IMAGENAME eq Antigravity.exe', '/NH'], {
      encoding: 'utf8', windowsHide: true, timeout: 10000
    });
    return /Antigravity\.exe/i.test(output);
  } catch (_) {
    return false;
  }
}

async function killAntigravity() {
  for (const image of ['Antigravity.exe', 'language_server.exe']) {
    try {
      execFileSync('taskkill', ['/IM', image, '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 10000 });
    } catch (_) {}
  }
  for (let i = 0; i < 20 && antigravityRunning(); i++) await sleep(250);
}

async function closeAntigravityForRestore() {
  if (!antigravityRunning()) return;
  try {
    powershell("Get-Process -Name Antigravity -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object { $null = $_.CloseMainWindow() }");
  } catch (_) {}
  for (let i = 0; i < 8 && antigravityRunning(); i++) await sleep(500);
  if (antigravityRunning()) await killAntigravity();
}

function validateSignature() {
  const modulePath = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\Modules\\Microsoft.PowerShell.Security\\Microsoft.PowerShell.Security.psd1';
  const script = `Import-Module '${modulePath}' -ErrorAction Stop; (Get-AuthenticodeSignature -LiteralPath '${EXE.replace(/'/g, "''")}').Status`;
  const status = powershell(script);
  if (status !== 'Valid') throw new Error(`Antigravity.exe 签名校验异常: ${status || '未知状态'}`);
  log('签名校验通过', status);
}

function binaryContains(file, text) {
  const needle = Buffer.from(text, 'utf8');
  const fd = fs.openSync(file, 'r');
  try {
    const chunk = Buffer.allocUnsafe(4 * 1024 * 1024);
    let carry = Buffer.alloc(0);
    let position = 0;
    while (true) {
      const count = fs.readSync(fd, chunk, 0, chunk.length, position);
      if (!count) return false;
      position += count;
      const buffer = Buffer.concat([carry, chunk.subarray(0, count)]);
      if (buffer.includes(needle)) return true;
      carry = buffer.subarray(Math.max(0, buffer.length - needle.length + 1));
    }
  } finally {
    fs.closeSync(fd);
  }
}

function ensureBackup() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  if (!fs.existsSync(BACKUP)) {
    fs.copyFileSync(CONFIG, BACKUP, fs.constants.COPYFILE_EXCL);
    const current = readJson(CONFIG);
    log('已备份原始 app_storage.json', { path: BACKUP, flag: current[FLAG_KEY] === undefined ? null : current[FLAG_KEY] });
  } else {
    readJson(BACKUP);
    log('使用已有原始 app_storage.json 备份', BACKUP);
  }
}

function setChineseFlag() {
  const config = readJson(CONFIG);
  let overrides = {};
  if (Object.prototype.hasOwnProperty.call(config, FLAG_KEY)) {
    const current = config[FLAG_KEY];
    try {
      const parsed = typeof current === 'string' ? JSON.parse(current) : current;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) overrides = { ...parsed };
    } catch (_) {}
  }
  const before = JSON.stringify(overrides);
  overrides[FLAG_NAME] = true;
  const value = JSON.stringify(overrides);
  const changed = before !== value || config[FLAG_KEY] !== value;
  config[FLAG_KEY] = value;
  if (changed) writeJsonAtomic(CONFIG, config);
  const verified = readJson(CONFIG);
  if (verified[FLAG_KEY] !== value) throw new Error('app_storage.json 写入后校验失败');
  log('已写入中文标志', { key: FLAG_KEY, value: verified[FLAG_KEY], changed });
}

function restoreOriginalFlag() {
  const config = readJson(CONFIG);
  if (fs.existsSync(BACKUP)) {
    const original = readJson(BACKUP);
    if (Object.prototype.hasOwnProperty.call(original, FLAG_KEY)) config[FLAG_KEY] = original[FLAG_KEY];
    else delete config[FLAG_KEY];
  } else {
    let overrides = {};
    if (Object.prototype.hasOwnProperty.call(config, FLAG_KEY)) {
      try {
        const parsed = typeof config[FLAG_KEY] === 'string' ? JSON.parse(config[FLAG_KEY]) : config[FLAG_KEY];
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) overrides = { ...parsed };
      } catch (_) {}
    }
    delete overrides[FLAG_NAME];
    if (Object.keys(overrides).length) config[FLAG_KEY] = JSON.stringify(overrides);
    else delete config[FLAG_KEY];
  }
  writeJsonAtomic(CONFIG, config);
  const verified = readJson(CONFIG);
  log('已恢复原始中文标志配置', { flagPresent: Object.prototype.hasOwnProperty.call(verified, FLAG_KEY), value: verified[FLAG_KEY] === undefined ? null : verified[FLAG_KEY] });
}

function launchOriginal(debug) {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.NODE_OPTIONS;
  const args = debug ? [`--remote-debugging-port=${PORT}`, '--remote-debugging-address=127.0.0.1'] : [];
  const child = spawn(EXE, args, { detached: true, stdio: 'ignore', env, windowsHide: false });
  child.on('error', (error) => log('启动 Antigravity 失败', error.message));
  child.unref();
  log('已启动 Antigravity', { pid: child.pid, debug, args });
  return child;
}

async function cdpTargets() {
  const response = await fetch(`http://127.0.0.1:${PORT}/json/list`, { signal: AbortSignal.timeout(1500) });
  if (!response.ok) throw new Error(`CDP HTTP ${response.status}`);
  return response.json();
}

function isAppTarget(target, expectedPort) {
  if (!target || target.type !== 'page' || !target.webSocketDebuggerUrl) return false;
  try {
    const url = new URL(target.url);
    if (url.protocol !== 'http:') return false;
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') return false;
    if (expectedPort && url.port !== String(expectedPort)) return false;
    if (url.pathname.startsWith('/devtools')) return false;
    return true;
  } catch (_) {
    return false;
  }
}

function chooseMainTarget(targets) {
  const candidates = targets.filter((target) => isAppTarget(target, null));
  const titled = candidates.find((target) => /^Antigravity/i.test(target.title || ''));
  if (titled) return titled;
  return candidates.find((target) => {
    try {
      const url = new URL(target.url);
      return url.pathname === '/' && !url.search && !url.hash;
    } catch (_) {
      return false;
    }
  }) || null;
}

async function waitForAppTarget(timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const targets = await cdpTargets();
      const target = chooseMainTarget(targets);
      if (target) return { target, port: new URL(target.url).port };
    } catch (error) {
      lastError = error;
    }
    await sleep(500);
  }
  throw new Error(`等待 Antigravity 页面超时${lastError ? `: ${lastError.message}` : ''}`);
}

async function assertLoopbackOnly() {
  for (let attempt = 0; attempt < 20; attempt++) {
    const output = execFileSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8', windowsHide: true, timeout: 10000 });
    const listeners = output.split(/\r?\n/).map((line) => line.trim().split(/\s+/))
      .filter((parts) => parts.length >= 5 && /^TCP$/i.test(parts[0]) && /^LISTENING$/i.test(parts[3]) && parts[1].endsWith(`:${PORT}`))
      .map((parts) => parts[1]);
    if (listeners.length) {
      if (listeners.some((address) => address !== `127.0.0.1:${PORT}`)) {
        throw new Error(`CDP 监听地址不符合仅本机要求: ${listeners.join(', ')}`);
      }
      log('CDP 监听地址验证通过', listeners);
      return;
    }
    await sleep(250);
  }
  throw new Error(`未发现 CDP 端口 ${PORT} 的监听记录`);
}

class CdpClient {
  constructor(url, onEvent) {
    this.nextId = 0;
    this.pending = new Map();
    this.closed = false;
    this.onEvent = onEvent || null;
    this.ws = new WebSocket(url);
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', () => reject(new Error('CDP WebSocket 连接失败')), { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      let message;
      try { message = JSON.parse(event.data); } catch (_) { return; }
      if (!message.id) {
        if (this.onEvent) {
          try { this.onEvent(message); } catch (_) {}
        }
        return;
      }
      if (!this.pending.has(message.id)) return;
      const { resolve, reject, timer } = this.pending.get(message.id);
      clearTimeout(timer);
      this.pending.delete(message.id);
      if (message.error) reject(new Error(`${message.error.message} (${message.error.code})`));
      else resolve(message.result || {});
    });
    this.ws.addEventListener('close', () => {
      this.closed = true;
      for (const { reject, timer } of this.pending.values()) {
        clearTimeout(timer);
        reject(new Error('CDP 连接已关闭'));
      }
      this.pending.clear();
    });
    this.ws.addEventListener('error', () => { this.closed = true; });
  }

  async call(method, params = {}, timeoutMs = 15000) {
    await this.ready;
    if (this.closed) throw new Error('CDP 连接已关闭');
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`${method} 调用超时`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    try { this.ws.close(); } catch (_) {}
  }
}

async function waitForLocale(client, expectedLocale, timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    try {
      const response = await client.call('Runtime.evaluate', {
        expression: `JSON.stringify({
          ready: document.readyState,
          title: document.title,
          url: location.href,
          lang: document.documentElement ? document.documentElement.lang : '',
          cfg: window.__APP_CONFIG__ ? { devMode: window.__APP_CONFIG__.devMode, locale: window.__APP_CONFIG__.locale, appVersion: window.__APP_CONFIG__.appVersion } : null,
          alias: window.APP_CONFIG ? { devMode: window.APP_CONFIG.devMode, locale: window.APP_CONFIG.locale } : null,
          widget: !!document.getElementById('agy-locale-switcher-root'),
          text: document.body ? document.body.innerText.slice(0, 1600) : ''
        })`,
        returnByValue: true
      }, 10000);
      const raw = response.result && response.result.value;
      if (raw) {
        const parsed = JSON.parse(raw);
        parsed.han = (parsed.text.match(/[\u4e00-\u9fff]/g) || []).length;
        last = parsed;
        const langOk = expectedLocale === 'zh-CN' ? /^zh/i.test(parsed.lang || '') : /^en/i.test(parsed.lang || '');
        const textOk = expectedLocale === 'zh-CN' ? parsed.han >= 8 : /New Conversation|Settings|Automations|Plugins/i.test(parsed.text || '');
        if (parsed.ready === 'complete' && parsed.cfg && parsed.cfg.devMode === true && parsed.cfg.locale === expectedLocale &&
            parsed.alias && parsed.alias.devMode === true && parsed.alias.locale === expectedLocale &&
            parsed.widget === true && langOk && textOk) {
          return parsed;
        }
      }
    } catch (_) {}
    await sleep(500);
  }
  throw new Error(`页面未切换到 ${expectedLocale}: ${JSON.stringify(last)}`);
}

async function injectTarget(target) {
  let session = null;
  const handleSwitchSignal = async (targetLocale) => {
    if (!session || session.client.closed) return;
    log('收到浮窗切换信号，捕获旧界面快照', { targetId: target.id, targetLocale });
    try {
      const shot = await session.client.call('Page.captureScreenshot', { format: 'jpeg', quality: 78, captureBeyondViewport: false }, 6000);
      if (!shot || !shot.data) throw new Error('截图失败');
      const poster = 'data:image/jpeg;base64,' + shot.data;
      const previousId = session.scriptId;
      const added = await session.client.call('Page.addScriptToEvaluateOnNewDocument', { source: buildInjectionSource(poster) });
      session.scriptId = added.identifier;
      if (previousId) {
        try { await session.client.call('Page.removeScriptToEvaluateOnNewDocument', { identifier: previousId }); } catch (_) {}
      }
      log('已注册带旧界面快照的切换脚本', { targetId: target.id, posterBytes: Math.round(poster.length * 0.75), identifier: added.identifier });
      await session.client.call('Runtime.evaluate', { expression: 'location.reload()' });
      const registeredId = added.identifier;
      setTimeout(async () => {
        if (!session || session.client.closed) return;
        if (session.scriptId !== registeredId) return;
        try {
          const base = await session.client.call('Page.addScriptToEvaluateOnNewDocument', { source: buildInjectionSource('') });
          session.scriptId = base.identifier;
          try { await session.client.call('Page.removeScriptToEvaluateOnNewDocument', { identifier: registeredId }); } catch (_) {}
          log('切换完成，恢复常规注入脚本', { targetId: target.id });
        } catch (_) {}
      }, 2600);
    } catch (error) {
      log('无缝切换失败，回退普通重载', { targetId: target.id, error: error.message });
      try { await session.client.call('Runtime.evaluate', { expression: 'location.reload()' }); } catch (_) {}
    }
  };
  const client = new CdpClient(target.webSocketDebuggerUrl, (message) => {
    if (message.method !== 'Runtime.consoleAPICalled') return;
    const args = message.params && Array.isArray(message.params.args) ? message.params.args : [];
    const values = args.map((arg) => (arg && arg.value !== undefined ? String(arg.value) : '')).join(' ');
    if (values.includes('__AGY_LOCALE_READY__')) {
      const readyMs = args.map((arg) => (arg && arg.value)).find((value) => typeof value === 'number');
      log('浮窗切换完成，新界面已就绪', { targetId: target.id, readyMs: readyMs === undefined ? null : readyMs });
      return;
    }
    if (!values.includes('__AGY_LOCALE_SWITCH__')) return;
    const targetLocale = args.map((arg) => (arg && arg.value)).find((value) => value === 'en' || value === 'zh-CN') || '';
    handleSwitchSignal(targetLocale);
  });
  session = { client, scriptId: null, targetId: target.id };
  try {
    await client.call('Page.enable');
    await client.call('Runtime.enable');
    let expectedLocale = 'zh-CN';
    try {
      const currentPref = await client.call('Runtime.evaluate', {
        expression: "(() => { try { return sessionStorage.getItem('agy.locale.pref') || 'zh-CN'; } catch (_) { return 'zh-CN'; } })()",
        returnByValue: true
      }, 10000);
      const value = currentPref.result && currentPref.result.value;
      if (value === 'en' || value === 'zh-CN') expectedLocale = value;
    } catch (_) {}
    const added = await client.call('Page.addScriptToEvaluateOnNewDocument', { source: buildInjectionSource('') });
    session.scriptId = added.identifier;
    log('CDP 注入脚本已注册', { targetId: target.id, url: target.url, identifier: added.identifier, locale: expectedLocale });
    await client.call('Page.reload', { ignoreCache: false });
    const verified = await waitForLocale(client, expectedLocale, 40000);
    log('界面验证通过', {
      targetId: target.id,
      title: verified.title,
      url: verified.url,
      lang: verified.lang,
      devMode: verified.cfg.devMode,
      locale: verified.cfg.locale,
      alias: verified.alias,
      widget: verified.widget,
      han: verified.han,
      sample: verified.text.slice(0, 180)
    });
    return { client, verified, locale: expectedLocale, session };
  } catch (error) {
    client.close();
    throw error;
  }
}

async function watchLoop(injected, appPort) {
  let misses = 0;
  while (true) {
    await sleep(1500);
    if (!antigravityRunning()) {
      try { await cdpTargets(); } catch (_) {
        log('Antigravity 已退出，CDP 注入守护结束');
        return;
      }
    }
    let targets;
    try {
      targets = await cdpTargets();
      misses = 0;
    } catch (error) {
      misses++;
      if (misses >= 5 && !antigravityRunning()) {
        log('CDP 端口已关闭且 Antigravity 已退出，注入守护结束');
        return;
      }
      continue;
    }
    for (const target of targets) {
      if (!isAppTarget(target, appPort)) continue;
      const existing = injected.get(target.id);
      if (existing && !existing.client.closed) continue;
      if (existing) injected.delete(target.id);
      try {
        const result = await injectTarget(target);
        injected.set(target.id, result);
        log('新页面注入完成', { targetId: target.id, url: target.url });
      } catch (error) {
        log('新页面注入失败', { targetId: target.id, url: target.url, error: error.message });
      }
    }
    for (const [id, record] of injected) {
      if (record.client.closed) injected.delete(id);
    }
  }
}

async function rollbackAfterFailure(error) {
  log('启动或验证失败，立即回滚', error.stack || String(error));
  try { await killAntigravity(); log('已结束异常实例'); } catch (killError) { log('结束异常实例失败', killError.message); }
  try { restoreOriginalFlag(); } catch (restoreError) { log('恢复配置失败', restoreError.stack || restoreError.message); }
  try { launchOriginal(false); log('已按默认参数重新启动 Antigravity'); } catch (launchError) { log('回滚启动失败', launchError.message); }
}

async function runChinese() {
  if (!fs.existsSync(EXE) || !fs.existsSync(CONFIG) || !fs.existsSync(LANGUAGE_SERVER)) {
    throw new Error('未找到 Antigravity 主程序、语言服务或 app_storage.json');
  }
  validateSignature();
  if (!binaryContains(LANGUAGE_SERVER, 'i18n/zh-CN.json')) {
    throw new Error('language_server 内未找到 i18n/zh-CN.json');
  }
  log('language_server 中文资源路径验证通过');

  let existingTargets = null;
  if (antigravityRunning()) {
    try {
      const targets = await cdpTargets();
      if (targets.some((target) => isAppTarget(target, null))) {
        existingTargets = targets;
        log('检测到已运行的本机调试实例，直接接管注入');
      }
    } catch (_) {}
    if (!existingTargets) {
      for (let i = 0; i < 6 && antigravityRunning(); i++) await sleep(500);
      if (antigravityRunning()) {
        throw new Error('Antigravity 正在运行但未开启本机调试端口。请先完全退出 Antigravity，再双击中文启动器。');
      }
    }
  }

  let mutated = false;
  let launched = false;
  try {
    validateSignature();
    ensureBackup();
    setChineseFlag();
    mutated = true;

    let appPort;
    let candidates;
    if (existingTargets) {
      const main = chooseMainTarget(existingTargets);
      if (!main) throw new Error('未找到可接管的 Antigravity 主页面');
      appPort = new URL(main.url).port;
      candidates = existingTargets.filter((target) => isAppTarget(target, appPort));
    } else {
      launchOriginal(true);
      launched = true;
      const found = await waitForAppTarget(45000);
      appPort = found.port;
      candidates = [found.target];
    }

    await assertLoopbackOnly();
    const injected = new Map();
    let primary = null;
    for (const target of candidates) {
      try {
        const result = await injectTarget(target);
        injected.set(target.id, result);
        if (!primary) primary = result;
      } catch (error) {
        if (!primary) throw error;
        log('非主页面注入失败', { targetId: target.id, error: error.message });
      }
    }
    if (!primary) throw new Error('未找到可注入的 Antigravity 主页面');

    fs.writeFileSync(STATE, JSON.stringify({
      mode: 'zh-CN',
      state: 'ready',
      port: PORT,
      appPort,
      watcherPid: process.pid,
      verifiedAt: new Date().toISOString(),
      title: primary.verified.title,
      url: primary.verified.url,
      lang: primary.verified.lang,
      config: {
        devMode: primary.verified.cfg.devMode,
        locale: primary.verified.cfg.locale,
        alias: primary.verified.alias
      },
      han: primary.verified.han,
      sample: primary.verified.text.slice(0, 240)
    }, null, 2) + '\n', 'utf8');
    writeStatus('READY');
    log('中文启动流程完成，保持 CDP 注入守护');
    await watchLoop(injected, appPort);
  } catch (error) {
    if (launched || mutated) await rollbackAfterFailure(error);
    else log('启动前失败，未改动配置', error.stack || String(error));
    writeStatus('FAILED', error.message);
    process.exitCode = 1;
  }
}

async function runRestore() {
  if (!fs.existsSync(EXE) || !fs.existsSync(CONFIG)) {
    throw new Error('未找到 Antigravity 主程序或 app_storage.json');
  }
  validateSignature();
  log('开始恢复默认英文界面');
  await closeAntigravityForRestore();
  restoreOriginalFlag();
  launchOriginal(false);
  await sleep(3000);
  if (!antigravityRunning()) throw new Error('恢复英文后 Antigravity 未保持运行');
  const config = readJson(CONFIG);
  const flagPresent = Object.prototype.hasOwnProperty.call(config, FLAG_KEY);
  if (flagPresent) throw new Error(`恢复后仍存在 ${FLAG_KEY}`);
  fs.writeFileSync(STATE, JSON.stringify({
    mode: 'restore',
    state: 'restored',
    restoredAt: new Date().toISOString(),
    flagPresent,
    note: '已恢复原始 app_storage.json 标志并启动默认英文入口'
  }, null, 2) + '\n', 'utf8');
  writeStatus('RESTORED');
  log('已恢复默认英文并启动原版入口');
}

async function main() {
  fs.mkdirSync(SUPPORT, { recursive: true });
  fs.writeFileSync(LOG, '', 'utf8');
  writeStatus('STARTING');
  log('开始执行', { mode: MODE, node: process.version, pid: process.pid });
  try {
    if (MODE === 'restore') await runRestore();
    else await runChinese();
  } catch (error) {
    log('执行失败', error.stack || String(error));
    writeStatus('FAILED', error.message);
    process.exitCode = 1;
  }
}

main();
