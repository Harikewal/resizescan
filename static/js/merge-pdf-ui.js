/**
 * ResizeScan Client-Side PDF Merger Controller (powered by self-hosted pdf-lib)
 * Features: Multi-PDF upload, Reorder (Up/Down), Per-file Page Ranges (e.g. "1-3, 5"),
 * Rotation (0/90/180/270), Metadata Privacy Strip, and Zero Server Uploads.
 */
(function () {
  'use strict';

  const dropzone = document.getElementById('merge-dropzone');
  const fileInput = document.getElementById('merge-file-input');
  const fileListEl = document.getElementById('merge-file-list');
  const filenameInput = document.getElementById('merge-filename');
  const stripMetaCheck = document.getElementById('merge-strip-meta');
  const buildBtn = document.getElementById('btn-merge-build');
  const clearBtn = document.getElementById('btn-merge-clear');
  const downloadBtn = document.getElementById('btn-merge-download');
  const statusEl = document.getElementById('merge-status');
  const sizeBadge = document.getElementById('merge-size-badge');

  // pdfItems: [{ id, name, size, doc, pageCount, range, rotation }]
  let pdfItems = [];
  let mergedBlob = null;
  let nextId = 1;

  function formatSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  /**
   * Parse human page ranges like "All", "1-3, 5" into 0-based page indices.
   */
  function parsePageRanges(rangeStr, maxPages) {
    const raw = (rangeStr || '').trim().toLowerCase();
    if (!raw || raw === 'all') {
      return Array.from({ length: maxPages }, (_, i) => i);
    }

    const indices = [];
    const parts = raw.split(',');
    for (const part of parts) {
      const token = part.trim();
      if (!token) continue;
      if (token.includes('-')) {
        const bounds = token.split('-').map((n) => parseInt(n.trim(), 10));
        if (bounds.length === 2 && Number.isFinite(bounds[0]) && Number.isFinite(bounds[1])) {
          const start = Math.max(1, bounds[0]);
          const end = Math.min(maxPages, bounds[1]);
          if (start <= end) {
            for (let p = start; p <= end; p++) indices.push(p - 1);
          }
        }
      } else {
        const single = parseInt(token, 10);
        if (Number.isFinite(single) && single >= 1 && single <= maxPages) {
          indices.push(single - 1);
        }
      }
    }
    return indices;
  }

  function invalidateMerged() {
    mergedBlob = null;
    if (downloadBtn) downloadBtn.disabled = true;
    if (sizeBadge) sizeBadge.style.display = 'none';
    if (statusEl) {
      const totalPages = pdfItems.reduce((sum, it) => sum + parsePageRanges(it.range, it.pageCount).length, 0);
      statusEl.textContent = pdfItems.length
        ? `${pdfItems.length} PDF${pdfItems.length > 1 ? 's' : ''} ready (${totalPages} pages selected) — click "Merge PDFs"`
        : 'Add PDF files on the left to combine them into one PDF.';
    }
  }

  function renderFileList() {
    if (!fileListEl) return;
    fileListEl.innerHTML = '';

    pdfItems.forEach((item, idx) => {
      const li = document.createElement('li');
      li.className = 'file-item';
      li.style.flexWrap = 'wrap';
      li.style.gap = '8px';

      const info = document.createElement('div');
      info.style.flex = '1 1 180px';
      info.style.minWidth = '0';
      const title = document.createElement('strong');
      title.style.display = 'block';
      title.style.fontSize = '0.88rem';
      title.style.overflow = 'hidden';
      title.style.textOverflow = 'ellipsis';
      title.style.whiteSpace = 'nowrap';
      title.textContent = `${idx + 1}. ${item.name}`;

      const meta = document.createElement('span');
      meta.style.fontSize = '0.78rem';
      meta.style.color = 'var(--text-muted)';
      meta.textContent = `${item.pageCount} page${item.pageCount > 1 ? 's' : ''} • ${formatSize(item.size)}${item.rotation ? ` • ↻ ${item.rotation}°` : ''}`;
      info.append(title, meta);

      const controls = document.createElement('div');
      controls.style.display = 'flex';
      controls.style.alignItems = 'center';
      controls.style.gap = '5px';
      controls.style.flexWrap = 'wrap';

      const rangeInput = document.createElement('input');
      rangeInput.type = 'text';
      rangeInput.value = item.range;
      rangeInput.title = 'Page range (e.g. All or 1-3, 5)';
      rangeInput.placeholder = 'All or 1-3';
      rangeInput.setAttribute('aria-label', `Page range for ${item.name}`);
      rangeInput.style.width = '82px';
      rangeInput.style.padding = '4px 7px';
      rangeInput.style.fontSize = '0.8rem';
      rangeInput.style.borderRadius = '6px';
      rangeInput.style.border = '1px solid var(--border)';
      rangeInput.style.background = 'var(--surface)';
      rangeInput.style.color = 'var(--text)';
      rangeInput.addEventListener('input', () => {
        item.range = rangeInput.value;
        invalidateMerged();
      });

      const rotBtn = document.createElement('button');
      rotBtn.type = 'button';
      rotBtn.className = 'icon-btn';
      rotBtn.textContent = '↻';
      rotBtn.title = 'Rotate all pages 90°';
      rotBtn.addEventListener('click', () => {
        item.rotation = (item.rotation + 90) % 360;
        invalidateMerged();
        renderFileList();
      });

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'icon-btn';
      upBtn.textContent = '↑';
      upBtn.title = 'Move Up';
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', () => {
        const tmp = pdfItems[idx - 1];
        pdfItems[idx - 1] = pdfItems[idx];
        pdfItems[idx] = tmp;
        invalidateMerged();
        renderFileList();
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'icon-btn';
      downBtn.textContent = '↓';
      downBtn.title = 'Move Down';
      downBtn.disabled = idx === pdfItems.length - 1;
      downBtn.addEventListener('click', () => {
        const tmp = pdfItems[idx + 1];
        pdfItems[idx + 1] = pdfItems[idx];
        pdfItems[idx] = tmp;
        invalidateMerged();
        renderFileList();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn';
      delBtn.textContent = '✕';
      delBtn.title = 'Remove PDF';
      delBtn.addEventListener('click', () => {
        pdfItems.splice(idx, 1);
        invalidateMerged();
        renderFileList();
      });

      controls.append(rangeInput, rotBtn, upBtn, downBtn, delBtn);
      li.append(info, controls);
      fileListEl.appendChild(li);
    });

    const hasFiles = pdfItems.length > 0;
    if (buildBtn) buildBtn.disabled = !hasFiles;
    if (clearBtn) clearBtn.disabled = !hasFiles;
  }

  async function addPdfFiles(fileList) {
    if (!window.PDFLib) {
      if (window.showToast) window.showToast('PDF engine is still loading, please wait a second.');
      return;
    }
    const files = Array.from(fileList || []);
    for (const file of files) {
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        if (window.showToast) window.showToast(`Skipped ${file.name} (not a PDF).`);
        continue;
      }
      try {
        const bytes = await file.arrayBuffer();
        const doc = await window.PDFLib.PDFDocument.load(bytes);
        pdfItems.push({
          id: nextId++,
          name: file.name,
          size: file.size,
          doc,
          pageCount: doc.getPageCount(),
          range: 'All',
          rotation: 0,
        });
      } catch (err) {
        if (window.showToast) {
          window.showToast(`Could not load ${file.name} (it may be password-protected or corrupted).`);
        }
      }
    }
    invalidateMerged();
    renderFileList();
  }

  async function mergePdfs() {
    if (!window.PDFLib || pdfItems.length === 0) return;
    if (buildBtn) {
      buildBtn.disabled = true;
      buildBtn.textContent = 'Merging PDFs...';
    }

    try {
      const merged = await window.PDFLib.PDFDocument.create();
      let totalCopied = 0;

      for (const item of pdfItems) {
        const indices = parsePageRanges(item.range, item.pageCount);
        if (!indices.length) continue;
        const copiedPages = await merged.copyPages(item.doc, indices);
        copiedPages.forEach((page) => {
          if (item.rotation) {
            const cur = page.getRotation().angle;
            page.setRotation(window.PDFLib.degrees((cur + item.rotation) % 360));
          }
          merged.addPage(page);
          totalCopied++;
        });
      }

      if (totalCopied === 0) {
        if (window.showToast) window.showToast('No valid pages selected in page ranges.');
        return;
      }

      if (stripMetaCheck && stripMetaCheck.checked) {
        merged.setTitle('');
        merged.setAuthor('');
        merged.setSubject('');
        merged.setCreator('ResizeScan');
        merged.setProducer('ResizeScan');
      }

      const outBytes = await merged.save({ useObjectStreams: true });
      mergedBlob = new Blob([outBytes], { type: 'application/pdf' });

      if (statusEl) {
        statusEl.textContent = `Merged PDF Ready! (${totalCopied} page${totalCopied > 1 ? 's' : ''})`;
      }
      if (sizeBadge) {
        sizeBadge.textContent = `Final Size: ${formatSize(mergedBlob.size)}`;
        sizeBadge.style.display = 'inline-block';
      }
      if (downloadBtn) downloadBtn.disabled = false;
      if (window.showToast) window.showToast('PDFs merged securely in browser!');
    } catch (err) {
      if (window.showToast) window.showToast('Could not merge PDFs. Please check files and ranges.');
    } finally {
      if (buildBtn) {
        buildBtn.disabled = pdfItems.length === 0;
        buildBtn.textContent = 'Merge PDFs';
      }
    }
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
      addPdfFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener('change', () => {
      addPdfFiles(fileInput.files);
      fileInput.value = '';
    });
  }

  if (buildBtn) buildBtn.addEventListener('click', mergePdfs);

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      pdfItems = [];
      invalidateMerged();
      renderFileList();
    });
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
      if (!mergedBlob) return;
      let outName = (filenameInput ? filenameInput.value : '').trim() || 'resizescan-merged.pdf';
      if (!outName.toLowerCase().endsWith('.pdf')) outName += '.pdf';
      const a = document.createElement('a');
      const url = URL.createObjectURL(mergedBlob);
      a.href = url;
      a.download = outName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      if (window.showToast) window.showToast('Merged PDF downloaded!');
    });
  }
})();
