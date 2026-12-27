/**
 * Shared API & Sharing Helpers
 * ----------------------------
 * Every frontend page calls the backend through `YearbookAPI.request()` so
 * cookies, JSON headers, and error messages work consistently.
 */

window.YearbookAPI = (function () {
  const BASE = '/api';

  async function request(path, options = {}) {
    const config = {
      method: options.method || 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    };

    if (options.body) {
      config.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
    }

    let response;
    try {
      response = await fetch(`${BASE}${path}`, config);
    } catch {
      const networkErr = new Error('Could not reach the server. Please check your internet connection.');
      networkErr.status = 0;
      throw networkErr;
    }

    let data = {};
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch {
        data = {};
      }
    }

    if (!response.ok) {
      const err = new Error(data.message || 'Something went wrong. Please try again.');
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  /**
   * Build the full unique Secret Memory Vault URL for a username.
   */
  function getVaultUrl(username) {
    return `${window.location.origin}/vault/${encodeURIComponent(username)}`;
  }

  /**
   * Build the direct Send a Memory URL for a username.
   */
  function getSendUrl(username) {
    return `${window.location.origin}/send/${encodeURIComponent(username)}`;
  }

  /**
   * Exact sharing invitation message for Secret Memory Vault 2027.
   */
  function getShareMessage(vaultUrl) {
    return (
      `I've created my Secret Memory Vault for 2027! ` +
      `Leave a special memory from 2026 and a heartfelt wish for the New Year. ` +
      `Unlock the memories here: ${vaultUrl}`
    );
  }

  function getWhatsAppUrl(vaultUrl) {
    return `https://wa.me/?text=${encodeURIComponent(getShareMessage(vaultUrl))}`;
  }

  /**
   * Copy text to clipboard with a reliable fallback for older browsers.
   */
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to legacy copy method
      }
    }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    helper.remove();
    return ok;
  }

  /**
   * Safe DOM element builder (avoids innerHTML XSS risks).
   */
  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'className') {
        node.className = value;
      } else if (key === 'text') {
        node.textContent = value;
      } else if (key === 'dataset') {
        Object.assign(node.dataset, value);
      } else if (key.startsWith('on') && typeof value === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else {
        node.setAttribute(key, String(value));
      }
    }
    for (const child of children) {
      if (child === null || child === undefined || child === false) continue;
      node.append(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
  }

  /**
   * Readable date formatting in Asia/Kolkata locale.
   */
  function formatDate(isoString) {
    if (!isoString) return '';
    try {
      return new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      }).format(new Date(isoString));
    } catch {
      return new Date(isoString).toDateString();
    }
  }

  /**
   * Extract username from clean path (/vault/yogeshwar or /send/yogeshwar) or query string (?u=yogeshwar).
   */
  function getUsernameFromUrl(routePrefix) {
    const parts = window.location.pathname.split('/').filter(Boolean);
    const idx = parts.indexOf(routePrefix);
    if (idx !== -1 && parts[idx + 1]) {
      return decodeURIComponent(parts[idx + 1]).trim().toLowerCase();
    }
    // Also support legacy /tree/:username path if reached directly
    const legacyIdx = parts.indexOf('tree');
    if (routePrefix === 'vault' && legacyIdx !== -1 && parts[legacyIdx + 1]) {
      return decodeURIComponent(parts[legacyIdx + 1]).trim().toLowerCase();
    }
    const params = new URLSearchParams(window.location.search);
    return (params.get('u') || params.get('username') || '').trim().toLowerCase();
  }

  return {
    request,
    getVaultUrl,
    getSendUrl,
    getShareMessage,
    getWhatsAppUrl,
    copyText,
    el,
    formatDate,
    getUsernameFromUrl,
  };
})();
