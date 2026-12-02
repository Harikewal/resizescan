(function () {
  'use strict';

  const copyBtn = document.getElementById('btn-copy-upi');
  const upiTextEl = document.getElementById('upi-id-value');
  const payLink = document.getElementById('upi-pay-link');
  const amountBtns = document.querySelectorAll('[data-upi-amount]');
  const customInput = document.getElementById('upi-custom-amount');
  const selectedBadge = document.getElementById('upi-selected-badge');

  function applyAmount(rawAmt) {
    const num = Number(rawAmt);
    const validAmt = Number.isFinite(num) && num >= 1 ? Math.round(num) : 0;

    if (payLink) {
      const baseHref = payLink.dataset.baseUpi || '';
      if (baseHref) {
        payLink.href = validAmt ? `${baseHref}&am=${validAmt}` : baseHref;
      }
      payLink.textContent = validAmt
        ? `📲 Pay ₹${validAmt} via UPI App (GPay / PhonePe / Paytm)`
        : '📲 Pay via UPI App (GPay / PhonePe / Paytm)';
    }

    if (selectedBadge) {
      selectedBadge.textContent = validAmt
        ? `Selected: ₹${validAmt}`
        : 'Selected: Any Amount';
    }
  }

  if (amountBtns.length) {
    amountBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        amountBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (customInput) customInput.value = '';
        applyAmount(btn.dataset.upiAmount || '');
      });
    });
  }

  if (customInput) {
    customInput.addEventListener('input', () => {
      amountBtns.forEach((b) => b.classList.remove('active'));
      const val = customInput.value.trim();
      if (!val) {
        const anyBtn = document.querySelector('[data-upi-amount=""]');
        if (anyBtn) anyBtn.classList.add('active');
      }
      applyAmount(val);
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
