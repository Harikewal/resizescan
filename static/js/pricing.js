(function () {
  'use strict';

  const copyBtn = document.getElementById('btn-copy-upi');
  const upiTextEl = document.getElementById('upi-id-value');
  const payLink = document.getElementById('upi-pay-link');
  const amountBtns = document.querySelectorAll('[data-upi-amount]');

  if (payLink && amountBtns.length) {
    const baseHref = payLink.dataset.baseUpi || '';
    amountBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        amountBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const amt = btn.dataset.upiAmount;
        if (baseHref) {
          payLink.href = amt ? `${baseHref}&am=${encodeURIComponent(amt)}` : baseHref;
        }
      });
    });
  }

  if (copyBtn && upiTextEl) {
    copyBtn.addEventListener('click', async () => {
      const val = (upiTextEl.textContent || '').trim();
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        if (window.showToast) window.showToast('UPI ID copied!');
      } catch (e) {
        if (window.showToast) window.showToast(`UPI ID: ${val}`);
      }
    });
  }
})();
