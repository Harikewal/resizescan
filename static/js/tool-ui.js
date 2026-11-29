/**
 * FormReady Reusable Photo / Signature / Passport Sheet Tool UI Controller
 * Reads page-specific presets from window.TOOL_CONFIG and binds controls cleanly.
 */

(function () {
  'use strict';

  const Engine = window.FormReadyImageEngine;
  if (!Engine) return;

  const toolKey = document.body.dataset.tool || '';
  const config =
    (window.FORMREADY_TOOL_CONFIGS && window.FORMREADY_TOOL_CONFIGS[toolKey]) ||
    window.TOOL_CONFIG ||
    {};
  const presets = config.presets || [];
  let activePreset = presets[0] || {
    id: 'custom',
    label: 'Custom Size',
    width: 350,
    height: 450,
    unit: 'px',
    dpi: 200,
    minKB: 20,
    maxKB: 50,
    allowStamp: true,
    enhanceSignature: false,
    outputPrefix: 'resizescan-photo',
  };

  // DOM Elements
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('file-input');
  const presetTabs = document.getElementById('preset-tabs');
  const widthInput = document.getElementById('opt-width');
  const heightInput = document.getElementById('opt-height');
  const unitInput = document.getElementById('opt-unit');
  const maxKbInput = document.getElementById('opt-max-kb');
  const minKbInput = document.getElementById('opt-min-kb');
  const fitInput = document.getElementById('opt-fit');
  const zoomInput = document.getElementById('opt-zoom');
  const formatInput = document.getElementById('opt-format');
  const keepAspectInput = document.getElementById('opt-keep-aspect');
  const stampNameInput = document.getElementById('opt-stamp-name');
  const stampDateInput = document.getElementById('opt-stamp-date');
  const stampGroup = document.getElementById('stamp-group');
  const sigEnhanceInput = document.getElementById('opt-sig-enhance');
  const sigThresholdInput = document.getElementById('opt-sig-threshold');
  const sigGroup = document.getElementById('sig-group');
  const sheetCountInput = document.getElementById('opt-sheet-count');
  const rotateBtn = document.getElementById('btn-rotate');
  const processBtn = document.getElementById('btn-process');
  const downloadBtn = document.getElementById('btn-download');
  const previewImg = document.getElementById('preview-img');
  const previewPlaceholder = document.getElementById('preview-placeholder');
  const statOriginal = document.getElementById('stat-original');
  const statOutput = document.getElementById('stat-output');
  const statDims = document.getElementById('stat-dims');

  let loadedImg = null;
  let originalFile = null;
  let currentBlob = null;
  let currentPreviewUrl = null;
  let rotation = 0;

  function syncDimensionsForImage(img) {
    if (!img || !keepAspectInput || !keepAspectInput.checked || !widthInput || !heightInput) {
      return;
    }
    const ratio = img.naturalHeight / Math.max(1, img.naturalWidth);
    if (activePreset.useOriginalDims) {
      if (unitInput) unitInput.value = 'px';
      widthInput.value = img.naturalWidth;
      heightInput.value = img.naturalHeight;
    } else {
      const wVal = Number(widthInput.value) || img.naturalWidth;
      heightInput.value = (unitInput && unitInput.value === 'px')
        ? Math.round(wVal * ratio)
        : Number((wVal * ratio).toFixed(2));
    }
  }

  function applyPresetToInputs(preset) {
    activePreset = preset;
    if (widthInput) widthInput.value = preset.width;
    if (heightInput) heightInput.value = preset.height;
    if (unitInput) unitInput.value = preset.unit || 'px';
    if (maxKbInput) maxKbInput.value = preset.maxKB || 50;
    if (minKbInput) minKbInput.value = preset.minKB || 0;
    if (formatInput && preset.mimeType) formatInput.value = preset.mimeType;
    if (keepAspectInput) keepAspectInput.checked = Boolean(preset.keepAspectRatio);
    if (sigEnhanceInput) sigEnhanceInput.checked = Boolean(preset.enhanceSignature);
    if (stampGroup) {
      stampGroup.style.display = preset.allowStamp === false ? 'none' : 'contents';
    }
    if (sigGroup) {
      sigGroup.style.display = preset.showSignatureControls ? 'contents' : 'none';
    }
    if (loadedImg) {
      syncDimensionsForImage(loadedImg);
    }
  }

  function renderPresetTabs() {
    if (!presetTabs || presets.length === 0) return;
    presetTabs.innerHTML = '';
    presets.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-btn' + (idx === 0 ? ' active' : '');
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        presetTabs.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        applyPresetToInputs(p);
        if (loadedImg) runProcess();
      });
      presetTabs.appendChild(btn);
    });
  }

  async function handleFile(file) {
    if (!file) return;
    try {
      const img = await Engine.loadImage(file);
      loadedImg = img;
      originalFile = file;
      rotation = 0;
      if (statOriginal) {
        statOriginal.textContent = `Original: ${Engine.formatBytes(file.size)} (${img.naturalWidth}×${img.naturalHeight}px)`;
      }
      syncDimensionsForImage(img);
      await runProcess();
    } catch (err) {
      window.showToast(err.message || 'Invalid image file.');
    }
  }

  async function runProcess() {
    if (!loadedImg) {
      window.showToast('Please select or drop an image first.');
      return;
    }

    if (processBtn) {
      processBtn.disabled = true;
      processBtn.textContent = 'Processing...';
    }

    try {
      const unit = unitInput ? unitInput.value : activePreset.unit || 'px';
      const dpi = activePreset.dpi || 200;
      const rawW = widthInput ? Number(widthInput.value) : activePreset.width;
      const rawH = heightInput ? Number(heightInput.value) : activePreset.height;
      const targetW = Engine.unitToPixels(rawW, unit, dpi);
      const targetH = Engine.unitToPixels(rawH, unit, dpi);

      let result;
      if (config.mode === 'passport-sheet') {
        const count = sheetCountInput ? Number(sheetCountInput.value) : 8;
        const sheetCanvas = Engine.buildPassportSheet(loadedImg, {
          count,
          photoWidthCm: rawW || 3.5,
          photoHeightCm: rawH || 4.5,
          stampName: stampNameInput ? stampNameInput.value : '',
          stampDate: stampDateInput ? stampDateInput.value : '',
        });
        result = await Engine.compressToTargetKB(sheetCanvas, {
          minKB: 50,
          maxKB: maxKbInput ? Number(maxKbInput.value) : 2000,
          mimeType: 'image/jpeg',
        });
      } else {
        const canvas = Engine.renderToCanvas(loadedImg, {
          width: targetW || loadedImg.naturalWidth,
          height: targetH || loadedImg.naturalHeight,
          fit: fitInput ? fitInput.value : 'cover',
          rotation,
          zoom: zoomInput ? Number(zoomInput.value) : 1,
          enhanceSignature: sigEnhanceInput ? sigEnhanceInput.checked : false,
          signatureThreshold: sigThresholdInput ? Number(sigThresholdInput.value) : 155,
          stampName: activePreset.allowStamp !== false && stampNameInput ? stampNameInput.value : '',
          stampDate: activePreset.allowStamp !== false && stampDateInput ? stampDateInput.value : '',
        });

        const minKB = minKbInput ? Number(minKbInput.value) : activePreset.minKB || 0;
        const maxKB = maxKbInput ? Number(maxKbInput.value) : activePreset.maxKB || 50;
        const mimeType = (formatInput && formatInput.value) || activePreset.mimeType || 'image/jpeg';

        result = await Engine.compressToTargetKB(canvas, {
          minKB,
          maxKB,
          mimeType,
          allowDownscaleIfTooLarge: Boolean(config.allowDownscaleIfTooLarge),
        });
      }

      currentBlob = result.blob;
      if (currentPreviewUrl) URL.revokeObjectURL(currentPreviewUrl);
      currentPreviewUrl = URL.createObjectURL(currentBlob);

      if (previewImg) {
        previewImg.src = currentPreviewUrl;
        previewImg.style.display = 'block';
      }
      if (previewPlaceholder) previewPlaceholder.style.display = 'none';
      if (statOutput) {
        statOutput.textContent = `Ready Size: ${Engine.formatBytes(currentBlob.size)}`;
        statOutput.classList.add('good');
      }
      if (statDims) {
        statDims.textContent = `Output: ${result.width}×${result.height} px`;
      }
      if (downloadBtn) downloadBtn.disabled = false;
    } catch (err) {
      window.showToast(err.message || 'Could not process image.');
    } finally {
      if (processBtn) {
        processBtn.disabled = false;
        processBtn.textContent = 'Apply & Resize';
      }
    }
  }

  // Event bindings
  if (dropzone && fileInput) {
    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFile(e.dataTransfer.files[0]);
      }
    });
    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files[0]) {
        handleFile(fileInput.files[0]);
      }
    });
  }

  if (rotateBtn) {
    rotateBtn.addEventListener('click', () => {
      if (!loadedImg) return;
      rotation = (rotation + 90) % 360;
      runProcess();
    });
  }

  if (processBtn) {
    processBtn.addEventListener('click', runProcess);
  }

  [fitInput, zoomInput, formatInput, keepAspectInput, sigEnhanceInput, sheetCountInput].forEach((el) => {
    if (el) {
      el.addEventListener('change', () => {
        if (el === keepAspectInput && loadedImg) {
          syncDimensionsForImage(loadedImg);
        }
        if (loadedImg) runProcess();
      });
    }
  });

  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
      if (!currentBlob) return;
      const prefix = activePreset.outputPrefix || 'resizescan-output';
      const extMap = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
      const ext = extMap[currentBlob.type] || 'jpg';
      const baseName = originalFile
        ? originalFile.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 24)
        : 'image';
      const a = document.createElement('a');
      const dlUrl = URL.createObjectURL(currentBlob);
      a.href = dlUrl;
      a.download = `${prefix}-${baseName}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
      window.showToast('Downloaded successfully!');
    });
  }

  renderPresetTabs();
  applyPresetToInputs(activePreset);
})();
