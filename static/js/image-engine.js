/**
 * FormReady Image Processing Engine
 * 100% client-side HTML5 Canvas image resizing, exact-KB compression,
 * Name+Date stamp rendering, signature cleaning, and A4 passport sheet layout.
 * Zero server uploads. Zero external dependencies.
 */

(function (global) {
  'use strict';

  const ImageEngine = {};

  /**
   * Load a File or Blob safely into an HTMLImageElement.
   * Revokes object URL automatically after load/error to prevent memory leaks.
   */
  ImageEngine.loadImage = function (file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('Please select a valid image file (JPG, PNG, or WebP).'));
        return;
      }
      if (file.size > 25 * 1024 * 1024) {
        reject(new Error('Image file is too large (max 25 MB allowed).'));
        return;
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Could not read image. Try another JPG or PNG file.'));
      };
      img.src = url;
    });
  };

  /**
   * Convert physical units (cm / mm / inch) to pixels at a given DPI.
   */
  ImageEngine.unitToPixels = function (value, unit, dpi = 200) {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return 0;
    if (unit === 'px') return Math.round(num);
    if (unit === 'cm') return Math.round((num * dpi) / 2.54);
    if (unit === 'mm') return Math.round((num * dpi) / 25.4);
    if (unit === 'in') return Math.round(num * dpi);
    return Math.round(num);
  };

  /**
   * Draw source image onto a target canvas with cover/contain fit,
   * optional white background, signature enhancement, and optional Name + DOP strip.
   */
  ImageEngine.renderToCanvas = function (img, options = {}) {
    const {
      width = img.naturalWidth,
      height = img.naturalHeight,
      fit = 'cover', // 'cover' | 'contain' | 'stretch'
      background = '#ffffff',
      rotation = 0, // 0, 90, 180, 270
      enhanceSignature = false,
      signatureThreshold = 155,
      stampName = '',
      stampDate = '',
      zoom = 1,
      offsetX = 0, // -1 to 1
      offsetY = 0, // -1 to 1
    } = options;

    const targetW = Math.min(4000, Math.max(10, Math.round(width) || 300));
    const targetH = Math.min(4000, Math.max(10, Math.round(height) || 300));

    // Step 1: Handle rotation onto an intermediate canvas if needed
    let sourceCanvas = document.createElement('canvas');
    const rot = ((rotation % 360) + 360) % 360;
    const swapDims = rot === 90 || rot === 270;
    sourceCanvas.width = swapDims ? img.naturalHeight : img.naturalWidth;
    sourceCanvas.height = swapDims ? img.naturalWidth : img.naturalHeight;

    const sCtx = sourceCanvas.getContext('2d');
    sCtx.fillStyle = background;
    sCtx.fillRect(0, 0, sourceCanvas.width, sourceCanvas.height);
    sCtx.save();
    sCtx.translate(sourceCanvas.width / 2, sourceCanvas.height / 2);
    sCtx.rotate((rot * Math.PI) / 180);
    sCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    sCtx.restore();

    // Optional signature enhancement (clean paper background + crisp dark ink)
    if (enhanceSignature) {
      const imgData = sCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
      const data = imgData.data;
      const thresh = Number(signatureThreshold) || 155;
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        if (lum > thresh) {
          data[i] = 255;
          data[i + 1] = 255;
          data[i + 2] = 255;
        } else {
          const dark = Math.max(0, Math.round((lum / thresh) * 45));
          data[i] = dark;
          data[i + 1] = dark;
          data[i + 2] = dark;
        }
      }
      sCtx.putImageData(imgData, 0, 0);
    }

    // Step 2: Final output canvas
    const outCanvas = document.createElement('canvas');
    outCanvas.width = targetW;
    outCanvas.height = targetH;
    const ctx = outCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, targetW, targetH);

    // Reserve bottom strip if Name or Date stamp is provided
    const hasStamp = Boolean((stampName && stampName.trim()) || (stampDate && stampDate.trim()));
    const stripHeight = hasStamp ? Math.max(26, Math.round(targetH * 0.16)) : 0;
    const photoAreaH = Math.max(10, targetH - stripHeight);

    const srcW = sourceCanvas.width;
    const srcH = sourceCanvas.height;

    let drawW, drawH, drawX, drawY;
    if (fit === 'stretch') {
      drawW = targetW;
      drawH = photoAreaH;
      drawX = 0;
      drawY = 0;
    } else {
      const scaleX = targetW / srcW;
      const scaleY = photoAreaH / srcH;
      const baseScale = fit === 'contain' ? Math.min(scaleX, scaleY) : Math.max(scaleX, scaleY);
      const finalScale = baseScale * Math.max(0.5, Math.min(3, zoom));
      drawW = srcW * finalScale;
      drawH = srcH * finalScale;
      drawX = (targetW - drawW) / 2 + offsetX * (targetW * 0.25);
      drawY = (photoAreaH - drawH) / 2 + offsetY * (photoAreaH * 0.25);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, targetW, photoAreaH);
    ctx.clip();
    ctx.drawImage(sourceCanvas, drawX, drawY, drawW, drawH);
    ctx.restore();

    // Draw Name & Date of Photo strip
    if (hasStamp) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, photoAreaH, targetW, stripHeight);

      ctx.strokeStyle = '#d1d5db';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, photoAreaH);
      ctx.lineTo(targetW, photoAreaH);
      ctx.stroke();

      const lines = [];
      if (stampName && stampName.trim()) lines.push(stampName.trim().toUpperCase().slice(0, 32));
      if (stampDate && stampDate.trim()) lines.push('DOP: ' + stampDate.trim());

      ctx.fillStyle = '#111827';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const maxTextWidth = targetW * 0.92;
      let fontSize = lines.length === 2
        ? Math.max(9, Math.floor(stripHeight * 0.36))
        : Math.max(10, Math.floor(stripHeight * 0.48));

      ctx.font = `700 ${fontSize}px Arial, sans-serif`;
      for (const line of lines) {
        while (fontSize > 8 && ctx.measureText(line).width > maxTextWidth) {
          fontSize -= 1;
          ctx.font = `700 ${fontSize}px Arial, sans-serif`;
        }
      }

      if (lines.length === 1) {
        ctx.fillText(lines[0], targetW / 2, photoAreaH + stripHeight / 2);
      } else {
        ctx.fillText(lines[0], targetW / 2, photoAreaH + stripHeight * 0.33);
        ctx.fillText(lines[1], targetW / 2, photoAreaH + stripHeight * 0.72);
      }
    }

    return outCanvas;
  };

  /**
   * Convert canvas to Blob asynchronously.
   */
  ImageEngine.canvasToBlob = function (canvas, mimeType = 'image/jpeg', quality = 0.92) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to encode image.'));
            return;
          }
          resolve(blob);
        },
        mimeType,
        quality
      );
    });
  };

  /**
   * Compress a canvas to hit a target KB range [minKB, maxKB] using binary search.
   * Falls back cleanly to proportional downscaling if even minimum quality exceeds maxKB.
   */
  ImageEngine.compressToTargetKB = async function (canvas, options = {}) {
    const {
      minKB = 0,
      maxKB = 50,
      mimeType = 'image/jpeg',
      allowDownscaleIfTooLarge = false,
    } = options;

    const minBytes = Math.max(0, minKB * 1024);
    const maxBytes = Math.max(1024, maxKB * 1024);

    // PNG does not support lossy quality in canvas.toBlob
    if (mimeType === 'image/png') {
      const pngBlob = await ImageEngine.canvasToBlob(canvas, 'image/png');
      return { blob: pngBlob, quality: 1, width: canvas.width, height: canvas.height };
    }

    // Check highest quality first
    let bestBlob = await ImageEngine.canvasToBlob(canvas, mimeType, 0.96);
    let bestQuality = 0.96;

    if (bestBlob.size <= maxBytes && bestBlob.size >= minBytes) {
      return { blob: bestBlob, quality: bestQuality, width: canvas.width, height: canvas.height };
    }

    // Binary search quality between 0.08 and 0.96
    let low = 0.08;
    let high = 0.96;
    let closestUnderMax = null;
    let closestUnderQuality = low;

    for (let step = 0; step < 10; step++) {
      const mid = (low + high) / 2;
      const candidate = await ImageEngine.canvasToBlob(canvas, mimeType, mid);
      if (candidate.size <= maxBytes) {
        closestUnderMax = candidate;
        closestUnderQuality = mid;
        low = mid;
        if (candidate.size >= minBytes && maxBytes - candidate.size < maxBytes * 0.12) {
          break;
        }
      } else {
        high = mid;
      }
      bestBlob = candidate;
      bestQuality = mid;
    }

    if (closestUnderMax) {
      return {
        blob: closestUnderMax,
        quality: Number(closestUnderQuality.toFixed(2)),
        width: canvas.width,
        height: canvas.height,
      };
    }

    // If still above maxBytes at lowest quality and downscaling is permitted
    if (allowDownscaleIfTooLarge) {
      let currentCanvas = canvas;
      for (let attempt = 0; attempt < 5; attempt++) {
        const nextW = Math.max(60, Math.round(currentCanvas.width * 0.8));
        const nextH = Math.max(60, Math.round(currentCanvas.height * 0.8));
        const scaled = document.createElement('canvas');
        scaled.width = nextW;
        scaled.height = nextH;
        const sCtx = scaled.getContext('2d');
        sCtx.imageSmoothingEnabled = true;
        sCtx.imageSmoothingQuality = 'high';
        sCtx.drawImage(currentCanvas, 0, 0, nextW, nextH);

        const attemptBlob = await ImageEngine.canvasToBlob(scaled, mimeType, 0.72);
        if (attemptBlob.size <= maxBytes) {
          return {
            blob: attemptBlob,
            quality: 0.72,
            width: nextW,
            height: nextH,
          };
        }
        currentCanvas = scaled;
        bestBlob = attemptBlob;
      }
    }

    // Return smallest achievable blob
    const minBlob = await ImageEngine.canvasToBlob(canvas, mimeType, 0.08);
    return {
      blob: minBlob.size < bestBlob.size ? minBlob : bestBlob,
      quality: 0.08,
      width: canvas.width,
      height: canvas.height,
    };
  };

  /**
   * Generate a 300-DPI A4 printable passport photo sheet (2480 x 3508 px).
   */
  ImageEngine.buildPassportSheet = function (img, options = {}) {
    const {
      count = 8, // 6, 8, 12, 24
      photoWidthCm = 3.5,
      photoHeightCm = 4.5,
      stampName = '',
      stampDate = '',
      showCutLines = true,
    } = options;

    const DPI = 300;
    const A4_W = 2480;
    const A4_H = 3508;

    const singleW = ImageEngine.unitToPixels(photoWidthCm, 'cm', DPI);
    const singleH = ImageEngine.unitToPixels(photoHeightCm, 'cm', DPI);

    const singleCanvas = ImageEngine.renderToCanvas(img, {
      width: singleW,
      height: singleH,
      fit: 'cover',
      stampName,
      stampDate,
    });

    const sheet = document.createElement('canvas');
    sheet.width = A4_W;
    sheet.height = A4_H;
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, A4_W, A4_H);

    const layouts = {
      6: { cols: 3, rows: 2 },
      8: { cols: 4, rows: 2 },
      12: { cols: 4, rows: 3 },
      24: { cols: 4, rows: 6 },
    };
    const grid = layouts[count] || layouts[8];
    const gap = 46;
    const totalGridW = grid.cols * singleW + (grid.cols - 1) * gap;
    const startX = Math.max(40, Math.round((A4_W - totalGridW) / 2));
    const startY = 90;

    let drawn = 0;
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        if (drawn >= count) break;
        const x = startX + c * (singleW + gap);
        const y = startY + r * (singleH + gap);
        ctx.drawImage(singleCanvas, x, y, singleW, singleH);

        if (showCutLines) {
          ctx.strokeStyle = '#9ca3af';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, singleW, singleH);
        }
        drawn++;
      }
    }

    // Subtle footer tip for print shop
    ctx.fillStyle = '#6b7280';
    ctx.font = '500 28px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `A4 Print Sheet (300 DPI) - ${count} Photos (${photoWidthCm}x${photoHeightCm} cm) - ResizeScan`,
      A4_W / 2,
      A4_H - 45
    );

    return sheet;
  };

  /**
   * CamScanner-style document scan filter using fast integral-image local
   * illumination whitening so shadowed phone photos turn into crisp white pages.
   * Modes: 'magic' (color-preserving white paper), 'bw' (crisp black & white),
   * 'color' (bright contrast), 'original' (rotated/resized only).
   */
  ImageEngine.applyScanFilter = function (img, options = {}) {
    const {
      mode = 'magic',
      rotation = 0,
      strength = 50, // 0..100
      maxDim = 1600,
    } = options;

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const rot = ((rotation % 360) + 360) % 360;
    const swap = rot === 90 || rot === 270;

    let outW = swap ? srcH : srcW;
    let outH = swap ? srcW : srcH;
    if (maxDim && Math.max(outW, outH) > maxDim) {
      const ratio = maxDim / Math.max(outW, outH);
      outW = Math.max(1, Math.round(outW * ratio));
      outH = Math.max(1, Math.round(outH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const drawW = swap ? outH : outW;
    const drawH = swap ? outW : outH;
    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    if (mode === 'original') {
      return canvas;
    }

    const imgData = ctx.getImageData(0, 0, outW, outH);
    const data = imgData.data;

    if (mode === 'color') {
      const gain = 1.12 + (strength / 100) * 0.18;
      const lift = 6 + (strength / 100) * 10;
      for (let i = 0; i < data.length; i += 4) {
        data[i] = Math.min(255, Math.max(0, (data[i] - 128) * gain + 128 + lift));
        data[i + 1] = Math.min(255, Math.max(0, (data[i + 1] - 128) * gain + 128 + lift));
        data[i + 2] = Math.min(255, Math.max(0, (data[i + 2] - 128) * gain + 128 + lift));
      }
      ctx.putImageData(imgData, 0, 0);
      return canvas;
    }

    // Build 2D summed-area table of luminance for O(1) local illumination estimate
    const stride = outW + 1;
    const sat = new Uint32Array(stride * (outH + 1));
    for (let y = 0; y < outH; y++) {
      let rowSum = 0;
      const rowOffset = y * outW;
      const satRow = (y + 1) * stride;
      const prevSatRow = y * stride;
      for (let x = 0; x < outW; x++) {
        const idx = (rowOffset + x) * 4;
        const lum = (77 * data[idx] + 150 * data[idx + 1] + 29 * data[idx + 2]) >> 8;
        rowSum += lum;
        sat[satRow + x + 1] = sat[prevSatRow + x + 1] + rowSum;
      }
    }

    const radius = mode === 'bw'
      ? Math.max(12, Math.round(Math.min(outW, outH) / 36))
      : Math.max(22, Math.round(Math.min(outW, outH) / 18));
    const bias = 0.85 + (strength / 100) * 0.09;
    const magicBlend = 0.35 + (strength / 100) * 0.45;

    for (let y = 0; y < outH; y++) {
      const y1 = Math.max(0, y - radius);
      const y2 = Math.min(outH - 1, y + radius);
      const r1 = y1 * stride;
      const r2 = (y2 + 1) * stride;
      for (let x = 0; x < outW; x++) {
        const x1 = Math.max(0, x - radius);
        const x2 = Math.min(outW - 1, x + radius);
        const area = (x2 - x1 + 1) * (y2 - y1 + 1);
        const localSum = sat[r2 + x2 + 1] - sat[r1 + x2 + 1] - sat[r2 + x1] + sat[r1 + x1];
        const localMean = localSum / area;

        const idx = (y * outW + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        if (mode === 'bw') {
          if (lum >= localMean * bias) {
            data[idx] = 255;
            data[idx + 1] = 255;
            data[idx + 2] = 255;
          } else {
            const ink = Math.max(0, Math.min(220, Math.round((lum / (localMean * bias)) * 120)));
            data[idx] = ink;
            data[idx + 1] = ink;
            data[idx + 2] = ink;
          }
        } else {
          // Magic Scan: smooth illumination normalization (cleans paper shadows while keeping photos/faces natural)
          const norm = Math.min(1.55, 245 / Math.max(115, localMean));
          const nr = Math.min(255, r * norm);
          const ng = Math.min(255, g * norm);
          const nb = Math.min(255, b * norm);
          let outR = r * (1 - magicBlend) + nr * magicBlend;
          let outG = g * (1 - magicBlend) + ng * magicBlend;
          let outB = b * (1 - magicBlend) + nb * magicBlend;

          // Gently push true light paper pixels toward crisp white without clipping skin/midtones
          if (lum > 140 && lum >= localMean * 0.96) {
            const whitePull = 0.45 + (strength / 100) * 0.45;
            outR = outR + (255 - outR) * whitePull;
            outG = outG + (255 - outG) * whitePull;
            outB = outB + (255 - outB) * whitePull;
          }

          data[idx] = Math.min(255, Math.max(0, Math.round((outR - 128) * 1.12 + 128)));
          data[idx + 1] = Math.min(255, Math.max(0, Math.round((outG - 128) * 1.12 + 128)));
          data[idx + 2] = Math.min(255, Math.max(0, Math.round((outB - 128) * 1.12 + 128)));
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas;
  };

  ImageEngine.formatBytes = function (bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  global.FormReadyImageEngine = ImageEngine;
})(window);
