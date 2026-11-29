/**
 * ResizeScan GST / Non-GST Invoice & Quotation Maker (100% client-side, XSS-safe)
 */

(function () {
  'use strict';

  const docTypeSelect = document.getElementById('inv-doc-type');
  const invNumInput = document.getElementById('inv-number');
  const invDateInput = document.getElementById('inv-date');
  const bizNameInput = document.getElementById('inv-biz-name');
  const bizGstinInput = document.getElementById('inv-biz-gstin');
  const bizAddrInput = document.getElementById('inv-biz-addr');
  const clientNameInput = document.getElementById('inv-client-name');
  const clientAddrInput = document.getElementById('inv-client-addr');
  const gstRateSelect = document.getElementById('inv-gst-rate');
  const gstTypeSelect = document.getElementById('inv-gst-type');
  const notesInput = document.getElementById('inv-notes');
  const itemsWrap = document.getElementById('inv-items-list');
  const addItemBtn = document.getElementById('btn-inv-add-item');
  const preview = document.getElementById('inv-preview');
  const printBtn = document.getElementById('btn-inv-print');

  if (!preview || !itemsWrap) return;

  if (invDateInput && !invDateInput.value) {
    invDateInput.value = new Date().toISOString().slice(0, 10);
  }

  let items = [
    { desc: 'Website Design & Setup Service', qty: 1, rate: 5000 },
    { desc: 'Monthly Maintenance & SEO Support', qty: 1, rate: 1500 },
  ];

  function makeEl(tag, text, styleObj) {
    const el = document.createElement(tag);
    if (text !== undefined && text !== null) el.textContent = text;
    if (styleObj) Object.assign(el.style, styleObj);
    return el;
  }

  function formatINR(num) {
    const val = Number(num) || 0;
    return '₹' + val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function renderItemEditors() {
    itemsWrap.innerHTML = '';
    items.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'inv-item-row';

      const descIn = document.createElement('input');
      descIn.type = 'text';
      descIn.placeholder = 'Item / Service';
      descIn.value = item.desc;
      descIn.addEventListener('input', () => {
        items[idx].desc = descIn.value;
        renderPreview();
      });

      const qtyIn = document.createElement('input');
      qtyIn.type = 'number';
      qtyIn.min = '1';
      qtyIn.step = '1';
      qtyIn.value = String(item.qty);
      qtyIn.title = 'Qty';
      qtyIn.addEventListener('input', () => {
        items[idx].qty = Math.max(0, Number(qtyIn.value) || 0);
        renderPreview();
      });

      const rateIn = document.createElement('input');
      rateIn.type = 'number';
      rateIn.min = '0';
      rateIn.step = '1';
      rateIn.value = String(item.rate);
      rateIn.title = 'Rate (₹)';
      rateIn.addEventListener('input', () => {
        items[idx].rate = Math.max(0, Number(rateIn.value) || 0);
        renderPreview();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn';
      delBtn.textContent = '✕';
      delBtn.title = 'Remove Item';
      delBtn.disabled = items.length <= 1;
      delBtn.addEventListener('click', () => {
        if (items.length <= 1) return;
        items.splice(idx, 1);
        renderItemEditors();
        renderPreview();
      });

      row.appendChild(descIn);
      row.appendChild(qtyIn);
      row.appendChild(rateIn);
      row.appendChild(delBtn);
      itemsWrap.appendChild(row);
    });
  }

  function renderPreview() {
    preview.innerHTML = '';

    const docType = (docTypeSelect && docTypeSelect.value) || 'TAX INVOICE';
    const invNum = (invNumInput && invNumInput.value.trim()) || 'INV-2026-001';
    const invDate = (invDateInput && invDateInput.value) || new Date().toISOString().slice(0, 10);
    const bizName = (bizNameInput && bizNameInput.value.trim()) || 'Apex Digital Services';
    const bizGstin = (bizGstinInput && bizGstinInput.value.trim().toUpperCase()) || '';
    const bizAddr = (bizAddrInput && bizAddrInput.value.trim()) || 'Jaipur, Rajasthan • +91 98765 43210';
    const clientName = (clientNameInput && clientNameInput.value.trim()) || 'Client Enterprise Pvt Ltd';
    const clientAddr = (clientAddrInput && clientAddrInput.value.trim()) || 'New Delhi, India';
    const gstRate = Math.max(0, Number(gstRateSelect ? gstRateSelect.value : 18) || 0);
    const gstType = (gstTypeSelect && gstTypeSelect.value) || 'cgst_sgst';
    const notes = (notesInput && notesInput.value.trim()) || '';

    // Header
    const header = makeEl('div', null, {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      borderBottom: '2px solid #1e3a8a',
      paddingBottom: '12px',
      marginBottom: '14px',
      gap: '12px',
      flexWrap: 'wrap',
    });

    const leftHead = makeEl('div');
    leftHead.appendChild(makeEl('div', bizName, { fontSize: '1.25rem', fontWeight: '800', color: '#0f172a' }));
    leftHead.appendChild(makeEl('div', bizAddr, { fontSize: '0.86rem', color: '#475569', marginTop: '2px' }));
    if (bizGstin) {
      leftHead.appendChild(makeEl('div', `GSTIN: ${bizGstin}`, { fontSize: '0.85rem', fontWeight: '700', color: '#1e3a8a', marginTop: '3px' }));
    }

    const rightHead = makeEl('div', null, { textAlign: 'right' });
    rightHead.appendChild(makeEl('div', docType, { fontSize: '1.15rem', fontWeight: '800', color: '#2563eb' }));
    rightHead.appendChild(makeEl('div', `No: ${invNum}`, { fontSize: '0.88rem', fontWeight: '600', marginTop: '3px' }));
    rightHead.appendChild(makeEl('div', `Date: ${invDate}`, { fontSize: '0.86rem', color: '#475569' }));

    header.appendChild(leftHead);
    header.appendChild(rightHead);
    preview.appendChild(header);

    // Bill To
    const billTo = makeEl('div', null, {
      background: '#f8fafc',
      border: '1px solid #e2e8f0',
      borderRadius: '8px',
      padding: '10px 12px',
      marginBottom: '14px',
    });
    billTo.appendChild(makeEl('div', 'BILL TO', { fontSize: '0.75rem', fontWeight: '700', color: '#64748b', letterSpacing: '0.05em' }));
    billTo.appendChild(makeEl('div', clientName, { fontWeight: '700', fontSize: '0.98rem', marginTop: '2px' }));
    billTo.appendChild(makeEl('div', clientAddr, { fontSize: '0.86rem', color: '#475569' }));
    preview.appendChild(billTo);

    // Table
    const table = makeEl('table', null, { width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' });
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    [
      ['#', 'left'],
      ['Description', 'left'],
      ['Qty', 'right'],
      ['Rate', 'right'],
      ['Amount', 'right'],
    ].forEach(([label, align]) => {
      const th = makeEl('th', label, {
        textAlign: align,
        padding: '8px',
        background: '#f1f5f9',
        borderBottom: '1.5px solid #cbd5e1',
      });
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    let subtotal = 0;
    items.forEach((it, idx) => {
      const lineTotal = (Number(it.qty) || 0) * (Number(it.rate) || 0);
      subtotal += lineTotal;
      const tr = document.createElement('tr');
      [
        [String(idx + 1), 'left'],
        [it.desc || 'Service / Item', 'left'],
        [String(it.qty || 0), 'right'],
        [formatINR(it.rate), 'right'],
        [formatINR(lineTotal), 'right'],
      ].forEach(([val, align]) => {
        tr.appendChild(
          makeEl('td', val, {
            textAlign: align,
            padding: '8px',
            borderBottom: '1px solid #e2e8f0',
          })
        );
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    const tableScroll = makeEl('div', null, { overflowX: 'auto', width: '100%' });
    tableScroll.appendChild(table);
    preview.appendChild(tableScroll);

    // Totals
    const taxAmount = (subtotal * gstRate) / 100;
    const grandTotal = subtotal + taxAmount;

    const totalsWrap = makeEl('div', null, {
      marginTop: '14px',
      marginLeft: 'auto',
      maxWidth: '280px',
      fontSize: '0.9rem',
    });

    function addTotalRow(label, val, bold) {
      const r = makeEl('div', null, {
        display: 'flex',
        justifyContent: 'space-between',
        padding: '5px 0',
        borderTop: bold ? '2px solid #0f172a' : 'none',
        fontWeight: bold ? '800' : '500',
        fontSize: bold ? '1.05rem' : '0.9rem',
        marginTop: bold ? '4px' : '0',
      });
      r.appendChild(makeEl('span', label));
      r.appendChild(makeEl('span', val));
      totalsWrap.appendChild(r);
    }

    addTotalRow('Subtotal', formatINR(subtotal), false);
    if (gstRate > 0) {
      if (gstType === 'igst') {
        addTotalRow(`IGST (${gstRate}%)`, formatINR(taxAmount), false);
      } else {
        const half = gstRate / 2;
        addTotalRow(`CGST (${half}%)`, formatINR(taxAmount / 2), false);
        addTotalRow(`SGST (${half}%)`, formatINR(taxAmount / 2), false);
      }
    }
    addTotalRow('Grand Total', formatINR(grandTotal), true);
    preview.appendChild(totalsWrap);

    if (notes) {
      const noteBox = makeEl('div', null, {
        marginTop: '16px',
        paddingTop: '10px',
        borderTop: '1px solid #e2e8f0',
        fontSize: '0.84rem',
        color: '#475569',
      });
      noteBox.appendChild(makeEl('strong', 'Payment / Notes: ', { color: '#0f172a' }));
      noteBox.appendChild(document.createTextNode(notes));
      preview.appendChild(noteBox);
    }
  }

  if (addItemBtn) {
    addItemBtn.addEventListener('click', () => {
      if (items.length >= 20) {
        window.showToast('Maximum 20 line items per invoice.');
        return;
      }
      items.push({ desc: 'Additional Service / Item', qty: 1, rate: 500 });
      renderItemEditors();
      renderPreview();
    });
  }

  [
    docTypeSelect,
    invNumInput,
    invDateInput,
    bizNameInput,
    bizGstinInput,
    bizAddrInput,
    clientNameInput,
    clientAddrInput,
    gstRateSelect,
    gstTypeSelect,
    notesInput,
  ].forEach((el) => {
    if (el) {
      el.addEventListener('input', renderPreview);
      el.addEventListener('change', renderPreview);
    }
  });

  if (printBtn) {
    printBtn.addEventListener('click', () => window.print());
  }

  renderItemEditors();
  renderPreview();
})();
