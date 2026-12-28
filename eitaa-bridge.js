/**
 * eitaa-bridge.js — مدیریت یکپارچه و نیتیو SDK برنامک ایتا (بدون iframe)
 */
(function (root) {
  'use strict';

  const THEME_COLOR = '#1c2052';

  // تنظیمات ارسال مستقیم گزارش داخل برنامک ایتا (بدون ایمیل و بدون کپی‌پیست)
  // پس از دیپلوی تابع سرور (send-eitaa-report.ts) روی Supabase یا سرور خودتان،
  // آدرس HTTPS آن را اینجا قرار دهید.
  const REPORT_CONFIG = {
    endpointUrl: 'https://ubbyhievqmgfvbafseso.supabase.co/functions/v1/send-eitaa-report',
    askWriteAccess: true
  };

  let _reportModalOpen = false;
  let _lastBackState = null;
  let _backBound = false;
  let _initialized = false;
  let _restoreBtn = null;

  function getApp() {
    return (root.Eitaa && root.Eitaa.WebApp) ? root.Eitaa.WebApp : null;
  }

  function isInEitaa() {
    const app = getApp();
    return !!(app && app.platform && app.platform !== 'unknown');
  }

  function hasVersion(minVer) {
    const app = getApp();
    if (!app) return false;
    try {
      return typeof app.isVersionAtLeast === 'function' ? app.isVersionAtLeast(minVer) : true;
    } catch (e) {
      return false;
    }
  }

  function bindBackButton(app) {
    if (!app || !app.BackButton || _backBound) return;
    _backBound = true;
    try {
      app.BackButton.onClick(function () {
        if (_reportModalOpen) {
          closeReportModal();
          return;
        }
        if (typeof root.onEitaaBackButton === 'function') {
          const handled = root.onEitaaBackButton();
          if (handled === false) {
            closeApp();
          }
        } else {
          closeApp();
        }
      });
    } catch (e) {
      _backBound = false;
    }
  }

  function syncSafeAreas() {
    const app = getApp();
    if (!app || !document.documentElement) return;
    const s = document.documentElement.style;
    const safe = app.safeAreaInset || {};
    const cSafe = app.contentSafeAreaInset || {};

    s.setProperty('--eitaa-safe-top', (safe.top || 0) + 'px');
    s.setProperty('--eitaa-safe-bottom', (safe.bottom || 0) + 'px');
    s.setProperty('--eitaa-safe-left', (safe.left || 0) + 'px');
    s.setProperty('--eitaa-safe-right', (safe.right || 0) + 'px');

    s.setProperty('--eitaa-content-safe-top', (cSafe.top || 0) + 'px');
    s.setProperty('--eitaa-content-safe-bottom', (cSafe.bottom || 0) + 'px');
    s.setProperty('--eitaa-content-safe-left', (cSafe.left || 0) + 'px');
    s.setProperty('--eitaa-content-safe-right', (cSafe.right || 0) + 'px');

    if (typeof app.viewportStableHeight === 'number' && app.viewportStableHeight > 0) {
      s.setProperty('--eitaa-viewport-height', app.viewportStableHeight + 'px');
    }
  }

  function ensureRestoreFullscreenBtn() {
    if (_restoreBtn || !document.body) return _restoreBtn;
    const btn = document.createElement('button');
    btn.id = 'eitaa-restore-fullscreen-btn';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'بازگشت به حالت تمام‌صفحه');
    btn.innerHTML = '⛶&nbsp;تمام‌صفحه';
    btn.addEventListener('click', requestFullscreen);
    document.body.appendChild(btn);
    _restoreBtn = btn;
    return btn;
  }

  function updateFullscreenButton() {
    const btn = ensureRestoreFullscreenBtn();
    if (!btn) return;
    const app = getApp();
    if (isInEitaa() && app) {
      btn.style.display = app.isFullscreen ? 'none' : 'block';
    } else {
      btn.style.display = 'none';
    }
  }

  function requestFullscreen() {
    const app = getApp();
    try {
      if (app && typeof app.requestFullscreen === 'function' && hasVersion('1.3')) {
        app.requestFullscreen();
      }
    } catch (e) {}
  }

  function exitFullscreen() {
    const app = getApp();
    try {
      if (app && typeof app.exitFullscreen === 'function' && hasVersion('1.3')) {
        app.exitFullscreen();
      }
    } catch (e) {}
  }

  function showBack() {
    const app = getApp();
    if (!app || !app.BackButton) return;
    bindBackButton(app);
    try {
      app.BackButton.show();
      _lastBackState = true;
    } catch (e) {}
  }

  function hideBack() {
    const app = getApp();
    if (!app || !app.BackButton) return;
    bindBackButton(app);
    try {
      app.BackButton.hide();
      _lastBackState = false;
    } catch (e) {}
  }

  function syncBack(shouldShow) {
    const app = getApp();
    if (!app || !app.BackButton) return;
    bindBackButton(app);
    const next = !!shouldShow;
    if (_lastBackState === next) return;
    if (next) showBack();
    else hideBack();
  }

  function enableClosingConfirmation() {
    const app = getApp();
    if (app && typeof app.enableClosingConfirmation === 'function') {
      try { app.enableClosingConfirmation(); } catch (e) {}
    }
  }

  function disableClosingConfirmation() {
    const app = getApp();
    if (app && typeof app.disableClosingConfirmation === 'function') {
      try { app.disableClosingConfirmation(); } catch (e) {}
    }
  }

  function openLink(url, options) {
    if (!url) return false;
    const app = getApp();
    const opts = options || { try_browser: true };

    if (app && typeof app.openLink === 'function' && isInEitaa()) {
      try {
        app.openLink(url, opts);
        return true;
      } catch (e) {}
    }

    if (root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.Browser) {
      try {
        root.Capacitor.Plugins.Browser.open({ url: url }).catch(() => root.open(url, '_blank'));
        return true;
      } catch (e) {}
    }

    try {
      root.open(url, '_blank', 'noopener');
      return true;
    } catch (e) {
      return false;
    }
  }

  function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
      }
    } catch (e) {}
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function isReportModalOpen() {
    return _reportModalOpen;
  }

  function closeReportModal() {
    const el = document.getElementById('eitaa-report-overlay');
    if (el) {
      el.classList.remove('is-open');
      setTimeout(function () {
        if (el.parentNode && !_reportModalOpen) el.parentNode.removeChild(el);
      }, 200);
    }
    _reportModalOpen = false;
    if (root.__twentyqApp && typeof root.__twentyqApp.canBack === 'function') {
      syncBack(root.__twentyqApp.canBack());
    } else {
      syncBack(false);
    }
  }

  function requestWritePermission() {
    const app = getApp();
    if (!REPORT_CONFIG.askWriteAccess || !app || typeof app.requestWriteAccess !== 'function' || !isInEitaa()) {
      return Promise.resolve(false);
    }
    return new Promise(function (resolve) {
      try {
        app.requestWriteAccess(function (allowed) {
          resolve(!!allowed);
        });
      } catch (e) {
        resolve(false);
      }
    });
  }

  function openReportModal(opts) {
    opts = opts || {};
    const title = opts.title || 'ارسال گزارش به سلطان جنگل';
    const subject = opts.subject || '';
    const body = opts.body || '';
    const type = opts.type || 'report';

    const existing = document.getElementById('eitaa-report-overlay');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

    const overlay = document.createElement('div');
    overlay.id = 'eitaa-report-overlay';
    overlay.className = 'er-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', title);

    const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    overlay.innerHTML =
      '<div class="er-backdrop" data-er-close="1"></div>' +
      '<div class="er-card">' +
        '<button type="button" class="er-close" data-er-close="1" aria-label="بستن">' +
          '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>' +
        '</button>' +
        '<h3 class="er-title">' + escHtml(title) + '</h3>' +
        (subject ? '<div class="er-subject"><span>موضوع:</span> <b>' + escHtml(subject) + '</b></div>' : '') +
        '<label class="er-label" for="er-body-input">متن پیامی که برای من ارسال می‌شود (قابل ویرایش):</label>' +
        '<textarea id="er-body-input" class="er-textarea" rows="8" dir="rtl">' + escHtml(body) + '</textarea>' +
        '<div id="er-status" class="er-status" aria-live="polite"></div>' +
        '<div class="er-actions">' +
          '<button type="button" id="er-send-btn" class="er-btn er-btn-primary">ارسال گزارش</button>' +
          '<button type="button" class="er-btn er-btn-soft" data-er-close="1">انصراف</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);
    _reportModalOpen = true;
    showBack();
    setTimeout(function () { overlay.classList.add('is-open'); }, 10);

    overlay.querySelectorAll('[data-er-close="1"]').forEach(function (node) {
      node.addEventListener('click', closeReportModal);
    });

    const sendBtn = document.getElementById('er-send-btn');
    const statusEl = document.getElementById('er-status');
    const textarea = document.getElementById('er-body-input');

    function setStatus(msg, kind) {
      if (!statusEl) return;
      statusEl.textContent = msg || '';
      statusEl.className = 'er-status' + (kind ? ' is-' + kind : '');
    }

    sendBtn.addEventListener('click', async function () {
      const finalBody = (textarea ? textarea.value : body).trim();
      if (!finalBody) {
        setStatus('متن پیام نمی‌تواند خالی باشد.', 'err');
        return;
      }

      if (!REPORT_CONFIG.endpointUrl) {
        setStatus('آدرس سرور ارسال گزارش هنوز در eitaa-bridge.js تنظیم نشده است.', 'err');
        return;
      }

      sendBtn.disabled = true;
      sendBtn.textContent = 'در حال ارسال...';
      setStatus('', '');

      try {
        // درخواست مجوز ارسال پاسخ مستقیم از طریق برنامک (اختیاری)
        const canWrite = await requestWritePermission();
        const app = getApp();
        const initData = app && app.initData ? app.initData : '';

        const res = await fetch(REPORT_CONFIG.endpointUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            initData: initData,
            type: type,
            subject: subject,
            body: finalBody,
            canWrite: canWrite
          })
        });

        const data = await res.json().catch(function () { return {}; });
        if (!res.ok || data.ok === false) {
          throw new Error(data.error || 'ارسال انجام نشد');
        }

        haptic('notification', 'success');
        setStatus('پیام با موفقیت ارسال شد! ممنون از گزارش شما.', 'ok');
        sendBtn.textContent = 'ارسال شد ✓';
        setTimeout(closeReportModal, 1400);
      } catch (err) {
        haptic('notification', 'error');
        setStatus('خطا در ارسال پیام. لطفاً اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.', 'err');
        sendBtn.disabled = false;
        sendBtn.textContent = 'تلاش مجدد';
      }
    });
  }

  /**
   * ارسال گزارش داخل برنامک:
   * در محیط ایتا مودال پیش‌نمایش و ویرایش متن را باز می‌کند و مستقیم به سرور می‌فرستد.
   */
  function sendEmail(to, subject, body, opts) {
    const bridge = root.AndroidBridge || root.Android || null;
    if (bridge && typeof bridge.sendEmail === 'function') {
      try { bridge.sendEmail(to, subject, body); return true; } catch (e) {}
    }

    if (isInEitaa()) {
      openReportModal({
        title: (opts && opts.title) || 'ارسال گزارش به سلطان جنگل',
        subject: subject,
        body: body,
        type: (opts && opts.type) || 'report'
      });
      return true;
    }

    const url = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    try {
      root.location.href = url;
      return true;
    } catch (e) {
      try { root.open(url, '_blank'); return true; } catch (err) { return false; }
    }
  }

  function openEitaaLink(url) {
    if (!url) return false;
    const app = getApp();
    if (app && typeof app.openEitaaLink === 'function' && isInEitaa()) {
      try {
        app.openEitaaLink(url);
        return true;
      } catch (e) {}
    }
    return openLink(url);
  }

  function haptic(kind, style) {
    const app = getApp();
    const hf = app && app.HapticFeedback;
    if (!hf) return;
    try {
      if (kind === 'notification' && hf.notificationOccurred) {
        hf.notificationOccurred(style || 'success');
      } else if (kind === 'selection' && hf.selectionChanged) {
        hf.selectionChanged();
      } else if (hf.impactOccurred) {
        hf.impactOccurred(style || 'light');
      }
    } catch (e) {}
  }

  function showAlert(message, cb) {
    const app = getApp();
    if (app && typeof app.showAlert === 'function' && isInEitaa()) {
      try { app.showAlert(String(message), cb); return true; } catch (e) {}
    }
    try { root.alert(String(message)); } catch (e) {}
    if (cb) cb();
    return false;
  }

  function showConfirm(message, cb) {
    const app = getApp();
    if (app && typeof app.showConfirm === 'function' && isInEitaa()) {
      try { app.showConfirm(String(message), cb); return true; } catch (e) {}
    }
    return false;
  }

  function closeApp() {
    const app = getApp();
    if (app && typeof app.close === 'function') {
      try { app.close(); } catch (e) {}
    }
  }

  function init() {
    if (_initialized) return;
    _initialized = true;

    const app = getApp();
    if (!app) return;

    try { app.ready(); } catch (e) {}
    try { if (typeof app.expand === 'function') app.expand(); } catch (e) {}

    try { if (typeof app.setHeaderColor === 'function') app.setHeaderColor(THEME_COLOR); } catch (e) {}
    try { if (typeof app.setBackgroundColor === 'function') app.setBackgroundColor(THEME_COLOR); } catch (e) {}
    try {
      if (typeof app.setBottomBarColor === 'function' && hasVersion('1.3')) {
        app.setBottomBarColor(THEME_COLOR);
      }
    } catch (e) {}

    try { if (typeof app.disableVerticalSwipes === 'function') app.disableVerticalSwipes(); } catch (e) {}
    try {
      if (typeof app.lockOrientation === 'function' && hasVersion('1.3')) {
        app.lockOrientation();
      }
    } catch (e) {}

    bindBackButton(app);
    hideBack();
    requestFullscreen();
    syncSafeAreas();
    updateFullscreenButton();

    if (typeof app.onEvent === 'function') {
      app.onEvent('fullscreenChanged', function () {
        updateFullscreenButton();
        syncSafeAreas();
      });
      app.onEvent('fullscreenFailed', updateFullscreenButton);
      app.onEvent('safeAreaChanged', syncSafeAreas);
      app.onEvent('contentSafeAreaChanged', syncSafeAreas);
      app.onEvent('viewportChanged', syncSafeAreas);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  root.EitaaController = {
    getApp: getApp,
    isInEitaa: isInEitaa,
    hasVersion: hasVersion,
    init: init,
    showBack: showBack,
    hideBack: hideBack,
    syncBack: syncBack,
    openLink: openLink,
    openEitaaLink: openEitaaLink,
    REPORT_CONFIG: REPORT_CONFIG,
    openReportModal: openReportModal,
    closeReportModal: closeReportModal,
    isReportModalOpen: isReportModalOpen,
    sendEmail: sendEmail,
    copyText: copyText,
    requestFullscreen: requestFullscreen,
    exitFullscreen: exitFullscreen,
    enableClosingConfirmation: enableClosingConfirmation,
    disableClosingConfirmation: disableClosingConfirmation,
    haptic: haptic,
    showAlert: showAlert,
    showConfirm: showConfirm,
    closeApp: closeApp,
    syncSafeAreas: syncSafeAreas
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
