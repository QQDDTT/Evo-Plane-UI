// Evo-Plane Portal Runtime (Zero innerHTML · Standard i18n · Obsidian/Porcelain · A11Y inert drawer)

const STORAGE_LANG_KEY = 'evo_plane_portal_lang';
const STORAGE_THEME_KEY = 'evo_plane_portal_theme';

const QUICKSTART_COMMANDS = {
  win: `.\\scripts\\Init-LocalSecrets.ps1\n& "$env:LOCALAPPDATA\\Evo-Plane\\cargo-target\\release\\evo-plane-core.exe" bootstrap\n.\\scripts\\Start-Desktop.ps1`,
  build: `.\\scripts\\Test-AllUnitTests.ps1\n.\\scripts\\Build-Release.ps1\n.\\scripts\\Build-Desktop.ps1\n.\\scripts\\Test-SmokeE2E.ps1`,
  mobile: `& "$env:LOCALAPPDATA\\Evo-Plane\\cargo-target\\release\\evo-plane-core.exe" ctl devices pair-code\n# Enter the 6-char code inside Evo-UI Player -> Auth (Mobile locks to /proxy)`,
};

const DIAG_META = [
  { src: './assets/images/arch-control-plane.svg', capKey: 'hero.diagCap1' },
  { src: './assets/images/arch-cli-agents.svg', capKey: 'hero.diagCap2' },
  { src: './assets/images/arch-dual-domain.svg', capKey: 'hero.diagCap3' },
];

const EPUI_KEYWORDS = new Set([
  'package', 'version', 'tokens', 'root', 'layout', 'col', 'row', 'panel',
  'scroll', 'button', 'input', 'text', 'badge', 'card', 'scene3d', 'stage2d',
  'camera', 'avatar', 'live2d', 'sprite', 'hud', 'states', 'from', 'override',
  'when', 'on', 'click', 'submit', 'use', 'in', 'key', 'fill', 'align', 'anchor',
  'bind', 'placeholder', 'fallback', 'requires_api', 'capabilities', 'shader',
  'look_at', 'motion', 'expr', 'width', 'padding', 'radius', 'border', 'flex',
  'justify', 'background', 'backdrop_blur', 'core.confirm_gate',
]);

function getNested(obj, path) {
  return String(path || '').split('.').reduce((acc, k) => (acc && Object.prototype.hasOwnProperty.call(acc, k) ? acc[k] : undefined), obj);
}

function detectInitialLang() {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('lang');
    if (q === 'en' || q === 'zh-CN') return q;
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    if (saved === 'en' || saved === 'zh-CN') return saved;
  } catch (_) { /* ignore */ }
  const nav = (navigator.language || 'en').toLowerCase();
  return nav.startsWith('zh') ? 'zh-CN' : 'en';
}

function detectInitialTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === 'obsidian' || saved === 'porcelain') return saved;
  } catch (_) { /* ignore */ }
  return 'obsidian';
}

function appendHighlightedEpuiLine(parent, line) {
  const tokenRe = /("(?:\\.|[^"\\])*"|@[a-zA-Z_][a-zA-Z0-9_.-]*|\$[a-zA-Z_][a-zA-Z0-9_.]*|#[0-9a-fA-F]{3,8}|\b\d+(?:\.\d+)?(?:px|ms|%)?\b|\b[a-zA-Z_][a-zA-Z0-9_.]*\b)/g;
  let last = 0;
  let match = tokenRe.exec(line);
  while (match !== null) {
    if (match.index > last) {
      parent.appendChild(document.createTextNode(line.slice(last, match.index)));
    }
    const tok = match[0];
    let cls = '';
    if (tok.startsWith('"')) cls = 'tok-str';
    else if (tok.startsWith('@')) cls = 'tok-dir';
    else if (tok.startsWith('$')) cls = 'tok-ref';
    else if (tok.startsWith('#') || /^\d/.test(tok)) cls = 'tok-num';
    else if (EPUI_KEYWORDS.has(tok)) cls = 'tok-kw';
    if (cls) {
      const span = document.createElement('span');
      span.className = cls;
      span.textContent = tok;
      parent.appendChild(span);
    } else {
      parent.appendChild(document.createTextNode(tok));
    }
    last = match.index + tok.length;
    match = tokenRe.exec(line);
  }
  if (last < line.length) {
    parent.appendChild(document.createTextNode(line.slice(last)));
  }
}

