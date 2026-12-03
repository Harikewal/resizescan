/**
 * FormReady Shared Site Script
 * Handles theme toggle, mobile menu, homepage tool search,
 * WhatsApp sharing, toast notifications, and PWA Service Worker.
 */

(function () {
  'use strict';

  const root = document.documentElement;
  const savedTheme = localStorage.getItem('formready_theme');
  if (savedTheme === 'dark' || savedTheme === 'light') {
    root.setAttribute('data-theme', savedTheme);
  }

  // Toast helper
  window.showToast = function (message) {
    let toast = document.getElementById('fr-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'fr-toast';
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2600);
  };

  // Theme Toggle
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    const syncLabel = () => {
      const isDark = root.getAttribute('data-theme') === 'dark';
      themeBtn.textContent = isDark ? '☀️ Light' : '🌙 Dark';
    };
    syncLabel();
    themeBtn.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      localStorage.setItem('formready_theme', next);
      syncLabel();
    });
  }

  // Mobile Menu
  const menuBtn = document.getElementById('mobile-menu-toggle');
  const navLinks = document.getElementById('main-nav-links');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // Homepage live search + category filter
  const searchInput = document.getElementById('tool-search');
  const categoryTabs = document.getElementById('category-tabs');
  if (searchInput || categoryTabs) {
    const cards = Array.from(document.querySelectorAll('.tool-card'));
    const emptyMsg = document.getElementById('search-empty');
    let activeCat = 'all';

    const applyFilters = () => {
      const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
      let visible = 0;
      cards.forEach((card) => {
        const text = (card.textContent + ' ' + (card.dataset.keywords || '')).toLowerCase();
        const catMatch = activeCat === 'all' || card.dataset.category === activeCat;
        const textMatch = !q || text.includes(q);
        const match = catMatch && textMatch;
        card.style.display = match ? 'flex' : 'none';
        if (match) visible++;
      });
      if (emptyMsg) {
        emptyMsg.style.display = visible === 0 ? 'block' : 'none';
      }
    };

    if (searchInput) {
      searchInput.addEventListener('input', applyFilters);
    }

    if (categoryTabs) {
      categoryTabs.querySelectorAll('[data-cat-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          categoryTabs.querySelectorAll('[data-cat-filter]').forEach((b) => {
            b.classList.remove('active');
            b.setAttribute('aria-selected', 'false');
          });
          btn.classList.add('active');
          btn.setAttribute('aria-selected', 'true');
          activeCat = btn.dataset.catFilter || 'all';
          applyFilters();
        });
      });
    }
  }

  // Share tool button
  document.querySelectorAll('[data-share-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const title = document.title;
      const url = window.location.href;
      const msg = encodeURIComponent(
        `Use this free & private online tool (${title}) — works instantly in browser without uploading files: ${url}`
      );
      window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
    });
  });

  // Polite post-download / post-print support nudge (zero-annoyance, session-dismissible)
  window.showSupportNudge = function () {
    if (window.location.pathname === '/pricing') return;
    try {
      if (sessionStorage.getItem('rs_support_dismissed') === '1') return;
    } catch (e) {}

    let nudge = document.getElementById('rs-support-nudge');
    if (!nudge) {
      nudge = document.createElement('div');
      nudge.id = 'rs-support-nudge';
      nudge.className = 'support-nudge no-print';
      nudge.setAttribute('role', 'status');

      const msg = document.createElement('span');
      msg.textContent = '✅ Saved! Found this tool useful?';

      const cta = document.createElement('a');
      cta.href = '/pricing';
      cta.className = 'support-nudge-cta';
      cta.textContent = '☕ Support (₹29)';

      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'support-nudge-close';
      close.setAttribute('aria-label', 'Dismiss support message');
      close.textContent = '✕';
      close.addEventListener('click', () => {
        nudge.classList.remove('show');
        try {
          sessionStorage.setItem('rs_support_dismissed', '1');
        } catch (e) {}
      });

      nudge.appendChild(msg);
      nudge.appendChild(cta);
      nudge.appendChild(close);
      document.body.appendChild(nudge);
    }

    nudge.classList.add('show');
  };

  document.addEventListener('click', (e) => {
    const dl = e.target && e.target.closest ? e.target.closest('a[download]') : null;
    if (dl) {
      setTimeout(window.showSupportNudge, 700);
    }
  });

  window.addEventListener('afterprint', () => {
    setTimeout(window.showSupportNudge, 500);
  });

  // Register Service Worker for offline + PWA support
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Silent fail on unsupported environments
      });
    });
  }
})();
