/**
 * Public Secret Memory Vault Page Logic (vault.html)
 * --------------------------------------------------
 * Public page at /vault/:username
 * Shows the owner's closed treasure vault and lets visitors open the
 * inline "Leave a Memory Inside the Vault" form without logging in.
 * Private letters remain hidden from public visitors.
 */

document.addEventListener('DOMContentLoaded', async () => {
  const username = YearbookAPI.getUsernameFromUrl('vault') || 'demo';
  const loadingEl = document.getElementById('vault-loading');
  const contentEl = document.getElementById('vault-content');
  const notFoundEl = document.getElementById('vault-not-found');
  const demoBanner = document.getElementById('demo-banner');

  const revealBtn = document.getElementById('reveal-memory-form-btn');
  const formWrap = document.getElementById('vault-form-wrap');
  const successWrap = document.getElementById('vault-success');
  const form = document.getElementById('vault-wish-form');
  const alertEl = document.getElementById('vault-form-alert');
  const submitBtn = document.getElementById('vault-submit-btn');

  const senderInput = document.getElementById('senderName');
  const anonCheckbox = document.getElementById('isAnonymous');
  const memoryInput = document.getElementById('memoryText');
  const wishInput = document.getElementById('wishText');
  const memoryCount = document.getElementById('memory-count');
  const wishCount = document.getElementById('wish-count');
  const leaveAnotherBtn = document.getElementById('leave-another-btn');

  let isDemoVault = false;

  // Remember sender's name in LocalStorage as a convenience preference only
  try {
    const savedName = localStorage.getItem('yearbook_pref_name');
    if (savedName && senderInput) senderInput.value = savedName;
  } catch {
    // ignore storage restrictions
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

  revealBtn.addEventListener('click', () => {
    if (isDemoVault) {
      YearbookUI.setAlert(
        alertEl,
        'This is a demo preview vault. Create your own free vault to receive real sealed memories!',
        'info'
      );
    } else {
      YearbookUI.setAlert(alertEl, '');
    }
    successWrap.hidden = true;
    formWrap.hidden = false;
    formWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => senderInput.focus({ preventScroll: true }), 250);
  });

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

      formWrap.hidden = true;
      successWrap.hidden = false;
      successWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      YearbookUI.setAlert(alertEl, err.message, 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });

  leaveAnotherBtn.addEventListener('click', () => {
    form.reset();
    syncAnon();
    updateCounters();
    submitBtn.disabled = false;
    submitBtn.textContent = 'Seal My Message';
    successWrap.hidden = true;
    formWrap.hidden = false;
  });

  try {
    const { profile } = await YearbookAPI.request(`/users/${encodeURIComponent(username)}`);
    const vaultUrl = YearbookAPI.getVaultUrl(profile.username);
    isDemoVault = Boolean(profile.isDemo);

    document.title = `${profile.fullName}'s Secret Memory Vault – 2027`;
    document.getElementById('vault-owner-tag').textContent = `${profile.fullName}'s Secret Memory Vault`;

    if (isDemoVault) {
      demoBanner.hidden = false;
    }

    YearbookUI.wireShareControls(vaultUrl, `${profile.fullName}'s Secret Memory Vault 2027`);

    loadingEl.hidden = true;
    contentEl.hidden = false;
  } catch (err) {
    loadingEl.hidden = true;
    notFoundEl.hidden = false;
    const msg = document.getElementById('not-found-msg');
    if (msg && err.message) msg.textContent = err.message;
  }
});

