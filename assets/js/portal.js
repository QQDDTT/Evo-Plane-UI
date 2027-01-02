// Evo-Plane Portal Runtime (Zero innerHTML · Standard i18n · Obsidian/Porcelain · A11Y inert drawer)

const STORAGE_LANG_KEY = 'evo_plane_portal_lang';
const STORAGE_THEME_KEY = 'evo_plane_portal_theme';

const QUICKSTART_COMMANDS = {
  win: `.\\evo-plane-v0.1.0-windows-x64-setup.exe\n# Verify EVOPAYL1 payload integrity:\n.\\evo-plane-v0.1.0-windows-x64-setup.exe --inspect-payload`,
  build: `.\\scripts\\Build-DockerRust.ps1 -Mode test\n.\\scripts\\Build-DockerRust.ps1 -Mode build-windows\n.\\scripts\\Package-Installer.ps1\n.\\scripts\\Test-SmokeE2E.ps1`,
  mobile: `# In Desktop Auth/Pairing modal, generate a 5-min QR code (POST /v1/devices/pair-code)\n# Scan QR or paste the 32-hex CSPRNG pairing code in Evo-Mobile (locked to /proxy)`,
};

const DIAG_META = [
  { src: './assets/images/arch-control-plane.svg', capKey: 'hero.diagCap1' },
  { src: './assets/images/arch-cli-agents.svg', capKey: 'hero.diagCap2' },
  { src: './assets/images/arch-dual-domain.svg', capKey: 'hero.diagCap3' },
];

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

