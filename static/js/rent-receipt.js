/**
 * ResizeScan HRA Rent Receipt Generator (100% client-side, XSS-safe DOM rendering)
 */

(function () {
  'use strict';

  const tenantInput = document.getElementById('hr-tenant');
  const rentInput = document.getElementById('hr-rent');
  const addressInput = document.getElementById('hr-address');
  const landlordInput = document.getElementById('hr-landlord');
  const panInput = document.getElementById('hr-pan');
  const startMonthInput = document.getElementById('hr-start-month');
  const countSelect = document.getElementById('hr-months');
  const modeSelect = document.getElementById('hr-paymode');
  const preview = document.getElementById('hr-preview');
  const printBtn = document.getElementById('btn-hr-print');

  if (!preview) return;

  // Default start month to April of current/recent FY or current month
  if (startMonthInput && !startMonthInput.value) {
    const now = new Date();
    startMonthInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  function makeEl(tag, text, styleObj) {
    const el = document.createElement(tag);
    if (text !== undefined && text !== null) el.textContent = text;
    if (styleObj) Object.assign(el.style, styleObj);
    return el;
  }

  function formatINR(num) {
    const val = Number(num) || 0;
    return '₹' + val.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  function formatMonthLabel(year, monthIdxZero) {
    const d = new Date(year, monthIdxZero, 1);
    return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }

  function formatReceiptDate(year, monthIdxZero) {
    const d = new Date(year, monthIdxZero + 1, 0); // Last day of month
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function renderReceipts() {
    preview.innerHTML = '';

    const tenant = (tenantInput && tenantInput.value.trim()) || 'Rahul Sharma';
    const rent = Math.max(0, Number(rentInput ? rentInput.value : 15000) || 0);
    const address = (addressInput && addressInput.value.trim()) || 'Flat 302, Shanti Vihar, Jaipur, Rajasthan';
    const landlord = (landlordInput && landlordInput.value.trim()) || 'Suresh Verma';
    const pan = (panInput && panInput.value.trim().toUpperCase()) || '';
    const count = Math.min(12, Math.max(1, Number(countSelect ? countSelect.value : 3) || 3));
    const payMode = (modeSelect && modeSelect.value) || 'UPI / Bank Transfer';

    const startRaw = (startMonthInput && startMonthInput.value) || '2026-04';
    const parts = startRaw.split('-');
    const baseYear = Number(parts[0]) || 2026;
    const baseMonth = (Number(parts[1]) || 4) - 1;

    for (let i = 0; i < count; i++) {
      const mDate = new Date(baseYear, baseMonth + i, 1);
      const y = mDate.getFullYear();
      const m = mDate.getMonth();
      const monthName = formatMonthLabel(y, m);
      const recDate = formatReceiptDate(y, m);

      const card = makeEl('div', null, {
        border: '1.5px solid #cbd5e1',
        borderRadius: '10px',
        padding: '16px 18px',
        marginBottom: '14px',
        background: '#ffffff',
        color: '#0f172a',
        pageBreakInside: 'avoid',
      });

      const topRow = makeEl('div', null, {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottom: '1px solid #e2e8f0',
        paddingBottom: '8px',
        marginBottom: '10px',
        flexWrap: 'wrap',
        gap: '8px',
      });
      topRow.appendChild(makeEl('strong', `RENT RECEIPT — ${monthName.toUpperCase()}`, { fontSize: '0.96rem', color: '#1e3a8a' }));
      topRow.appendChild(makeEl('span', `Receipt #${String(i + 1).padStart(2, '0')} • Date: ${recDate}`, { fontSize: '0.84rem', color: '#475569' }));
      card.appendChild(topRow);

      const bodyText =
        `Received with thanks from ${tenant} a sum of ${formatINR(rent)} only via ${payMode} ` +
        `towards the rent of residential property situated at "${address}" for the month of ${monthName}.`;
      card.appendChild(makeEl('p', bodyText, { margin: '0 0 12px', fontSize: '0.92rem', lineHeight: '1.55' }));

      const bottomRow = makeEl('div', null, {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        flexWrap: 'wrap',
        gap: '12px',
        paddingTop: '8px',
      });

      const leftInfo = makeEl('div', null, { fontSize: '0.86rem', color: '#334155' });
      leftInfo.appendChild(makeEl('div', `Landlord Name: ${landlord}`, { fontWeight: '600' }));
      if (pan) {
        leftInfo.appendChild(makeEl('div', `Landlord PAN: ${pan}`));
      }
      leftInfo.appendChild(makeEl('div', `Amount Paid: ${formatINR(rent)}`, { fontWeight: '700', marginTop: '2px' }));

      const sigBox = makeEl('div', null, {
        border: '1px dashed #94a3b8',
        borderRadius: '6px',
        padding: '8px 14px',
        textAlign: 'center',
        fontSize: '0.78rem',
        color: '#64748b',
        minWidth: '140px',
      });
      sigBox.appendChild(makeEl('div', 'Revenue Stamp / Signature', { marginBottom: '16px' }));
      sigBox.appendChild(makeEl('strong', landlord, { color: '#0f172a' }));

      bottomRow.appendChild(leftInfo);
      bottomRow.appendChild(sigBox);
      card.appendChild(bottomRow);
      preview.appendChild(card);
    }
  }

  [tenantInput, rentInput, addressInput, landlordInput, panInput, startMonthInput, countSelect, modeSelect].forEach(
    (el) => {
      if (el) {
        el.addEventListener('input', renderReceipts);
        el.addEventListener('change', renderReceipts);
      }
    }
  );

  if (printBtn) {
    printBtn.addEventListener('click', () => window.print());
  }

  renderReceipts();
})();
