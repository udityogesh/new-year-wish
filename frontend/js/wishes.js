/**
 * Received Wishes Management Page (wishes.html)
 * ---------------------------------------------
 * Owner-only page. Lets users filter (All / Favorites), search,
 * sort (newest / oldest), open full letters, star favorites, and delete wishes.
 */

document.addEventListener('DOMContentLoaded', async () => {
  const listEl = document.getElementById('wishes-list');
  const loadingEl = document.getElementById('wishes-loading');
  const errorEl = document.getElementById('wishes-error');
  const countAllEl = document.getElementById('count-all');
  const countFavEl = document.getElementById('count-fav');
  const sortSelect = document.getElementById('sort-select');
  const searchInput = document.getElementById('search-input');
  const filterButtons = document.querySelectorAll('[data-filter]');
  const loadMoreBtn = document.getElementById('load-more-wishes');
  const deleteDialog = document.getElementById('delete-dialog');
  const confirmDeleteBtn = document.getElementById('confirm-delete-btn');

  const el = YearbookAPI.el;

  let currentFilter = 'all';
  let currentSort = 'newest';
  let currentSearch = '';
  let currentPage = 1;
  let pendingDeleteId = null;
  let searchTimer = null;

  async function fetchWishes(page = 1) {
    if (page === 1) {
      loadingEl.hidden = false;
      listEl.replaceChildren();
    }
    YearbookUI.setAlert(errorEl, '');

    const params = new URLSearchParams({
      sort: currentSort,
      page: String(page),
      limit: '50',
    });
    if (currentFilter === 'favorites') params.set('favorite', 'true');
    if (currentSearch) params.set('search', currentSearch);

    try {
      const res = await YearbookAPI.request(`/wishes/received?${params.toString()}`);

      const lockBanner = document.getElementById('vault-lock-banner');
      if (lockBanner) lockBanner.hidden = Boolean(res.isUnlocked);

      countAllEl.textContent = String(res.counts?.total ?? 0);
      countFavEl.textContent = String(res.counts?.favorites ?? 0);

      loadingEl.hidden = true;
      renderWishes(res.wishes || [], page > 1);
      loadMoreBtn.hidden = !res.pagination?.hasMore;
    } catch (err) {
      if (err.status === 401) {
        window.location.replace('/login');
        return;
      }
      loadingEl.hidden = true;
      YearbookUI.setAlert(errorEl, err.message, 'error');
    }
  }

  function renderWishes(wishes, append = false) {
    if (!append) listEl.replaceChildren();

    if (!append && wishes.length === 0) {
      const msg =
        currentFilter === 'favorites'
          ? 'No favourite letters yet. Star any message to keep it highlighted inside your vault!'
          : currentSearch
            ? 'No letters match that search. Try a different keyword.'
            : 'No letters inside your vault yet. Share your Secret Memory Vault link with friends!';

      listEl.appendChild(
        el(
          'div',
          { className: 'empty-state' },
          el('div', { className: 'empty-icon', 'aria-hidden': 'true', text: '✉️' }),
          el('h3', { text: currentFilter === 'favorites' ? 'No favourites yet' : 'Your vault is waiting' }),
          el('p', { text: msg }),
          el('a', { href: '/dashboard', className: 'btn btn-secondary', text: 'Back to My Vault' })
        )
      );
      return;
    }

    let grid = listEl.querySelector('.wishes-grid');
    if (!grid) {
      grid = el('div', { className: 'wishes-grid' });
      listEl.appendChild(grid);
    }

    wishes.forEach((wish) => {
      const favBtn = el(
        'button',
        {
          type: 'button',
          className: 'btn btn-ghost btn-sm',
          'aria-pressed': String(Boolean(wish.isFavorite)),
          onClick: async () => {
            favBtn.disabled = true;
            try {
              const res = await YearbookAPI.request(`/wishes/${wish.id}/favorite`, {
                method: 'PATCH',
                body: { isFavorite: !wish.isFavorite },
              });
              wish.isFavorite = res.wish.isFavorite;
              YearbookUI.showToast(res.message);
              await fetchWishes(1);
            } catch (err) {
              YearbookUI.showToast(err.message);
              favBtn.disabled = false;
            }
          },
        },
        wish.isFavorite ? '★ Favorited' : '☆ Favorite'
      );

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
            wish.isLocked ? '🔒 Locked Until Jan 1' : 'Open Full Message'
          ),
          favBtn,
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-danger btn-sm',
              onClick: () => {
                pendingDeleteId = wish.id;
                YearbookUI.openDialog(deleteDialog);
              },
            },
            'Delete'
          )
        )
      );

      grid.appendChild(card);
    });
  }

  // Filter tabs
  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterButtons.forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      currentFilter = btn.dataset.filter;
      currentPage = 1;
      fetchWishes(1);
    });
  });

  // Sort dropdown
  sortSelect.addEventListener('change', () => {
    currentSort = sortSelect.value;
    currentPage = 1;
    fetchWishes(1);
  });

  // Debounced search
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      currentSearch = searchInput.value.trim();
      currentPage = 1;
      fetchWishes(1);
    }, 280);
  });

  // Load more pagination
  loadMoreBtn.addEventListener('click', () => {
    currentPage += 1;
    fetchWishes(currentPage);
  });

  // Confirm delete dialog
  confirmDeleteBtn.addEventListener('click', async () => {
    if (!pendingDeleteId) return;
    confirmDeleteBtn.disabled = true;
    confirmDeleteBtn.textContent = 'Deleting...';
    try {
      await YearbookAPI.request(`/wishes/${pendingDeleteId}`, { method: 'DELETE' });
      YearbookUI.closeDialog(deleteDialog);
      YearbookUI.showToast('Letter removed from your vault.');
      pendingDeleteId = null;
      await fetchWishes(1);
    } catch (err) {
      YearbookUI.showToast(err.message);
    } finally {
      confirmDeleteBtn.disabled = false;
      confirmDeleteBtn.textContent = 'Delete Letter';
    }
  });

  // Initial load
  await fetchWishes(1);

  // Automatically unlock letters when Jan 1, 2027 12:00 AM IST arrives
  document.addEventListener('yearbook:unlocked', async () => {
    try {
      await fetchWishes(1);
      YearbookUI.closeDialog(document.getElementById('locked-dialog'));
      YearbookUI.showToast('Happy New Year 2027! Your letters are now unlocked! 🎉');
    } catch {
      // ignore transient errors
    }
  });
});

