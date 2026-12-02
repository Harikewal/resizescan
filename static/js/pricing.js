(function () {
  'use strict';

  const copyBtn = document.getElementById('btn-copy-upi');
  const upiTextEl = document.getElementById('upi-id-value');
  const payLink = document.getElementById('upi-pay-link');
  const amountBtns = document.querySelectorAll('[data-upi-amount]');
  const customInput = document.getElementById('upi-custom-amount');
  const selectedBadge = document.getElementById('upi-selected-badge');
  const qrImg = document.getElementById('upi-qr-img');
  const qrCanvas = document.getElementById('upi-qr-canvas');

  function applyAmount(rawAmt) {
    const num = Number(rawAmt);
    const validAmt = Number.isFinite(num) && num >= 1 ? Math.round(num) : 0;
    const baseHref = payLink ? (payLink.dataset.baseUpi || '') : '';
    const fullUri = baseHref ? (validAmt ? `${baseHref}&am=${validAmt}` : baseHref) : '';

    if (payLink) {
      if (fullUri) payLink.href = fullUri;
      payLink.textContent = validAmt
        ? `📲 Pay ₹${validAmt} via UPI App (GPay / PhonePe / Paytm)`
        : '📲 Pay via UPI App (GPay / PhonePe / Paytm)';
    }

    if (selectedBadge) {
      selectedBadge.textContent = validAmt
        ? `Selected: ₹${validAmt} (Auto-filled on scan)`
        : 'Selected: Any Amount';
    }

    if (qrImg && qrCanvas && window.FormReadyQr && fullUri && validAmt) {
      const ok = window.FormReadyQr.renderToCanvas(qrCanvas, fullUri, 220);
      if (ok) {
        qrImg.style.display = 'none';
        qrCanvas.style.display = 'block';
        return;
      }
    }
    if (qrImg && qrCanvas) {
      qrCanvas.style.display = 'none';
      qrImg.style.display = 'block';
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
    const onCustomChange = () => {
      amountBtns.forEach((b) => b.classList.remove('active'));
      const val = customInput.value.trim();
      if (!val) {
        const anyBtn = document.querySelector('[data-upi-amount=""]');
        if (anyBtn) anyBtn.classList.add('active');
      }
      applyAmount(val);
    };
    customInput.addEventListener('input', onCustomChange);
    customInput.addEventListener('focus', () => {
      if (customInput.value.trim()) onCustomChange();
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
