/**
 * FormReady Document Scanner -> PDF Controller
 * Supports multi-photo upload, mobile camera capture, live webcam snap,
 * CamScanner-style Magic/B&W filters, page rotation/reordering, and PDF export.
 */

(function () {
  'use strict';

  const ImgEngine = window.FormReadyImageEngine;
  const PdfEngine = window.FormReadyPdfEngine;
  const PerspectiveCrop = window.FormReadyPerspectiveCrop;
  if (!ImgEngine || !PdfEngine) return;

  const dropzone = document.getElementById('scan-dropzone');
  const fileInput = document.getElementById('scan-file-input');
  const cameraInput = document.getElementById('scan-camera-input');
  const mobileCamBtn = document.getElementById('btn-mobile-camera');
  const liveCamBtn = document.getElementById('btn-live-camera');
  const camBox = document.getElementById('live-cam-box');
  const camVideo = document.getElementById('live-cam-video');
  const camSnapBtn = document.getElementById('btn-cam-snap');
  const camCloseBtn = document.getElementById('btn-cam-close');

  const filterTabs = document.getElementById('scan-filter-tabs');
  const strengthInput = document.getElementById('scan-strength');
  const pageModeInput = document.getElementById('scan-page-mode');
  const targetKbInput = document.getElementById('scan-target-kb');

  const pageListEl = document.getElementById('scan-page-list');
  const previewBox = document.getElementById('scan-preview-box');
  const previewImg = document.getElementById('scan-preview-img');
  const previewPlaceholder = document.getElementById('scan-preview-placeholder');
  const cropBtn = document.getElementById('btn-scan-crop');
  const cropBox = document.getElementById('crop-box');
  const cropCanvas = document.getElementById('crop-canvas');
  const cropApplyBtn = document.getElementById('btn-crop-apply');
  const cropAutoBtn = document.getElementById('btn-crop-auto');
  const cropResetBtn = document.getElementById('btn-crop-reset');
  const cropCancelBtn = document.getElementById('btn-crop-cancel');
  const rotateBtn = document.getElementById('btn-scan-rotate');
  const buildPdfBtn = document.getElementById('btn-scan-pdf');
  const downloadPdfBtn = document.getElementById('btn-scan-download');
  const clearBtn = document.getElementById('btn-scan-clear');
  const statusEl = document.getElementById('scan-status');

  // pages: { id, name, origImg, img, cropCorners, rotation, scannedCanvas }
  let pages = [];
  let selectedIndex = -1;
  let activeFilter = 'magic';
  let generatedPdfBlob = null;
  let previewUrl = null;
  let camStream = null;
  let nextId = 1;
  let cropCorners = null;
  let activeHandleIdx = -1;

  function renderPageList() {
    if (!pageListEl) return;
    pageListEl.innerHTML = '';

    pages.forEach((p, idx) => {
      const li = document.createElement('li');
      li.className = 'file-item';
      if (idx === selectedIndex) {
        li.style.borderColor = 'var(--primary)';
        li.style.background = 'var(--primary-soft)';
      }

      const labelBtn = document.createElement('button');
      labelBtn.type = 'button';
      labelBtn.className = 'icon-btn';
      labelBtn.style.border = 'none';
      labelBtn.style.background = 'transparent';
      labelBtn.style.padding = '2px 4px';
      labelBtn.textContent = `Page ${idx + 1}: ${p.name}`;
      labelBtn.addEventListener('click', () => {
        closeCropMode();
        selectedIndex = idx;
        renderPageList();
        updateSelectedPreview();
      });

      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.gap = '6px';

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'icon-btn';
      upBtn.textContent = '↑';
      upBtn.title = 'Move Up';
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', () => {
        const tmp = pages[idx - 1];
        pages[idx - 1] = pages[idx];
        pages[idx] = tmp;
        if (selectedIndex === idx) selectedIndex = idx - 1;
        else if (selectedIndex === idx - 1) selectedIndex = idx;
        invalidatePdf();
        renderPageList();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn';
      delBtn.textContent = '✕';
      delBtn.title = 'Remove Page';
      delBtn.addEventListener('click', () => {
        closeCropMode();
        pages.splice(idx, 1);
        if (pages.length === 0) selectedIndex = -1;
        else if (selectedIndex >= pages.length) selectedIndex = pages.length - 1;
        invalidatePdf();
        renderPageList();
        updateSelectedPreview();
      });

      actions.appendChild(upBtn);
      actions.appendChild(delBtn);
      li.appendChild(labelBtn);
      li.appendChild(actions);
      pageListEl.appendChild(li);
    });

    const hasPages = pages.length > 0;
    if (buildPdfBtn) buildPdfBtn.disabled = !hasPages;
    if (downloadPdfBtn) downloadPdfBtn.disabled = !hasPages;
    if (clearBtn) clearBtn.disabled = !hasPages;
    if (rotateBtn) rotateBtn.disabled = !hasPages;
    if (cropBtn) cropBtn.disabled = !hasPages || !PerspectiveCrop;
  }

  function invalidatePdf() {
    generatedPdfBlob = null;
    if (downloadPdfBtn) downloadPdfBtn.disabled = pages.length === 0;
    if (statusEl) {
      statusEl.textContent = pages.length
        ? `${pages.length} page${pages.length > 1 ? 's' : ''} ready — click "Download Scanned PDF"`
        : 'Add photos or capture a document page to scan.';
    }
  }

  function processPageCanvas(page) {
    const strength = strengthInput ? Number(strengthInput.value) : 50;
    page.scannedCanvas = ImgEngine.applyScanFilter(page.img, {
      mode: activeFilter,
      rotation: page.rotation,
      strength,
      maxDim: 1600,
    });
    return page.scannedCanvas;
  }

  async function updateSelectedPreview() {
    if (selectedIndex < 0 || !pages[selectedIndex]) {
      if (previewImg) previewImg.style.display = 'none';
      if (previewPlaceholder) previewPlaceholder.style.display = 'inline';
      return;
    }

    const page = pages[selectedIndex];
    const canvas = processPageCanvas(page);
    const blob = await ImgEngine.canvasToBlob(canvas, 'image/jpeg', 0.86);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(blob);

    if (previewImg) {
      previewImg.src = previewUrl;
      previewImg.style.display = 'block';
    }
    if (previewPlaceholder) previewPlaceholder.style.display = 'none';
  }

  async function addImageFiles(fileList) {
    const files = Array.from(fileList || []);
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const img = await ImgEngine.loadImage(file);
        pages.push({
          id: nextId++,
          name: file.name.slice(0, 22),
          origImg: img,
          img,
          cropCorners: null,
          rotation: 0,
          scannedCanvas: null,
        });
      } catch (e) {
        window.showToast(`Could not load ${file.name}.`);
      }
    }
    if (pages.length > 0 && selectedIndex === -1) {
      selectedIndex = 0;
    } else if (pages.length > 0) {
      selectedIndex = pages.length - 1;
    }
    invalidatePdf();
    renderPageList();
    await updateSelectedPreview();
  }

  function stopCamera() {
    if (camStream) {
      camStream.getTracks().forEach((t) => {
        t.enabled = false;
        t.stop();
      });
      camStream = null;
    }
    if (camVideo) {
      camVideo.pause();
      camVideo.srcObject = null;
    }
    if (camBox) camBox.style.display = 'none';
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
      addImageFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener('change', () => {
      addImageFiles(fileInput.files);
      fileInput.value = '';
    });
  }

  if (mobileCamBtn && cameraInput) {
    mobileCamBtn.addEventListener('click', () => cameraInput.click());
    cameraInput.addEventListener('change', () => {
      addImageFiles(cameraInput.files);
      cameraInput.value = '';
    });
  }

  if (liveCamBtn && camBox && camVideo) {
    liveCamBtn.addEventListener('click', async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        window.showToast('Live camera not supported in this browser. Use Upload / Mobile Camera instead.');
        return;
      }
      stopCamera();
      try {
        camStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        camVideo.srcObject = camStream;
        camBox.style.display = 'block';
      } catch (err) {
        window.showToast('Camera permission denied or unavailable. Use Upload Photo instead.');
      }
    });
  }

  if (camCloseBtn) {
    camCloseBtn.addEventListener('click', stopCamera);
  }

  if (camSnapBtn && camVideo) {
    camSnapBtn.addEventListener('click', async () => {
      if (!camStream || !camVideo.videoWidth) return;
      const snapCanvas = document.createElement('canvas');
      snapCanvas.width = camVideo.videoWidth;
      snapCanvas.height = camVideo.videoHeight;
      snapCanvas.getContext('2d').drawImage(camVideo, 0, 0);
      // Stop webcam immediately after capture so camera LED turns off right away
      stopCamera();
      const blob = await ImgEngine.canvasToBlob(snapCanvas, 'image/jpeg', 0.94);
      const file = new File([blob], `camera-scan-${nextId}.jpg`, { type: 'image/jpeg' });
      await addImageFiles([file]);
      window.showToast('Page captured and camera closed!');
    });
  }

  if (filterTabs) {
    filterTabs.querySelectorAll('[data-scan-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterTabs.querySelectorAll('[data-scan-filter]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeFilter = btn.dataset.scanFilter || 'magic';
        invalidatePdf();
        updateSelectedPreview();
      });
    });
  }

  if (strengthInput) {
    strengthInput.addEventListener('change', () => {
      invalidatePdf();
      updateSelectedPreview();
    });
  }

  if (rotateBtn) {
    rotateBtn.addEventListener('click', () => {
      if (selectedIndex < 0 || !pages[selectedIndex]) return;
      pages[selectedIndex].rotation = (pages[selectedIndex].rotation + 90) % 360;
      invalidatePdf();
      updateSelectedPreview();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      closeCropMode();
      pages = [];
      selectedIndex = -1;
      invalidatePdf();
      renderPageList();
      updateSelectedPreview();
    });
  }

  async function ensureScannedPdf() {
    if (generatedPdfBlob) return generatedPdfBlob;
    if (pages.length === 0) return null;
    const scannedCanvases = pages.map((p) => processPageCanvas(p));
    const pageMode = pageModeInput ? pageModeInput.value : 'a4';
    const targetMaxKB = targetKbInput ? Number(targetKbInput.value) : 0;
    const pdfBlob = await PdfEngine.imagesToPdf(scannedCanvases, { pageMode, targetMaxKB });
    generatedPdfBlob = pdfBlob;
    if (statusEl) {
      statusEl.textContent = `Scanned PDF Ready! (${pages.length} page${pages.length > 1 ? 's' : ''} • ${ImgEngine.formatBytes(pdfBlob.size)})`;
    }
    return pdfBlob;
  }

  if (buildPdfBtn) {
    buildPdfBtn.addEventListener('click', async () => {
      if (pages.length === 0) return;
      buildPdfBtn.disabled = true;
      buildPdfBtn.textContent = 'Scanning & Building PDF...';
      try {
        generatedPdfBlob = null;
        await ensureScannedPdf();
        window.showToast('Scanned PDF created securely!');
      } catch (err) {
        window.showToast(err.message || 'Could not build scanned PDF.');
      } finally {
        buildPdfBtn.disabled = false;
        buildPdfBtn.textContent = 'Create Scanned PDF';
      }
    });
  }

  if (downloadPdfBtn) {
    downloadPdfBtn.addEventListener('click', async () => {
      if (pages.length === 0) return;
      downloadPdfBtn.disabled = true;
      try {
        const blob = await ensureScannedPdf();
        if (!blob) return;
        const a = document.createElement('a');
        const url = URL.createObjectURL(blob);
        a.href = url;
        a.download = 'resizescan-scanned-document.pdf';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        window.showToast('Scanned PDF downloaded!');
      } catch (err) {
        window.showToast(err.message || 'Could not download PDF.');
      } finally {
        downloadPdfBtn.disabled = pages.length === 0;
      }
    });
  }

  function closeCropMode() {
    activeHandleIdx = -1;
    if (cropBox) cropBox.style.display = 'none';
    if (previewBox) previewBox.style.display = 'flex';
  }

  function drawCropOverlay() {
    if (!cropCanvas || selectedIndex < 0 || !pages[selectedIndex] || !cropCorners) return;
    const orig = pages[selectedIndex].origImg;
    const ctx = cropCanvas.getContext('2d');
    const w = cropCanvas.width;
    const h = cropCanvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(orig, 0, 0, w, h);

    const pts = cropCorners.map((p) => ({ x: p.x * w, y: p.y * h }));

    // Darken outside polygon
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[3].x, pts[3].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.closePath();
    ctx.fill('evenodd');
    ctx.restore();

    // Polygon border
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(2, w / 220);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    pts.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.stroke();

    // Corner handles
    const radius = Math.max(9, Math.round(w / 42));
    pts.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = i === activeHandleIdx ? '#f59e0b' : '#2563eb';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    });
    ctx.restore();
  }

  function openCropMode() {
    if (!PerspectiveCrop || !cropBox || !cropCanvas || selectedIndex < 0 || !pages[selectedIndex]) return;
    const page = pages[selectedIndex];
    const orig = page.origImg;
    const maxW = 540;
    const scale = Math.min(1, maxW / orig.width);
    cropCanvas.width = Math.max(120, Math.round(orig.width * scale));
    cropCanvas.height = Math.max(120, Math.round(orig.height * scale));

    cropCorners = page.cropCorners
      ? page.cropCorners.map((p) => ({ x: p.x, y: p.y }))
      : PerspectiveCrop.detectDocumentCorners(orig);

    if (previewBox) previewBox.style.display = 'none';
    cropBox.style.display = 'block';
    drawCropOverlay();
  }

  function getCanvasNormPoint(e) {
    const rect = cropCanvas.getBoundingClientRect();
    const x = Math.min(0.99, Math.max(0.01, (e.clientX - rect.left) / rect.width));
    const y = Math.min(0.99, Math.max(0.01, (e.clientY - rect.top) / rect.height));
    return { x, y };
  }

  if (cropCanvas) {
    cropCanvas.addEventListener('pointerdown', (e) => {
      if (!cropCorners) return;
      const pt = getCanvasNormPoint(e);
      let bestIdx = -1;
      let bestDist = 0.09; // generous touch/mouse hit radius
      cropCorners.forEach((c, idx) => {
        const d = Math.hypot(c.x - pt.x, c.y - pt.y);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      if (bestIdx !== -1) {
        activeHandleIdx = bestIdx;
        cropCanvas.setPointerCapture(e.pointerId);
        drawCropOverlay();
      }
    });

    cropCanvas.addEventListener('pointermove', (e) => {
      if (activeHandleIdx === -1 || !cropCorners) return;
      cropCorners[activeHandleIdx] = getCanvasNormPoint(e);
      drawCropOverlay();
    });

    const endDrag = (e) => {
      if (activeHandleIdx === -1) return;
      activeHandleIdx = -1;
      if (e.pointerId !== undefined && cropCanvas.hasPointerCapture(e.pointerId)) {
        cropCanvas.releasePointerCapture(e.pointerId);
      }
      drawCropOverlay();
    };
    cropCanvas.addEventListener('pointerup', endDrag);
    cropCanvas.addEventListener('pointercancel', endDrag);
  }

  if (cropBtn) cropBtn.addEventListener('click', openCropMode);
  if (cropCancelBtn) cropCancelBtn.addEventListener('click', closeCropMode);

  if (cropAutoBtn) {
    cropAutoBtn.addEventListener('click', () => {
      if (!PerspectiveCrop || selectedIndex < 0 || !pages[selectedIndex]) return;
      cropCorners = PerspectiveCrop.detectDocumentCorners(pages[selectedIndex].origImg);
      drawCropOverlay();
      window.showToast('Document edges auto-detected!');
    });
  }

  if (cropResetBtn) {
    cropResetBtn.addEventListener('click', async () => {
      if (selectedIndex < 0 || !pages[selectedIndex]) return;
      const page = pages[selectedIndex];
      cropCorners = [
        { x: 0.0, y: 0.0 },
        { x: 1.0, y: 0.0 },
        { x: 1.0, y: 1.0 },
        { x: 0.0, y: 1.0 },
      ];
      page.cropCorners = null;
      page.img = page.origImg;
      drawCropOverlay();
      invalidatePdf();
      await updateSelectedPreview();
      window.showToast('Reset to full original image.');
    });
  }

  if (cropApplyBtn) {
    cropApplyBtn.addEventListener('click', async () => {
      if (!PerspectiveCrop || selectedIndex < 0 || !pages[selectedIndex] || !cropCorners) return;
      const page = pages[selectedIndex];
      cropApplyBtn.disabled = true;
      cropApplyBtn.textContent = 'Straightening...';
      try {
        const warped = PerspectiveCrop.warpPerspective(page.origImg, cropCorners, 1600);
        page.cropCorners = cropCorners.map((p) => ({ x: p.x, y: p.y }));
        page.img = warped;
        page.rotation = 0;
        closeCropMode();
        invalidatePdf();
        await updateSelectedPreview();
        window.showToast('Page cropped & straightened!');
      } catch (err) {
        window.showToast('Could not crop page. Try adjusting corners.');
      } finally {
        cropApplyBtn.disabled = false;
        cropApplyBtn.textContent = '✓ Apply Crop';
      }
    });
  }

  window.addEventListener('pagehide', stopCamera);
  window.addEventListener('beforeunload', stopCamera);
  renderPageList();
})();
