/**
 * FormReady Pure PDF-1.4 Engine
 * Converts one or multiple images (JPG/PNG/WebP) into a clean, valid PDF
 * completely inside the browser, with optional target KB size limit.
 * Zero external libraries. Zero server uploads.
 */

(function (global) {
  'use strict';

  const PdfEngine = {};
  const encoder = new TextEncoder();

  function pad10(num) {
    return String(num).padStart(10, '0');
  }

  /**
   * Render an HTMLImageElement to a clean baseline RGB JPEG Uint8Array
   * (automatically normalizes EXIF orientation and strips GPS metadata).
   */
  async function imageToCleanJpegBytes(img, maxDim, quality) {
    let targetW = img.naturalWidth || img.width;
    let targetH = img.naturalHeight || img.height;

    if (maxDim && Math.max(targetW, targetH) > maxDim) {
      const ratio = maxDim / Math.max(targetW, targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode image for PDF.'))),
        'image/jpeg',
        quality
      );
    });

    const buffer = await blob.arrayBuffer();
    return {
      bytes: new Uint8Array(buffer),
      width: targetW,
      height: targetH,
    };
  }

  /**
   * Assemble a spec-compliant PDF 1.4 Blob from prepared JPEG pages.
   */
  function buildPdfFromJpegs(preparedPages, pageMode = 'a4') {
    const chunks = [];
    let byteOffset = 0;
    const offsets = [0]; // index 0 unused (object 0)

    function pushAscii(str) {
      const bytes = encoder.encode(str);
      chunks.push(bytes);
      byteOffset += bytes.length;
    }

    function pushBytes(u8) {
      chunks.push(u8);
      byteOffset += u8.length;
    }

    // Header
    pushAscii('%PDF-1.4\n');

    const pageCount = preparedPages.length;
    const pageObjIds = [];
    // Objects: 1 = Catalog, 2 = Pages, then 3 objects per page (Page, Image XObject, Content stream)
    for (let i = 0; i < pageCount; i++) {
      pageObjIds.push(3 + i * 3);
    }

    // 1: Catalog
    offsets[1] = byteOffset;
    pushAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    // 2: Pages
    offsets[2] = byteOffset;
    const kidsRef = pageObjIds.map((id) => `${id} 0 R`).join(' ');
    pushAscii(`2 0 obj\n<< /Type /Pages /Kids [${kidsRef}] /Count ${pageCount} >>\nendobj\n`);

    // Page objects
    for (let i = 0; i < pageCount; i++) {
      const pageId = 3 + i * 3;
      const imgId = pageId + 1;
      const contentId = pageId + 2;
      const item = preparedPages[i];

      let mediaW, mediaH, drawW, drawH, drawX, drawY;
      if (pageMode === 'fit') {
        mediaW = item.width;
        mediaH = item.height;
        drawW = item.width;
        drawH = item.height;
        drawX = 0;
        drawY = 0;
      } else {
        // Standard A4 portrait or landscape based on image aspect ratio
        const isLandscape = item.width > item.height;
        mediaW = isLandscape ? 841.89 : 595.28;
        mediaH = isLandscape ? 595.28 : 841.89;
        const margin = 24;
        const availW = mediaW - margin * 2;
        const availH = mediaH - margin * 2;
        const scale = Math.min(availW / item.width, availH / item.height);
        drawW = item.width * scale;
        drawH = item.height * scale;
        drawX = (mediaW - drawW) / 2;
        drawY = (mediaH - drawH) / 2;
      }

      // Page object
      offsets[pageId] = byteOffset;
      pushAscii(
        `${pageId} 0 obj\n` +
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${mediaW.toFixed(2)} ${mediaH.toFixed(2)}] ` +
          `/Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\n` +
          `endobj\n`
      );

      // Image XObject
      offsets[imgId] = byteOffset;
      pushAscii(
        `${imgId} 0 obj\n` +
          `<< /Type /XObject /Subtype /Image /Width ${item.width} /Height ${item.height} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${item.bytes.length} >>\n` +
          `stream\n`
      );
      pushBytes(item.bytes);
      pushAscii('\nendstream\nendobj\n');

      // Content stream
      const contentStream =
        `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${drawX.toFixed(2)} ${drawY.toFixed(2)} cm\n/Im0 Do\nQ\n`;
      offsets[contentId] = byteOffset;
      pushAscii(
        `${contentId} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
      );
    }

    // XRef table
    const totalObjs = 2 + pageCount * 3;
    const xrefOffset = byteOffset;
    pushAscii(`xref\n0 ${totalObjs + 1}\n`);
    pushAscii('0000000000 65535 f \n');
    for (let id = 1; id <= totalObjs; id++) {
      pushAscii(`${pad10(offsets[id])} 00000 n \n`);
    }

    // Trailer
    pushAscii(
      `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
    );

    return new Blob(chunks, { type: 'application/pdf' });
  }

  /**
   * Convert an array of HTMLImageElements into a PDF Blob,
   * optionally compressing under targetMaxKB.
   */
  PdfEngine.imagesToPdf = async function (images, options = {}) {
    const {
      pageMode = 'a4', // 'a4' | 'fit'
      targetMaxKB = 0, // 0 = high quality (no strict KB cap)
    } = options;

    if (!Array.isArray(images) || images.length === 0) {
      throw new Error('Please add at least one image.');
    }

    if (!targetMaxKB || targetMaxKB <= 0) {
      const pages = await Promise.all(
        images.map((img) => imageToCleanJpegBytes(img, 1800, 0.88))
      );
      return buildPdfFromJpegs(pages, pageMode);
    }

    const maxBytes = targetMaxKB * 1024;
    // Try progressive quality and resolution steps until PDF fits under targetMaxKB
    const presets = [
      { maxDim: 1600, quality: 0.82 },
      { maxDim: 1400, quality: 0.68 },
      { maxDim: 1200, quality: 0.52 },
      { maxDim: 1000, quality: 0.38 },
      { maxDim: 850, quality: 0.28 },
      { maxDim: 700, quality: 0.20 },
      { maxDim: 550, quality: 0.14 },
    ];

    let smallestBlob = null;
    for (const preset of presets) {
      const pages = await Promise.all(
        images.map((img) => imageToCleanJpegBytes(img, preset.maxDim, preset.quality))
      );
      const pdfBlob = buildPdfFromJpegs(pages, pageMode);
      smallestBlob = pdfBlob;
      if (pdfBlob.size <= maxBytes) {
        return pdfBlob;
      }
    }

    return smallestBlob;
  };

  global.FormReadyPdfEngine = PdfEngine;
})(window);
