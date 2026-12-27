/**
 * Authentication Page Logic
 * -------------------------
 * Handles Sign Up (register.html), Login (login.html), Forgot Password modal,
 * show/hide password toggles, and live username URL preview.
 */

document.addEventListener('DOMContentLoaded', () => {
  // 1. Show / Hide Password toggle buttons
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.togglePassword;
      const input = document.getElementById(targetId);
      if (!input) return;
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      btn.setAttribute('aria-pressed', String(!showing));
      btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
      btn.textContent = showing ? 'Show' : 'Hide';
    });
  });

  // 2. If already logged in on login/register page, go straight to dashboard
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  if (loginForm || registerForm) {
    YearbookAPI.request('/auth/me')
      .then((res) => {
        if (res.user) window.location.replace('/dashboard');
      })
      .catch(() => {
        // Expected when logged out
      });
  }

  // 3. Register Form
  if (registerForm) {
    const alertEl = document.getElementById('register-alert');
    const submitBtn = document.getElementById('register-submit');
    const usernameInput = document.getElementById('username');
    const previewEl = document.getElementById('username-preview');
    const passwordInput = document.getElementById('password');
    const confirmInput = document.getElementById('confirmPassword');

    const updatePreview = () => {
      const clean = (usernameInput.value || '')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '');
      if (previewEl) {
        previewEl.textContent = `Your vault link: ${window.location.origin}/vault/${clean || 'yourname'}`;
      }
    };

    usernameInput.addEventListener('input', () => {
      // Keep preview helpful and auto-lowercase visually on submit
      updatePreview();
    });
    updatePreview();

    const checkConfirmMatch = () => {
      if (confirmInput.value && passwordInput.value !== confirmInput.value) {
        confirmInput.setCustomValidity('Passwords do not match.');
      } else {
        confirmInput.setCustomValidity('');
      }
    };

    passwordInput.addEventListener('input', checkConfirmMatch);
    confirmInput.addEventListener('input', checkConfirmMatch);

    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      YearbookUI.setAlert(alertEl, '');
      checkConfirmMatch();

      if (!registerForm.reportValidity()) return;

      const payload = {
        fullName: document.getElementById('fullName').value.trim(),
        username: usernameInput.value.trim().toLowerCase(),
        email: document.getElementById('email').value.trim().toLowerCase(),
        password: passwordInput.value,
        confirmPassword: confirmInput.value,
      };

      const originalLabel = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating your vault...';

      try {
        await YearbookAPI.request('/auth/register', {
          method: 'POST',
          body: payload,
        });
        window.location.href = '/dashboard';
      } catch (err) {
        YearbookUI.setAlert(alertEl, err.message, 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    });
  }

  // 4. Login Form
  if (loginForm) {
    const alertEl = document.getElementById('login-alert');
    const submitBtn = document.getElementById('login-submit');

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      YearbookUI.setAlert(alertEl, '');

      if (!loginForm.reportValidity()) return;

      const payload = {
        email: document.getElementById('email').value.trim(),
        password: document.getElementById('password').value,
      };

      const originalLabel = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Unlocking...';

      try {
        await YearbookAPI.request('/auth/login', {
          method: 'POST',
          body: payload,
        });
        window.location.href = '/dashboard';
      } catch (err) {
        YearbookUI.setAlert(alertEl, err.message, 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    });
  }

  // 5. Forgot Password Dialog
  const forgotOpenBtn = document.getElementById('open-forgot-dialog');
  const forgotDialog = document.getElementById('forgot-dialog');
  const forgotForm = document.getElementById('forgot-form');
  const forgotAlert = document.getElementById('forgot-alert');

  if (forgotOpenBtn && forgotDialog) {
    forgotOpenBtn.addEventListener('click', () => {
      YearbookUI.setAlert(forgotAlert, '');
      YearbookUI.openDialog(forgotDialog);
    });
  }

  if (forgotForm) {
    forgotForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      YearbookUI.setAlert(forgotAlert, '');
      if (!forgotForm.reportValidity()) return;

      const email = document.getElementById('forgot-email').value.trim();
      const btn = forgotForm.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Sending...';

      try {
        const res = await YearbookAPI.request('/auth/forgot-password', {
          method: 'POST',
          body: { email },
        });
        YearbookUI.setAlert(forgotAlert, res.message, 'info');
      } catch (err) {
        YearbookUI.setAlert(forgotAlert, err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Send Reset Instructions';
      }
    });
  }
});

