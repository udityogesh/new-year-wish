/**
 * Send a Memory & Wish Page Logic (send.html)
 * -------------------------------------------
 * Public page at /send/:username — friends do NOT need an account.
 */

document.addEventListener('DOMContentLoaded', async () => {
  const username = YearbookAPI.getUsernameFromUrl('send');
  const loadingEl = document.getElementById('send-loading');
  const formWrapEl = document.getElementById('send-form-wrap');
  const successEl = document.getElementById('send-success');
  const notFoundEl = document.getElementById('send-not-found');
  const form = document.getElementById('send-wish-form');
  const alertEl = document.getElementById('send-alert');
  const submitBtn = document.getElementById('send-submit');

  const senderInput = document.getElementById('senderName');
  const anonCheckbox = document.getElementById('isAnonymous');
  const memoryInput = document.getElementById('memoryText');
  const wishInput = document.getElementById('wishText');
  const memoryCount = document.getElementById('memory-count');
  const wishCount = document.getElementById('wish-count');

  if (!username || username === 'demo') {
    loadingEl.hidden = true;
    notFoundEl.hidden = false;
    return;
  }

  const vaultUrl = YearbookAPI.getVaultUrl(username);
  document.querySelectorAll('[data-back-vault]').forEach((a) => {
    a.href = vaultUrl;
  });

  let recipientName = username;
  try {
    const { profile } = await YearbookAPI.request(`/users/${encodeURIComponent(username)}`);
    recipientName = profile.fullName;
    document.title = `Leave a Memory for ${recipientName} – Secret Memory Vault 2027`;
    document.getElementById('send-heading').textContent = `Leave a Memory Inside ${recipientName}'s Vault`;
    document.getElementById('send-subheading').textContent =
      `Share a special memory from 2026 and a heartfelt wish for ${recipientName}'s 2027.`;
    document.getElementById('success-desc').textContent =
      'Your message has been safely sealed inside the vault!';

    loadingEl.hidden = true;
    formWrapEl.hidden = false;
  } catch (err) {
    loadingEl.hidden = true;
    notFoundEl.hidden = false;
    const msg = document.getElementById('send-not-found-msg');
    if (msg && err.message) msg.textContent = err.message;
    return;
  }

  try {
    const savedName = localStorage.getItem('yearbook_pref_name');
    if (savedName) senderInput.value = savedName;
  } catch {
    // ignore storage errors
  }

  const syncAnon = () => {
    const isAnon = anonCheckbox.checked;
    senderInput.disabled = isAnon;
    senderInput.placeholder = isAnon ? 'Hidden (Anonymous seal is on)' : 'Enter your name (optional)...';
  };
  anonCheckbox.addEventListener('change', syncAnon);
  syncAnon();

  const updateCounters = () => {
    memoryCount.textContent = `${memoryInput.value.length} / 1500`;
    wishCount.textContent = `${wishInput.value.length} / 1500`;
  };
  memoryInput.addEventListener('input', updateCounters);
  wishInput.addEventListener('input', updateCounters);
  updateCounters();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    YearbookUI.setAlert(alertEl, '');

    if (!form.reportValidity()) return;

    const selectedStyle = form.querySelector('input[name="giftStyle"]:checked')?.value || 'gold';
    const isAnonymous = anonCheckbox.checked;
    const senderName = isAnonymous ? '' : senderInput.value.trim();

    if (!isAnonymous && senderName) {
      try {
        localStorage.setItem('yearbook_pref_name', senderName);
      } catch {
        // ignore storage errors
      }
    }

    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sealing your message...';

    try {
      await YearbookAPI.request(`/wishes/${encodeURIComponent(username)}`, {
        method: 'POST',
        body: {
          senderName,
          memoryText: memoryInput.value.trim(),
          wishText: wishInput.value.trim(),
          isAnonymous,
          giftStyle: selectedStyle,
          website: document.getElementById('website').value,
        },
      });

      formWrapEl.hidden = true;
      successEl.hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      YearbookUI.setAlert(alertEl, err.message, 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });

  const anotherBtn = document.getElementById('send-another-btn');
  if (anotherBtn) {
    anotherBtn.addEventListener('click', () => {
      form.reset();
      syncAnon();
      updateCounters();
      submitBtn.disabled = false;
      submitBtn.textContent = 'Seal My Message';
      successEl.hidden = true;
      formWrapEl.hidden = false;
    });
  }
});