async function copyText(text, btn, defaultLabel, copiedLabel) {
  let ok = false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      ok = true;
    }
  } catch (_) {
    ok = false;
  }
  if (!btn || !ok) return;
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
  let activeDiagIdx = 0;
  let activeCmdKey = 'win';
  let lastFocusEl = null;
  let latestReleaseSizeLabel = '';
  let latestReleaseFileName = '';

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
    document.querySelectorAll('[data-i18n-alt]').forEach((el) => {
      const val = getNested(dict, el.getAttribute('data-i18n-alt'));
      if (typeof val === 'string') el.setAttribute('alt', val);
    });
    setTheme(theme);
    updateDiagram(activeDiagIdx);
    renderActiveCmd();
    if (latestReleaseSizeLabel) {
      const heroSizeEl = document.getElementById('ep-hero-size');
      if (heroSizeEl) heroSizeEl.textContent = latestReleaseSizeLabel;
    }
  };

  const loadLang = async (targetLang) => {
    const normalized = targetLang === 'zh-CN' ? 'zh-CN' : 'en';
    lang = normalized;
    try { localStorage.setItem(STORAGE_LANG_KEY, lang); } catch (_) { /* ignore */ }
    if (!i18nCache.has(lang)) {
      try {
        const resp = await fetch(`./data/i18n/${encodeURIComponent(lang)}.json`);
        if (resp.ok) i18nCache.set(lang, await resp.json());
      } catch (_) { /* keep static fallback text */ }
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

  // Zero-jitter Accordion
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
  const cmdPanel = document.getElementById('ep-cmd-panel');
  const renderActiveCmd = () => {
    if (!cmdPre) return;
    const titleKey = `quickstart.${activeCmdKey}Title`;
    const descKey = `quickstart.${activeCmdKey}Desc`;
    const tVal = getNested(dict, titleKey);
    const dVal = getNested(dict, descKey);
    if (cmdTitle && typeof tVal === 'string') cmdTitle.textContent = tVal;
    if (cmdDesc && typeof dVal === 'string') cmdDesc.textContent = dVal;
    cmdPre.textContent = QUICKSTART_COMMANDS[activeCmdKey] || '';
    document.querySelectorAll('[data-cmd-tab]').forEach((tab) => {
      const isAct = tab.getAttribute('data-cmd-tab') === activeCmdKey;
      tab.classList.toggle('is-active', isAct);
      tab.setAttribute('aria-selected', String(isAct));
      tab.tabIndex = isAct ? 0 : -1;
      if (isAct && cmdPanel && tab.id) {
        cmdPanel.setAttribute('aria-labelledby', tab.id);
      }
    });
  };
  document.querySelectorAll('[data-cmd-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeCmdKey = tab.getAttribute('data-cmd-tab') || 'win';
      renderActiveCmd();
    });
    tab.addEventListener('keydown', (ev) => {
      const tabs = Array.from(document.querySelectorAll('[data-cmd-tab]'));
      const curIdx = tabs.indexOf(tab);
      if (curIdx < 0) return;
      let nextIdx = -1;
      if (ev.key === 'ArrowRight') nextIdx = (curIdx + 1) % tabs.length;
      else if (ev.key === 'ArrowLeft') nextIdx = (curIdx - 1 + tabs.length) % tabs.length;
      else if (ev.key === 'Home') nextIdx = 0;
      else if (ev.key === 'End') nextIdx = tabs.length - 1;
      if (nextIdx >= 0) {
        ev.preventDefault();
        tabs[nextIdx].focus();
        activeCmdKey = tabs[nextIdx].getAttribute('data-cmd-tab') || 'win';
        renderActiveCmd();
      }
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
  let dlVerifyCmd = 'Get-FileHash .\\evo-plane-v0.1.0-windows-x64-setup.exe -Algorithm SHA256';

  const loadReleases = async () => {
    if (!dlPrimaryLink) return;
    try {
      const relResp = await fetch('./data/releases.json');
      if (relResp.ok) {
        const rel = await relResp.json();
        const win = rel.windowsX64 || {};
        if (dlVersion && rel.version) dlVersion.textContent = rel.version;
        if (dlDate && rel.releaseDate) dlDate.textContent = rel.releaseDate;
        if (dlFilename && win.fileName) dlFilename.textContent = win.fileName;
        const ALLOWED_REL_PREFIX = 'https://github.com/QQDDTT/Evo-Plane-UI/releases/';
        if (win.url && String(win.url).startsWith(ALLOWED_REL_PREFIX)) {
          dlPrimaryLink.setAttribute('href', win.url);
        }
        if (dlSize && win.sizeLabel) {
          latestReleaseSizeLabel = String(win.sizeLabel);
          dlSize.textContent = `(${latestReleaseSizeLabel})`;
          const heroSizeEl = document.getElementById('ep-hero-size');
          if (heroSizeEl) heroSizeEl.textContent = latestReleaseSizeLabel;
        }
        if (dlChecksumsLink && rel.checksumsUrl && String(rel.checksumsUrl).startsWith(ALLOWED_REL_PREFIX)) {
          dlChecksumsLink.setAttribute('href', rel.checksumsUrl);
        }
        if (dlReleaseLink && rel.releasePage && String(rel.releasePage).startsWith(ALLOWED_REL_PREFIX)) {
          dlReleaseLink.setAttribute('href', rel.releasePage);
        }
        if (dlSha && win.sha256) dlSha.textContent = win.sha256;
        if (dlComponents && Array.isArray(win.components) && win.components.length) {
          dlComponents.textContent = win.components.map((c) => `${c.name} (${c.sizeLabel})`).join(' · ');
        }
        if (win.fileName && /^[a-zA-Z0-9._-]+$/.test(String(win.fileName))) {
          latestReleaseFileName = String(win.fileName);
          dlVerifyCmd = `Get-FileHash .\\${latestReleaseFileName} -Algorithm SHA256`;
          if (dlVerifyCode) dlVerifyCode.textContent = dlVerifyCmd;
          QUICKSTART_COMMANDS.win = `.\\${latestReleaseFileName}\n# Verify EVOPAYL1 payload integrity:\n.\\${latestReleaseFileName} --inspect-payload`;
          renderActiveCmd();
        }
      }
    } catch (_) { /* keep static fallback attributes */ }
  };

  if (dlPrimaryLink) {
    dlCopyVerify?.addEventListener('click', () => {
      void copyText(
        dlVerifyCmd,
        dlCopyVerify,
        getNested(dict, 'download.copyVerify') || 'Copy Verify Cmd',
        getNested(dict, 'download.copied') || 'Copied',
      );
    });
  }

  // Print button on architecture.html (header + mobile drawer)
  document.getElementById('ep-print-btn')?.addEventListener('click', () => window.print());
  document.querySelectorAll('[data-action="print-doc"]').forEach((btn) => {
    btn.addEventListener('click', () => window.print());
  });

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
  const skipLinkEl = document.querySelector('.optic-skip-link');

  const setDrawerOpen = (open) => {
    if (!drawer || !scrim) return;
    drawer.classList.toggle('is-open', open);
    scrim.classList.toggle('is-open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    drawer.inert = !open;
    document.getElementById('ep-menu-open')?.setAttribute('aria-expanded', String(open));
    if (open) {
      lastFocusEl = document.activeElement;
      if (mainEl) mainEl.inert = true;
      if (footerEl) footerEl.inert = true;
      if (headerEl) headerEl.inert = true;
      if (skipLinkEl) skipLinkEl.inert = true;
      drawer.querySelector('button, a')?.focus?.();
    } else {
      if (mainEl) mainEl.inert = false;
      if (footerEl) footerEl.inert = false;
      if (headerEl) headerEl.inert = false;
      if (skipLinkEl) skipLinkEl.inert = false;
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

  setDrawerOpen(false);
  setTheme(theme);
  const relPromise = loadReleases();
  await loadLang(lang);
  await relPromise;
})();
