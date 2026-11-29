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
    items.forEach((entry, idx) => {
      const li = document.createElement('li');
      li.className = 'file-item';

      const nameSpan = document.createElement('span');
      nameSpan.textContent = `${idx + 1}. ${entry.file.name} (${ImgEngine.formatBytes(entry.file.size)})`;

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
        const tmp = items[idx - 1];
        items[idx - 1] = items[idx];
        items[idx] = tmp;
        renderList();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn';
      delBtn.textContent = '✕';
      delBtn.title = 'Remove';
      delBtn.addEventListener('click', () => {
        items.splice(idx, 1);
        renderList();
      });

      actions.appendChild(upBtn);
      actions.appendChild(delBtn);
      li.appendChild(nameSpan);
      li.appendChild(actions);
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
        items.push({ file, img });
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
        const targetMaxKB = targetKbInput ? Number(targetKbInput.value) : 0;
        const blob = await PdfEngine.imagesToPdf(
          items.map((x) => x.img),
          { pageMode, targetMaxKB }
        );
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
