/**
 * ResizeScan Photo + Signature Joiner Controller
 * Merges a portrait photo and signature into one clean JPG with exact target KB.
 */
(function () {
  'use strict';

  const ImgEngine = window.FormReadyImageEngine;
  if (!ImgEngine) return;

  const photoInput = document.getElementById('join-photo-input');
  const signInput = document.getElementById('join-sign-input');
  const layoutSelect = document.getElementById('join-layout');
  const widthInput = document.getElementById('join-width');
  const heightInput = document.getElementById('join-height');
  const maxKbInput = document.getElementById('join-max-kb');
  const cleanSignCheck = document.getElementById('join-clean-sign');
  const borderCheck = document.getElementById('join-border');
  const presetTabs = document.getElementById('join-presets');

  const buildBtn = document.getElementById('btn-join-build');
  const clearBtn = document.getElementById('btn-join-clear');
  const downloadBtn = document.getElementById('btn-join-download');
  const previewImg = document.getElementById('join-preview-img');
  const previewPlaceholder = document.getElementById('join-preview-placeholder');
  const sizePill = document.getElementById('join-status-size');
  const dimsPill = document.getElementById('join-status-dims');

  let photoImg = null;
  let signImg = null;
  let outputBlob = null;
  let previewUrl = null;

  function syncButtons() {
    const hasBoth = Boolean(photoImg && signImg);
    const hasAny = Boolean(photoImg || signImg);
    if (buildBtn) buildBtn.disabled = !hasBoth;
    if (clearBtn) clearBtn.disabled = !hasAny;
    if (downloadBtn) downloadBtn.disabled = !outputBlob;
  }

  async function buildMerged() {
    if (!photoImg || !signImg) return;
    if (buildBtn) {
      buildBtn.disabled = true;
      buildBtn.textContent = 'Merging...';
    }

    try {
      const layout = layoutSelect ? layoutSelect.value : 'vertical';
      const outW = Math.max(80, Math.min(2000, Number(widthInput.value) || 240));
      const outH = Math.max(80, Math.min(2000, Number(heightInput.value) || 320));
      const maxKB = Math.max(10, Math.min(1000, Number(maxKbInput.value) || 50));
      const cleanSign = cleanSignCheck ? cleanSignCheck.checked : true;
      const drawBorder = borderCheck ? borderCheck.checked : true;

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outW, outH);

      const signSource = cleanSign
        ? ImgEngine.applyScanFilter(signImg, { mode: 'magic', strength: 55, maxDim: 900 })
        : signImg;

      const pad = drawBorder ? Math.max(2, Math.round(Math.min(outW, outH) * 0.015)) : 0;

      if (layout === 'horizontal') {
        const photoW = Math.round(outW * 0.48);
        const signW = outW - photoW;
        const pCanvas = ImgEngine.renderToCanvas(photoImg, {
          width: Math.max(20, photoW - pad * 2),
          height: Math.max(20, outH - pad * 2),
          fit: 'cover',
        });
        const sCanvas = ImgEngine.renderToCanvas(signSource, {
          width: Math.max(20, signW - pad * 2),
          height: Math.max(20, outH - pad * 2),
          fit: 'contain',
        });
        ctx.drawImage(pCanvas, pad, pad);
        ctx.drawImage(sCanvas, photoW + pad, pad);
        if (drawBorder) {
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(photoW, pad);
          ctx.lineTo(photoW, outH - pad);
          ctx.stroke();
        }
      } else {
        const photoH = Math.round(outH * 0.72);
        const signH = outH - photoH;
        const pCanvas = ImgEngine.renderToCanvas(photoImg, {
          width: Math.max(20, outW - pad * 2),
          height: Math.max(20, photoH - pad * 2),
          fit: 'cover',
        });
        const sCanvas = ImgEngine.renderToCanvas(signSource, {
          width: Math.max(20, outW - pad * 2),
          height: Math.max(20, signH - pad * 2),
          fit: 'contain',
        });
        ctx.drawImage(pCanvas, pad, pad);
        ctx.drawImage(sCanvas, pad, photoH + pad);
        if (drawBorder) {
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(pad, photoH);
          ctx.lineTo(outW - pad, photoH);
          ctx.stroke();
        }
      }

      if (drawBorder) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.strokeRect(0.5, 0.5, outW - 1, outH - 1);
      }

      const result = await ImgEngine.compressToTargetKB(canvas, {
        minKB: 0,
        maxKB,
        mimeType: 'image/jpeg',
        allowDownscaleIfTooLarge: true,
      });

      outputBlob = result.blob;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = URL.createObjectURL(outputBlob);

      if (previewImg) {
        previewImg.src = previewUrl;
        previewImg.style.display = 'block';
      }
      if (previewPlaceholder) previewPlaceholder.style.display = 'none';
      if (sizePill) sizePill.textContent = `Ready Size: ${ImgEngine.formatBytes(outputBlob.size)}`;
      if (dimsPill) dimsPill.textContent = `Output: ${result.width}×${result.height} px`;
    } catch (err) {
      if (window.showToast) window.showToast('Could not merge images. Please try again.');
    } finally {
      if (buildBtn) buildBtn.textContent = 'Merge & Resize';
      syncButtons();
    }
  }

  async function handleFile(inputEl, isPhoto) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    try {
      const img = await ImgEngine.loadImage(file);
      if (isPhoto) photoImg = img;
      else signImg = img;
      syncButtons();
      if (photoImg && signImg) {
        await buildMerged();
      }
    } catch (e) {
      if (window.showToast) window.showToast(`Could not load ${file.name}`);
    }
  }

  if (photoInput) photoInput.addEventListener('change', () => handleFile(photoInput, true));
  if (signInput) signInput.addEventListener('change', () => handleFile(signInput, false));

  if (presetTabs) {
    presetTabs.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        presetTabs.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (layoutSelect && btn.dataset.layout) layoutSelect.value = btn.dataset.layout;
        if (widthInput && btn.dataset.w) widthInput.value = btn.dataset.w;
        if (heightInput && btn.dataset.h) heightInput.value = btn.dataset.h;
        if (maxKbInput && btn.dataset.maxkb) maxKbInput.value = btn.dataset.maxkb;
        if (photoImg && signImg) buildMerged();
      });
    });
  }

  [layoutSelect, cleanSignCheck, borderCheck].forEach((el) => {
    if (el) el.addEventListener('change', () => { if (photoImg && signImg) buildMerged(); });
  });

  if (buildBtn) buildBtn.addEventListener('click', buildMerged);

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      photoImg = null;
      signImg = null;
      outputBlob = null;
      if (photoInput) photoInput.value = '';
      if (signInput) signInput.value = '';
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
      }
      if (previewImg) previewImg.style.display = 'none';
      if (previewPlaceholder) previewPlaceholder.style.display = 'inline';
      if (sizePill) sizePill.textContent = 'Ready Size: —';
      if (dimsPill) dimsPill.textContent = 'Output: —';
      syncButtons();
    });
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
      if (!outputBlob) return;
      const a = document.createElement('a');
      const url = URL.createObjectURL(outputBlob);
      a.href = url;
      a.download = 'resizescan-photo-signature.jpg';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      if (window.showToast) window.showToast('Merged JPG downloaded!');
    });
  }

  syncButtons();
})();
