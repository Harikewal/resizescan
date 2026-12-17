/**
 * FormReady Image-to-PDF Tool UI Controller
 */

(function () {
  'use strict';

  const ImgEngine = window.FormReadyImageEngine;
  const PdfEngine = window.FormReadyPdfEngine;
  if (!ImgEngine || !PdfEngine) return;

  const dropzone = document.getElementById('pdf-dropzone');
  const fileInput = document.getElementById('pdf-file-input');
  const fileListEl = document.getElementById('pdf-file-list');
  const pageModeInput = document.getElementById('pdf-page-mode');
  const targetKbInput = document.getElementById('pdf-target-kb');
  const orientationInput = document.getElementById('pdf-orientation');
  const marginInput = document.getElementById('pdf-margin');
  const buildBtn = document.getElementById('btn-build-pdf');
  const clearBtn = document.getElementById('btn-clear-pdf');
  const downloadBtn = document.getElementById('btn-download-pdf');
  const statusEl = document.getElementById('pdf-status');
  const sizeBadge = document.getElementById('pdf-size-badge');

  let items = []; // { file, img }
  let generatedPdfBlob = null;

    function renderList() {
    if (!fileListEl) return;
    fileListEl.innerHTML = '';
    fileListEl.style.display = 'grid';
    fileListEl.style.gridTemplateColumns = 'repeat(auto-fill, minmax(150px, 1fr))';
    fileListEl.style.gap = '12px';

    items.forEach((entry, idx) => {
      const li = document.createElement('li');
      li.className = 'file-item';
      li.style.cssText = 'flex-direction:column;align-items:center;text-align:center;padding:10px;gap:8px;';

      const thumbWrap = document.createElement('div');
      thumbWrap.style.cssText = 'width:100%;height:110px;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:8px;background:var(--bg);';
      const thumb = document.createElement('img');
      thumb.src = entry.previewUrl;
      thumb.alt = entry.file.name;
      thumb.style.cssText = `max-width:100%;max-height:100%;object-fit:contain;transform:rotate(${entry.rotation}deg);transition:transform 0.2s;`;
      thumbWrap.appendChild(thumb);

      const nameSpan = document.createElement('span');
      nameSpan.style.cssText = 'font-size:0.78rem;word-break:break-word;';
      nameSpan.textContent = `Page ${idx + 1} • ${ImgEngine.formatBytes(entry.file.size)}`;

      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;justify-content:center;';

      const rotBtn = document.createElement('button');
      rotBtn.type = 'button';
      rotBtn.className = 'icon-btn';
      rotBtn.textContent = '↻';
      rotBtn.title = 'Rotate 90°';
      rotBtn.addEventListener('click', () => {
        entry.rotation = (entry.rotation + 90) % 360;
        generatedPdfBlob = null;
        if (downloadBtn) downloadBtn.disabled = true;
        renderList();
      });

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'icon-btn';
      upBtn.textContent = '←';
      upBtn.title = 'Move Left / Up';
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', () => {
        [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
        renderList();
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'icon-btn';
      downBtn.textContent = '→';
      downBtn.title = 'Move Right / Down';
      downBtn.disabled = idx === items.length - 1;
      downBtn.addEventListener('click', () => {
        [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
        renderList();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn';
      delBtn.textContent = '✕';
      delBtn.title = 'Remove';
      delBtn.addEventListener('click', () => {
        if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
        items.splice(idx, 1);
        generatedPdfBlob = null;
        if (downloadBtn) downloadBtn.disabled = true;
        renderList();
      });

      actions.append(rotBtn, upBtn, downBtn, delBtn);
      li.append(thumbWrap, nameSpan, actions);
      fileListEl.appendChild(li);
    });

    if (buildBtn) buildBtn.disabled = items.length === 0;
    if (clearBtn) clearBtn.disabled = items.length === 0;
  }

  async function addFiles(fileList) {
    const files = Array.from(fileList || []);
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const img = await ImgEngine.loadImage(file);
        items.push({ file, img, previewUrl: URL.createObjectURL(file), rotation: 0 });
      } catch (e) {
        window.showToast(`Skipped ${file.name}: unreadable image.`);
      }
    }
    generatedPdfBlob = null;
    if (downloadBtn) downloadBtn.disabled = true;
    renderList();
  }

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
      addFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener('change', () => {
      addFiles(fileInput.files);
      fileInput.value = '';
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      items.forEach((x) => { if (x.previewUrl) URL.revokeObjectURL(x.previewUrl); });
      items = [];
      generatedPdfBlob = null;
      if (downloadBtn) downloadBtn.disabled = true;
      if (statusEl) statusEl.textContent = 'Add one or more JPG/PNG images to create a PDF.';
      if (sizeBadge) sizeBadge.style.display = 'none';
      renderList();
    });
  }

  if (buildBtn) {
    buildBtn.addEventListener('click', async () => {
      if (items.length === 0) return;
      buildBtn.disabled = true;
      buildBtn.textContent = 'Creating PDF...';
      try {
        const pageMode = pageModeInput ? pageModeInput.value : 'a4';
        const orientation = orientationInput ? orientationInput.value : 'auto';
        const margin = marginInput ? marginInput.value : 'small';
        const targetMaxKB = targetKbInput ? Number(targetKbInput.value) : 0;
        const blob = await PdfEngine.imagesToPdf(items, {
          pageMode,
          orientation,
          margin,
          targetMaxKB,
        });
        generatedPdfBlob = blob;
        if (downloadBtn) downloadBtn.disabled = false;
        if (statusEl) {
          statusEl.textContent = `PDF Ready! (${items.length} page${items.length > 1 ? 's' : ''})`;
        }
        if (sizeBadge) {
          sizeBadge.style.display = 'inline-block';
          sizeBadge.textContent = `PDF Size: ${ImgEngine.formatBytes(blob.size)}`;
        }
        window.showToast('PDF generated securely in your browser!');
      } catch (err) {
        window.showToast(err.message || 'Could not generate PDF.');
      } finally {
        buildBtn.disabled = false;
        buildBtn.textContent = 'Create PDF';
      }
    });
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
      if (!generatedPdfBlob) return;
      const a = document.createElement('a');
      const url = URL.createObjectURL(generatedPdfBlob);
      a.href = url;
      a.download = 'resizescan-document.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    });
  }

  renderList();
})();
