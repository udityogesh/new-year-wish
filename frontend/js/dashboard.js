/**
 * My Secret Memory Vault Dashboard (dashboard.html)
 * -------------------------------------------------
 * Requires login. Displays the owner's open treasure vault filled with
 * sealed golden envelopes, stats, recent messages, and sharing controls.
 */

document.addEventListener('DOMContentLoaded', async () => {
  const loadingEl = document.getElementById('dashboard-loading');
  const contentEl = document.getElementById('dashboard-content');
  const errorEl = document.getElementById('dashboard-error');
  const envelopesSlot = document.getElementById('vault-envelopes-slot');
  const recentSlot = document.getElementById('recent-wishes-list');

  const el = YearbookAPI.el;

  function buildClosedVaultSvg() {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 160 160');
    svg.setAttribute('class', 'empty-vault-art');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Closed antique golden vault');

    const outer = document.createElementNS(svgNS, 'rect');
    outer.setAttribute('x', '16');
    outer.setAttribute('y', '16');
    outer.setAttribute('width', '128');
    outer.setAttribute('height', '128');
    outer.setAttribute('rx', '22');
    outer.setAttribute('fill', '#062E26');
    outer.setAttribute('stroke', '#D4AF37');
    outer.setAttribute('stroke-width', '4');

    const ring = document.createElementNS(svgNS, 'circle');
    ring.setAttribute('cx', '80');
    ring.setAttribute('cy', '80');
    ring.setAttribute('r', '36');
    ring.setAttribute('fill', '#0B3D32');
    ring.setAttribute('stroke', '#F4D58D');
    ring.setAttribute('stroke-width', '3');

    const keyholeHead = document.createElementNS(svgNS, 'circle');
    keyholeHead.setAttribute('cx', '80');
    keyholeHead.setAttribute('cy', '75');
    keyholeHead.setAttribute('r', '6');
    keyholeHead.setAttribute('fill', '#F4D58D');

    const keyholeBase = document.createElementNS(svgNS, 'path');
    keyholeBase.setAttribute('d', 'M76 78L74 93H86L84 78Z');
    keyholeBase.setAttribute('fill', '#F4D58D');

    svg.append(outer, ring, keyholeHead, keyholeBase);
    return svg;
  }

  function renderEnvelopesVault(wishes, vaultUrl) {
    envelopesSlot.replaceChildren();

    if (!wishes || wishes.length === 0) {
      envelopesSlot.appendChild(
        el(
          'div',
          { className: 'empty-state' },
          buildClosedVaultSvg(),
          el('h3', { text: 'Your Secret Memory Vault is currently empty' }),
          el('p', {
            text: 'Share your vault link with friends so they can seal their favorite 2026 memories and 2027 wishes inside.',
          }),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-primary',
              onClick: async () => {
                await YearbookAPI.copyText(vaultUrl);
                YearbookUI.showToast('Vault link copied!');
              },
            },
            'Copy My Vault Link'
          )
        )
      );
      return;
    }

    const sealGlyphs = { gold: '✦', envelope: '✉', ribbon: '❖', card: '✧' };
    const grid = el('div', { className: 'envelopes-grid' });

    wishes.forEach((wish) => {
      const style = sealGlyphs[wish.giftStyle] ? wish.giftStyle : 'gold';
      const sender = wish.isAnonymous ? 'Anonymous' : (wish.senderName || 'A Friend');

      const envelopeBtn = el(
        'button',
        {
          type: 'button',
          className: `envelope-card style-${style}${wish.isFavorite ? ' is-favorite' : ''}${wish.isLocked ? ' is-locked' : ''}`,
          'aria-label': wish.isLocked
            ? `Sealed letter from ${sender} (unlocks Jan 1, 2027 at 12:00 AM IST)`
            : `Open sealed letter from ${sender}`,
          onClick: () => {
            if (wish.isLocked) {
              YearbookUI.showLetterModal(wish);
              return;
            }
            envelopeBtn.classList.add('is-opening');
            setTimeout(() => {
              YearbookUI.showLetterModal(wish);
              envelopeBtn.classList.remove('is-opening');
            }, 180);
          },
        },
        wish.isFavorite ? el('span', { className: 'envelope-fav-badge', text: '★ Favorite' }) : null,
        el('span', { className: 'wax-seal', 'aria-hidden': 'true', text: wish.isLocked ? '🔒' : sealGlyphs[style] }),
        el('span', { className: 'envelope-sender', text: sender }),
        el('span', {
          className: 'envelope-meta',
          text: wish.isLocked ? 'Unlocks Jan 1 · 12 AM IST' : 'Tap to unseal',
        })
      );

      grid.appendChild(envelopeBtn);
    });

    envelopesSlot.appendChild(grid);
  }

  function renderRecentWishes(wishes) {
    recentSlot.replaceChildren();

    if (!wishes || wishes.length === 0) {
      recentSlot.appendChild(
        el(
          'div',
          { className: 'empty-state' },
          el('h3', { text: 'No letters received yet' }),
          el('p', { text: 'Once friends leave memories in your vault, your latest letters will appear here.' })
        )
      );
      return;
    }

    const grid = el('div', { className: 'wishes-grid' });

    wishes.slice(0, 4).forEach((wish) => {
      const card = el(
        'article',
        { className: `wish-card${wish.isFavorite ? ' is-favorite' : ''}` },
        el(
          'div',
          { className: 'wish-card-head' },
          el(
            'div',
            {},
            el('div', { className: 'wish-sender', text: wish.senderName }),
            el('div', { className: 'wish-date', text: YearbookAPI.formatDate(wish.createdAt) })
          ),
          wish.isFavorite ? el('span', { className: 'fav-pill', text: '★ Favorite' }) : null
        ),
        wish.isLocked
          ? el('p', {
              className: 'locked-preview-note',
              text: '🔒 Sealed until January 1, 2027 at 12:00 AM IST.',
            })
          : el(
              'div',
              {},
              el('div', { className: 'wish-preview-label', text: 'Memory from 2026' }),
              el('p', { className: 'wish-preview-text', text: wish.memoryText })
            ),
        wish.isLocked
          ? null
          : el(
              'div',
              {},
              el('div', { className: 'wish-preview-label', text: 'Wish for 2027' }),
              el('p', { className: 'wish-preview-text', text: wish.wishText })
            ),
        el(
          'div',
          { className: 'wish-card-actions' },
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-secondary btn-sm',
              onClick: () => YearbookUI.showLetterModal(wish),
            },
            wish.isLocked ? '🔒 Locked Until Jan 1' : 'Open Secret Letter'
          )
        )
      );

      grid.appendChild(card);
    });

    recentSlot.appendChild(grid);
  }

  async function loadDashboard() {
    const [{ user }, statsRes, receivedRes] = await Promise.all([
      YearbookAPI.request('/users/me'),
      YearbookAPI.request('/users/me/stats'),
      YearbookAPI.request('/wishes/received?limit=60&sort=newest'),
    ]);

    const { stats, recentWishes, isUnlocked } = statsRes;
    const vaultUrl = YearbookAPI.getVaultUrl(user.username);
    const total = stats.totalWishes || 0;

    const lockBanner = document.getElementById('vault-lock-banner');
    if (lockBanner) lockBanner.hidden = Boolean(isUnlocked);

    document.getElementById('welcome-heading').textContent = `My Secret Memory Vault`;
    document.getElementById('vault-counter-text').textContent =
      total === 1
        ? 'Your vault contains 1 beautiful memory.'
        : `Your vault contains ${total} beautiful memories.`;

    document.getElementById('vault-url-input').value = vaultUrl;
    document.querySelectorAll('[data-my-vault-link]').forEach((a) => {
      a.href = vaultUrl;
    });

    document.getElementById('stat-wishes').textContent = String(total);
    document.getElementById('stat-favorites').textContent = String(stats.favoriteCount || 0);
    document.getElementById('stat-friends').textContent = String(stats.totalFriends || 0);

    YearbookUI.wireShareControls(vaultUrl, `${user.fullName}'s Secret Memory Vault 2027`);
    renderEnvelopesVault(receivedRes.wishes || [], vaultUrl);
    renderRecentWishes(recentWishes);
  }

  try {
    await loadDashboard();
    loadingEl.hidden = true;
    contentEl.hidden = false;

    // Automatically unlock letters when Jan 1, 2027 12:00 AM IST arrives
    document.addEventListener('yearbook:unlocked', async () => {
      try {
        await loadDashboard();
        YearbookUI.closeDialog(document.getElementById('locked-dialog'));
        YearbookUI.showToast('Happy New Year 2027! Your vault is now unlocked! 🎉');
      } catch {
        // ignore transient errors
      }
    });
  } catch (err) {
    if (err.status === 401) {
      window.location.replace('/login');
      return;
    }
    loadingEl.hidden = true;
    YearbookUI.setAlert(errorEl, err.message, 'error');
  }
});