function renderCodeSafe(codeEl, source) {
  if (!codeEl) return;
  while (codeEl.firstChild) codeEl.removeChild(codeEl.firstChild);
  const lines = String(source || '').split('\n');
  lines.forEach((line, idx) => {
    appendHighlightedEpuiLine(codeEl, line);
    if (idx < lines.length - 1) codeEl.appendChild(document.createTextNode('\n'));
  });
}

async function copyText(text, btn, defaultLabel, copiedLabel) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
    }
  } catch (_) { /* ignore */ }
  if (!btn) return;
  btn.textContent = copiedLabel;
  setTimeout(() => {
    btn.textContent = defaultLabel;
  }, 1600);
}

(async function initPortal() {
  const pageKind = document.body.dataset.page || 'home';
  const i18nCache = new Map();
  let lang = detectInitialLang();
  let theme = detectInitialTheme();
  let dict = {};
  let packs = [];
  let activePackIdx = 0;
  let activeDiagIdx = 0;
  let activeCmdKey = 'win';
  let lastFocusEl = null;

  const setTheme = (next) => {
    theme = next === 'porcelain' ? 'porcelain' : 'obsidian';
    document.documentElement.setAttribute('data-optic-theme', theme);
    try { localStorage.setItem(STORAGE_THEME_KEY, theme); } catch (_) { /* ignore */ }
    const labelKey = theme === 'obsidian' ? 'nav.themeToLight' : 'nav.themeToDark';
    const label = getNested(dict, labelKey) || (theme === 'obsidian' ? 'S1 Light' : 'S5 Dark');
    document.querySelectorAll('[data-action="toggle-theme"]').forEach((btn) => {
      btn.textContent = label;
    });
  };

  const applyI18n = () => {
    document.documentElement.setAttribute('lang', lang);
    const titleKey = pageKind === 'architecture' ? 'meta.archTitle' : 'meta.homeTitle';
    const title = getNested(dict, titleKey);
    if (title) document.title = title;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const val = getNested(dict, el.getAttribute('data-i18n'));
      if (typeof val === 'string') el.textContent = val;
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const val = getNested(dict, el.getAttribute('data-i18n-aria'));
      if (typeof val === 'string') el.setAttribute('aria-label', val);
    });
    setTheme(theme);
    updateDiagram(activeDiagIdx);
    renderActivePack();
    renderActiveCmd();
  };

  const loadLang = async (targetLang) => {
    const normalized = targetLang === 'zh-CN' ? 'zh-CN' : 'en';
    lang = normalized;
    try { localStorage.setItem(STORAGE_LANG_KEY, lang); } catch (_) { /* ignore */ }
    if (!i18nCache.has(lang)) {
      const resp = await fetch(`./data/i18n/${encodeURIComponent(lang)}.json`);
      if (resp.ok) i18nCache.set(lang, await resp.json());
    }
    dict = i18nCache.get(lang) || {};
    applyI18n();
  };

  // Hero 3-view vector architecture diagram switcher
  const diagImg = document.getElementById('ep-hero-diag-img');
  const diagCap = document.getElementById('ep-hero-diag-cap');
  const updateDiagram = (idx) => {
    activeDiagIdx = Math.max(0, Math.min(DIAG_META.length - 1, idx));
    const meta = DIAG_META[activeDiagIdx];
    if (diagImg) diagImg.src = meta.src;
    if (diagCap) {
      const cap = getNested(dict, meta.capKey);
      if (cap) diagCap.textContent = cap;
    }
    document.querySelectorAll('[data-diag-idx]').forEach((btn) => {
      const isAct = Number(btn.getAttribute('data-diag-idx')) === activeDiagIdx;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-pressed', String(isAct));
    });
  };
  document.querySelectorAll('[data-diag-idx]').forEach((btn) => {
    btn.addEventListener('click', () => updateDiagram(Number(btn.getAttribute('data-diag-idx'))));
  });

  // EPUI DSL Gallery
  const railEl = document.getElementById('ep-pack-rail');
  const dslName = document.getElementById('ep-dsl-name');
  const dslSummary = document.getElementById('ep-dsl-summary');
  const dslCaps = document.getElementById('ep-dsl-caps');
  const dslVp = document.getElementById('ep-dsl-vp');
  const dslSrc = document.getElementById('ep-dsl-source');
  const dslCode = document.getElementById('ep-dsl-code');
  const dslCodeFile = document.getElementById('ep-dsl-file');
  const dslCopyBtn = document.getElementById('ep-dsl-copy');

  const renderActivePack = () => {
    if (!packs.length || !dslCode) return;
    const p = packs[activePackIdx] || packs[0];
    if (dslName) dslName.textContent = p.name;
    if (dslSummary) dslSummary.textContent = p.summary?.[lang] || p.summary?.en || '';
    if (dslCaps) dslCaps.textContent = (p.capabilities || []).join(' · ');
    if (dslVp) dslVp.textContent = p.viewports || '';
    if (dslSrc) dslSrc.textContent = p.source || '';
    if (dslCodeFile) dslCodeFile.textContent = `${p.id}.epui`;
    renderCodeSafe(dslCode, p.code || '');

    document.querySelectorAll('[data-tier-item]').forEach((badge) => {
      const t = badge.getAttribute('data-tier-item');
      const rank = { T1: 1, T2: 2, T3: 3 };
      badge.classList.toggle('is-lit', (rank[p.tier] || 1) >= (rank[t] || 1));
    });
    document.querySelectorAll('.ep-pack-pill').forEach((pill, i) => {
      const active = i === activePackIdx;
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-pressed', String(active));
    });
  };

  if (railEl) {
    try {
      const resp = await fetch('./data/epui-showcase.json');
      if (resp.ok) packs = await resp.json();
    } catch (_) { packs = []; }
    packs.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ep-pack-pill';
      btn.textContent = `${p.tier} · ${p.name}`;
      btn.addEventListener('click', () => {
        activePackIdx = idx;
        renderActivePack();
      });
      railEl.appendChild(btn);
    });
    const prevBtn = document.getElementById('ep-pack-prev');
    const nextBtn = document.getElementById('ep-pack-next');
    prevBtn?.addEventListener('click', () => {
      if (!packs.length) return;
      activePackIdx = (activePackIdx - 1 + packs.length) % packs.length;
      renderActivePack();
    });
    nextBtn?.addEventListener('click', () => {
      if (!packs.length) return;
      activePackIdx = (activePackIdx + 1) % packs.length;
      renderActivePack();
    });
    dslCopyBtn?.addEventListener('click', () => {
      const cur = packs[activePackIdx];
      if (!cur) return;
      void copyText(
        cur.code || '',
        dslCopyBtn,
        getNested(dict, 'dsl.copyBtn') || 'Copy .epui',
        getNested(dict, 'dsl.copied') || 'Copied',
      );
    });
  }

  // Zero-jitter C26 Accordion
  document.querySelectorAll('.ep-acc-trigger').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const item = trigger.closest('.ep-acc-item');
      if (!item) return;
      const open = !item.classList.contains('is-open');
      item.classList.toggle('is-open', open);
      trigger.setAttribute('aria-expanded', String(open));
    });
  });

  // Quick Start 3-tab switcher
  const cmdTitle = document.getElementById('ep-cmd-title');
  const cmdDesc = document.getElementById('ep-cmd-desc');
  const cmdPre = document.getElementById('ep-cmd-code');
  const cmdCopy = document.getElementById('ep-cmd-copy');
  const renderActiveCmd = () => {
    if (!cmdPre) return;
    const titleKey = `quickstart.${activeCmdKey}Title`;
    const descKey = `quickstart.${activeCmdKey}Desc`;
    if (cmdTitle) cmdTitle.textContent = getNested(dict, titleKey) || '';
    if (cmdDesc) cmdDesc.textContent = getNested(dict, descKey) || '';
    cmdPre.textContent = QUICKSTART_COMMANDS[activeCmdKey] || '';
    document.querySelectorAll('[data-cmd-tab]').forEach((tab) => {
      const isAct = tab.getAttribute('data-cmd-tab') === activeCmdKey;
      tab.classList.toggle('is-active', isAct);
      tab.setAttribute('aria-selected', String(isAct));
    });
  };
  document.querySelectorAll('[data-cmd-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeCmdKey = tab.getAttribute('data-cmd-tab') || 'win';
      renderActiveCmd();
    });
  });
  cmdCopy?.addEventListener('click', () => {
    void copyText(
      QUICKSTART_COMMANDS[activeCmdKey] || '',
      cmdCopy,
      getNested(dict, 'quickstart.copyCmd') || 'Copy',
      getNested(dict, 'quickstart.copied') || 'Copied',
    );
  });

  // Release Installer metadata loader (./data/releases.json)
  const dlVersion = document.getElementById('ep-dl-version');
  const dlDate = document.getElementById('ep-dl-date');
  const dlFilename = document.getElementById('ep-dl-filename');
  const dlPrimaryLink = document.getElementById('ep-dl-primary-link');
  const dlSize = document.getElementById('ep-dl-size');
  const dlChecksumsLink = document.getElementById('ep-dl-checksums-link');
  const dlReleaseLink = document.getElementById('ep-dl-release-link');
  const dlSha = document.getElementById('ep-dl-sha');
  const dlComponents = document.getElementById('ep-dl-components');
  const dlVerifyCode = document.getElementById('ep-dl-verify-code');
  const dlCopyVerify = document.getElementById('ep-dl-copy-verify');
  let dlVerifyCmd = 'Get-FileHash .\\evo-plane-v0.1.0-windows-x64.zip -Algorithm SHA256';

  if (dlPrimaryLink) {
    try {
      const relResp = await fetch('./data/releases.json');
      if (relResp.ok) {
        const rel = await relResp.json();
        const win = rel.windowsX64 || {};
        if (dlVersion && rel.version) dlVersion.textContent = rel.version;
        if (dlDate && rel.releaseDate) dlDate.textContent = rel.releaseDate;
        if (dlFilename && win.fileName) dlFilename.textContent = win.fileName;
        if (win.url) dlPrimaryLink.setAttribute('href', win.url);
        if (dlSize && win.sizeLabel) dlSize.textContent = `(${win.sizeLabel})`;
        if (dlChecksumsLink && rel.checksumsUrl) dlChecksumsLink.setAttribute('href', rel.checksumsUrl);
        if (dlReleaseLink && rel.releasePage) dlReleaseLink.setAttribute('href', rel.releasePage);
        if (dlSha && win.sha256) dlSha.textContent = win.sha256;
        if (dlComponents && Array.isArray(win.components) && win.components.length) {
          dlComponents.textContent = win.components.map((c) => `${c.name} (${c.sizeLabel})`).join(' · ');
        }
        if (win.fileName) {
          dlVerifyCmd = `Get-FileHash .\\${win.fileName} -Algorithm SHA256`;
          if (dlVerifyCode) dlVerifyCode.textContent = dlVerifyCmd;
        }
      }
    } catch (_) { /* keep static fallback attributes */ }

    dlCopyVerify?.addEventListener('click', () => {
      void copyText(
        dlVerifyCmd,
        dlCopyVerify,
        getNested(dict, 'download.copyVerify') || 'Copy Verify Cmd',
        getNested(dict, 'download.copied') || 'Copied',
      );
    });
  }

  // Print button on architecture.html
  document.getElementById('ep-print-btn')?.addEventListener('click', () => window.print());

  // Theme & Language controls (header + drawer)
  document.querySelectorAll('[data-action="toggle-theme"]').forEach((btn) => {
    btn.addEventListener('click', () => setTheme(theme === 'obsidian' ? 'porcelain' : 'obsidian'));
  });
  document.querySelectorAll('[data-action="toggle-lang"]').forEach((btn) => {
    btn.addEventListener('click', () => { void loadLang(lang === 'en' ? 'zh-CN' : 'en'); });
  });

  // Mobile Drawer with inert locking & focus return
  const drawer = document.getElementById('ep-drawer');
  const scrim = document.getElementById('ep-drawer-scrim');
  const mainEl = document.querySelector('main');
  const footerEl = document.querySelector('footer');
  const headerEl = document.querySelector('header');

  const setDrawerOpen = (open) => {
    if (!drawer || !scrim) return;
    drawer.classList.toggle('is-open', open);
    scrim.classList.toggle('is-open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    if (open) {
      lastFocusEl = document.activeElement;
      if (mainEl) mainEl.inert = true;
      if (footerEl) footerEl.inert = true;
      if (headerEl) headerEl.inert = true;
      drawer.querySelector('button, a')?.focus?.();
    } else {
      if (mainEl) mainEl.inert = false;
      if (footerEl) footerEl.inert = false;
      if (headerEl) headerEl.inert = false;
      if (lastFocusEl && typeof lastFocusEl.focus === 'function') {
        try { lastFocusEl.focus(); } catch (_) { /* ignore */ }
      }
      lastFocusEl = null;
    }
  };

  document.getElementById('ep-menu-open')?.addEventListener('click', () => setDrawerOpen(true));
  document.getElementById('ep-menu-close')?.addEventListener('click', () => setDrawerOpen(false));
  scrim?.addEventListener('click', () => setDrawerOpen(false));
  drawer?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setDrawerOpen(false)));
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && drawer?.classList.contains('is-open')) {
      ev.preventDefault();
      setDrawerOpen(false);
    }
  });

  setTheme(theme);
  await loadLang(lang);
})();
