/**
 * Shared UI Behaviors (Loaded on Every Page)
 * ------------------------------------------
 * - Subtle floating golden particles
 * - Accessible mobile navigation drawer toggle
 * - Live New Year 2027 countdown in Asia/Kolkata (+05:30)
 * - Toast notifications
 * - Modern native <dialog> animation + light-dismiss fallbacks
 * - Landing page interactive 3D Vault opening animation
 * - Auth-aware navigation links
 */

window.YearbookUI = (function () {
  let toastTimer = null;
  let supportsDisplayTransition;
  let currentAuthUser = null;

  function showToast(message) {
    let toast = document.getElementById('app-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'app-toast';
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 3200);
  }

  function setAlert(el, message, type = 'error') {
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.textContent = '';
      el.className = 'alert';
      return;
    }
    el.className = `alert alert-${type}`;
    el.textContent = message;
    el.hidden = false;
  }

  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
  }

  async function closeDialog(dialog) {
    if (!dialog || !dialog.open) return;
    if (!supportsTopLayerExit()) {
      dialog.setAttribute('data-closing', '');
      const animations = dialog.getAnimations ? dialog.getAnimations({ subtree: true }) : [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 320)),
        ]);
      }
      if (!dialog.hasAttribute('data-closing')) return;
      dialog.removeAttribute('data-closing');
    }
    dialog.close();
  }

  function openDialog(dialog) {
    if (!dialog) return;
    dialog.removeAttribute('data-closing');
    if (!dialog.open) {
      dialog.showModal();
    }
  }

  function initDialogs() {
    const hasClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    document.querySelectorAll('dialog').forEach((dialog) => {
      dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeDialog(dialog);
      });

      dialog.addEventListener('close', () => {
        dialog.removeAttribute('data-closing');
        dialog.returnValue = '';
      });

      if (!hasClosedBy && dialog.getAttribute('closedby') === 'any') {
        const isOutside = (e) => {
          const r = dialog.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', (e) => {
          pressedOutside = isOutside(e);
        });
        dialog.addEventListener('pointerup', (e) => {
          if (pressedOutside && isOutside(e)) {
            closeDialog(dialog);
          }
        });
      }

      dialog.querySelectorAll('[data-close-dialog]').forEach((btn) => {
        btn.addEventListener('click', () => closeDialog(dialog));
      });
    });
  }

  /**
   * Populate the secret letter dialog safely with textContent
   */
  function showLetterModal(wish, options = {}) {
    if (wish?.isLocked) {
      const lockedDialog = document.getElementById('locked-dialog');
      if (lockedDialog) {
        const senderEl = lockedDialog.querySelector('[data-locked-sender]');
        if (senderEl) {
          senderEl.textContent = wish.isAnonymous ? 'Anonymous' : (wish.senderName || 'A Friend');
        }
        openDialog(lockedDialog);
      } else {
        showToast('Sealed until Jan 1, 2027 at 12:00 AM IST.');
      }
      return;
    }

    const dialog = document.getElementById('letter-dialog');
    if (!dialog) return;

    const fromEl = dialog.querySelector('[data-letter-from]');
    const memoryEl = dialog.querySelector('[data-letter-memory]');
    const wishEl = dialog.querySelector('[data-letter-wish]');
    const dateEl = dialog.querySelector('[data-letter-date]');
    const sealEl = dialog.querySelector('[data-letter-seal]');

    const sealGlyphs = {
      gold: '✦',
      envelope: '✉',
      ribbon: '❖',
      card: '✧',
    };

    if (fromEl) fromEl.textContent = wish.isAnonymous ? 'Anonymous' : (wish.senderName || 'A Friend');
    if (memoryEl) memoryEl.textContent = wish.memoryText || '';
    if (wishEl) wishEl.textContent = wish.wishText || '';
    if (dateEl) dateEl.textContent = wish.createdAt ? YearbookAPI.formatDate(wish.createdAt) : '';
    if (sealEl) sealEl.textContent = sealGlyphs[wish.giftStyle] || '✦';

    if (typeof options.onOpen === 'function') {
      options.onOpen(dialog, wish);
    }

    openDialog(dialog);
  }

  /**
   * Floating golden particles (respects prefers-reduced-motion)
   */
  function initAmbientSky() {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (document.querySelector('.ambient-sky')) return;

    const sky = document.createElement('div');
    sky.className = 'ambient-sky';
    sky.setAttribute('aria-hidden', 'true');

    const count = window.innerWidth < 640 ? 16 : 28;
    for (let i = 0; i < count; i += 1) {
      const p = document.createElement('span');
      const isSoft = i % 3 === 0;
      const size = isSoft ? (Math.random() * 2.5 + 1.6) : (Math.random() * 3.5 + 2.2);
      p.className = isSoft ? 'particle soft' : 'particle';
      p.style.width = `${size.toFixed(1)}px`;
      p.style.height = `${size.toFixed(1)}px`;
      p.style.left = `${(Math.random() * 100).toFixed(2)}%`;
      p.style.setProperty('--dur', `${(Math.random() * 12 + 13).toFixed(1)}s`);
      p.style.setProperty('--delay', `${(-Math.random() * 18).toFixed(1)}s`);
      p.style.setProperty('--drift-x', `${(Math.random() * 54 - 27).toFixed(0)}px`);
      p.style.setProperty('--max-op', (isSoft ? 0.42 : 0.65).toString());
      sky.appendChild(p);
    }

    document.body.prepend(sky);
  }

  function initMobileNav() {
    const toggle = document.querySelector('.nav-toggle');
    const nav = document.querySelector('.site-nav');
    if (!toggle || !nav) return;

    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    });

    nav.addEventListener('click', (e) => {
      if (e.target.closest('a')) {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  /**
   * Live countdown to January 1, 2027 00:00:00 IST (Asia/Kolkata, UTC+05:30)
   */
  function initCountdown() {
    const containers = document.querySelectorAll('[data-countdown]');
    if (containers.length === 0) return;

    const targetMs = new Date('2027-01-01T00:00:00+05:30').getTime();
    let unlockedFired = Date.now() >= targetMs;

    const update = () => {
      const diff = targetMs - Date.now();

      containers.forEach((box) => {
        if (diff <= 0) {
          const grid = box.querySelector('.countdown-grid');
          const done = box.querySelector('.countdown-celebration');
          if (grid) grid.hidden = true;
          if (done) done.hidden = false;
          return;
        }

        const totalSec = Math.floor(diff / 1000);
        const days = Math.floor(totalSec / 86400);
        const hours = Math.floor((totalSec % 86400) / 3600);
        const minutes = Math.floor((totalSec % 3600) / 60);
        const seconds = totalSec % 60;

        const pad = (n) => String(n).padStart(2, '0');
        const set = (unit, val) => {
          const node = box.querySelector(`[data-unit="${unit}"]`);
          if (node) node.textContent = val;
        };

        set('days', pad(days));
        set('hours', pad(hours));
        set('minutes', pad(minutes));
        set('seconds', pad(seconds));
      });

      if (diff <= 0 && !unlockedFired) {
        unlockedFired = true;
        document.dispatchEvent(new CustomEvent('yearbook:unlocked'));
      }
    };

    update();
    setInterval(update, 1000);
  }

  function initFormAriaSync() {
    const inputs = document.querySelectorAll('input, textarea, select');
    if (inputs.length === 0) return;

    const linkError = (el, shown) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
      else el.removeAttribute('aria-describedby');
    };

    const sync = (el) => {
      if (!el.matches?.('input, textarea, select')) return;
      let isInvalid = false;
      try {
        isInvalid = el.matches(':user-invalid');
      } catch {
        isInvalid = el.classList.contains('user-invalid-fallback');
      }
      el.setAttribute('aria-invalid', isInvalid ? 'true' : 'false');
      linkError(el, isInvalid);
    };

    inputs.forEach((el) => el.setAttribute('aria-invalid', 'false'));
    document.addEventListener('blur', (e) => sync(e.target), true);
    document.addEventListener('input', (e) => {
      if (e.target.hasAttribute?.('aria-invalid')) sync(e.target);
    });
    document.addEventListener('invalid', (e) => sync(e.target), true);
  }

  function initLogoutButtons() {
    document.querySelectorAll('[data-logout]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          await YearbookAPI.request('/auth/logout', { method: 'POST' });
        } catch {
          // Proceed to login even if cookie already cleared
        }
        try {
          localStorage.removeItem('yearbook_pref_name');
        } catch {
          // ignore storage restrictions
        }
        window.location.href = '/login';
      });
    });
  }

  function wireShareControls(vaultUrl, titleText = 'My Secret Memory Vault 2027') {
    document.querySelectorAll('[data-share-copy]').forEach((btn) => {
      btn.onclick = async () => {
        const ok = await YearbookAPI.copyText(vaultUrl);
        showToast(ok ? 'Vault link copied!' : 'Please copy the link manually.');
      };
    });

    document.querySelectorAll('[data-share-whatsapp]').forEach((link) => {
      link.href = YearbookAPI.getWhatsAppUrl(vaultUrl);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    });

    document.querySelectorAll('[data-share-native]').forEach((btn) => {
      if (!navigator.share) {
        btn.hidden = true;
        return;
      }
      btn.hidden = false;
      btn.onclick = async () => {
        try {
          await navigator.share({
            title: titleText,
            text: YearbookAPI.getShareMessage(vaultUrl),
            url: vaultUrl,
          });
        } catch (err) {
          if (err?.name !== 'AbortError') {
            await YearbookAPI.copyText(vaultUrl);
            showToast('Vault link copied to clipboard!');
          }
        }
      };
    });
  }

  /**
   * Landing Page Vault Opening Animation
   * 1. Rotates combination lock
   * 2. Glows & swings vault door open
   * 3. Emits golden burst particles
   * 4. Navigates into the Memory Vault dashboard (or /login if not signed in)
   */
  function initLandingVaultAnimation() {
    const vaultBtn = document.getElementById('hero-vault-trigger');
    const openCta = document.getElementById('open-vault-cta');
    const burstLayer = document.getElementById('vault-burst');
    if (!vaultBtn) return;

    let animating = false;

    const spawnBurst = () => {
      if (!burstLayer || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      burstLayer.replaceChildren();
      for (let i = 0; i < 16; i += 1) {
        const angle = (i / 16) * Math.PI * 2;
        const dist = 80 + Math.random() * 85;
        const spark = document.createElement('span');
        spark.className = 'burst-spark';
        spark.style.setProperty('--bx', `${Math.cos(angle) * dist}px`);
        spark.style.setProperty('--by', `${Math.sin(angle) * dist}px`);
        burstLayer.appendChild(spark);
      }
    };

    const triggerOpen = async (e) => {
      if (e) e.preventDefault();
      if (animating) return;
      animating = true;

      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const targetUrl = currentAuthUser ? '/dashboard' : '/login';

      if (reduced) {
        window.location.href = targetUrl;
        return;
      }

      vaultBtn.classList.add('is-unlocking');
      if (openCta) {
        openCta.textContent = 'Unlocking Vault...';
        openCta.setAttribute('aria-disabled', 'true');
      }

      setTimeout(() => {
        vaultBtn.classList.add('is-open');
        spawnBurst();
      }, 650);

      setTimeout(() => {
        window.location.href = targetUrl;
      }, 1550);
    };

    vaultBtn.addEventListener('click', triggerOpen);
    if (openCta) openCta.addEventListener('click', triggerOpen);
  }

  async function syncHeaderAuth() {
    const authSlot = document.querySelector('[data-auth-nav]');
    try {
      const { user } = await YearbookAPI.request('/auth/me');
      if (user) {
        currentAuthUser = user;
        if (authSlot) {
          authSlot.replaceChildren(
            YearbookAPI.el('a', { href: '/dashboard', className: 'nav-link', text: 'My Vault' }),
            YearbookAPI.el('a', { href: '/wishes', className: 'nav-link', text: 'All Letters' }),
            YearbookAPI.el('a', {
              href: YearbookAPI.getVaultUrl(user.username),
              className: 'btn btn-primary btn-sm',
              text: 'Public Link',
            })
          );
        }
      }
    } catch {
      currentAuthUser = null;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initAmbientSky();
    initMobileNav();
    initCountdown();
    initDialogs();
    initFormAriaSync();
    initLogoutButtons();
    syncHeaderAuth();
    initLandingVaultAnimation();
  });

  return {
    showToast,
    setAlert,
    openDialog,
    closeDialog,
    showLetterModal,
    wireShareControls,
  };
})();
