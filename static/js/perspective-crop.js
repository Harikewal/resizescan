/**
 * FormReady Perspective Crop & Edge Detection Engine
 * Pure JavaScript + Canvas 4-corner homography warp (zero external WASM/CDN dependencies).
 */
(function () {
  'use strict';

  function solveLinearSystem8(A, b) {
    const n = 8;
    const M = A.map((row, i) => [...row, b[i]]);

    for (let col = 0; col < n; col++) {
      let maxRow = col;
      let maxVal = Math.abs(M[col][col]);
      for (let r = col + 1; r < n; r++) {
        const val = Math.abs(M[r][col]);
        if (val > maxVal) {
          maxVal = val;
          maxRow = r;
        }
      }
      if (maxVal < 1e-9) return null;

      if (maxRow !== col) {
        const tmp = M[col];
        M[col] = M[maxRow];
        M[maxRow] = tmp;
      }

      const pivot = M[col][col];
      for (let c = col; c <= n; c++) M[col][c] /= pivot;

      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const factor = M[r][col];
        if (factor === 0) continue;
        for (let c = col; c <= n; c++) {
          M[r][c] -= factor * M[col][c];
        }
      }
    }

    return M.map((row) => row[n]);
  }

  function computeHomography(dstPts, srcPts) {
    const A = [];
    const b = [];
    for (let i = 0; i < 4; i++) {
      const u = dstPts[i].x;
      const v = dstPts[i].y;
      const x = srcPts[i].x;
      const y = srcPts[i].y;
      A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
      b.push(x);
      A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
      b.push(y);
    }
    const h = solveLinearSystem8(A, b);
    if (!h) return null;
    return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
  }

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  /**
   * Fast heuristic document corner detector.
   * Scans downscaled luminance edges from outer borders inward; falls back to a clean 6% inset.
   * Returns 4 normalized points [{x, y}] in TL, TR, BR, BL order.
   */
  function detectDocumentCorners(img) {
    const fallback = [
      { x: 0.06, y: 0.06 },
      { x: 0.94, y: 0.06 },
      { x: 0.94, y: 0.94 },
      { x: 0.06, y: 0.94 },
    ];

    try {
      const sw = 180;
      const sh = Math.max(80, Math.round((img.height / img.width) * sw));
      const c = document.createElement('canvas');
      c.width = sw;
      c.height = sh;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, sw, sh);
      const data = ctx.getImageData(0, 0, sw, sh).data;

      const gray = new Float32Array(sw * sh);
      for (let i = 0; i < sw * sh; i++) {
        const p = i * 4;
        gray[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
      }

      // Compute Sobel-like gradient magnitude
      const grad = new Float32Array(sw * sh);
      let sumGrad = 0;
      for (let y = 1; y < sh - 1; y++) {
        for (let x = 1; x < sw - 1; x++) {
          const idx = y * sw + x;
          const gx = Math.abs(gray[idx + 1] - gray[idx - 1]);
          const gy = Math.abs(gray[idx + sw] - gray[idx - sw]);
          const g = gx + gy;
          grad[idx] = g;
          sumGrad += g;
        }
      }
      const avgGrad = sumGrad / (sw * sh);
      const thresh = Math.max(28, avgGrad * 2.1);

      // Estimate document bounding box by finding strong edge density
      let minX = sw, maxX = 0, minY = sh, maxY = 0;
      let hits = 0;
      for (let y = 3; y < sh - 3; y++) {
        for (let x = 3; x < sw - 3; x++) {
          if (grad[y * sw + x] > thresh) {
            hits++;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (hits < 25 || (maxX - minX) < sw * 0.25 || (maxY - minY) < sh * 0.25) {
        return fallback;
      }

      // Refine 4 corners closest to image corners among edge points inside bounding box
      const corners = [
        { tx: 0, ty: 0, bestX: minX, bestY: minY, bestD: Infinity },
        { tx: sw, ty: 0, bestX: maxX, bestY: minY, bestD: Infinity },
        { tx: sw, ty: sh, bestX: maxX, bestY: maxY, bestD: Infinity },
        { tx: 0, ty: sh, bestX: minX, bestY: maxY, bestD: Infinity },
      ];

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (grad[y * sw + x] <= thresh) continue;
          for (let k = 0; k < 4; k++) {
            const d = Math.hypot(x - corners[k].tx, y - corners[k].ty);
            if (d < corners[k].bestD) {
              corners[k].bestD = d;
              corners[k].bestX = x;
              corners[k].bestY = y;
            }
          }
        }
      }

      const result = corners.map((pt) => ({
        x: Math.min(0.98, Math.max(0.02, pt.bestX / sw)),
        y: Math.min(0.98, Math.max(0.02, pt.bestY / sh)),
      }));

      // Sanity check: ensure quad is reasonably large & non-degenerate
      const topW = dist(result[0], result[1]);
      const botW = dist(result[3], result[2]);
      const leftH = dist(result[0], result[3]);
      const rightH = dist(result[1], result[2]);
      if (Math.min(topW, botW, leftH, rightH) < 0.2) {
        return fallback;
      }
      return result;
    } catch (e) {
      return fallback;
    }
  }

  /**
   * Warps a 4-corner region of `img` into a straight rectangular HTMLCanvasElement.
   * `normCorners`: [{x, y}, ...] in [0..1] for TL, TR, BR, BL.
   */
  function warpPerspective(img, normCorners, maxDim) {
    const limit = maxDim || 1600;
    const sw = img.width;
    const sh = img.height;

    const srcPts = normCorners.map((p) => ({
      x: Math.min(sw - 1, Math.max(0, p.x * sw)),
      y: Math.min(sh - 1, Math.max(0, p.y * sh)),
    }));

    const topW = dist(srcPts[0], srcPts[1]);
    const botW = dist(srcPts[3], srcPts[2]);
    const leftH = dist(srcPts[0], srcPts[3]);
    const rightH = dist(srcPts[1], srcPts[2]);

    let outW = Math.max(40, Math.round((topW + botW) / 2));
    let outH = Math.max(40, Math.round((leftH + rightH) / 2));

    const scale = Math.min(1, limit / Math.max(outW, outH));
    outW = Math.max(40, Math.round(outW * scale));
    outH = Math.max(40, Math.round(outH * scale));

    const dstPts = [
      { x: 0, y: 0 },
      { x: outW - 1, y: 0 },
      { x: outW - 1, y: outH - 1 },
      { x: 0, y: outH - 1 },
    ];

    const H = computeHomography(dstPts, srcPts);
    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext('2d');

    if (!H) {
      outCtx.drawImage(img, 0, 0, outW, outH);
      return outCanvas;
    }

    // Read source pixels from an offscreen canvas
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = sw;
    srcCanvas.height = sh;
    const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
    srcCtx.drawImage(img, 0, 0);
    const srcData = srcCtx.getImageData(0, 0, sw, sh).data;

    const outImgData = outCtx.createImageData(outW, outH);
    const dstData = outImgData.data;

    const h0 = H[0], h1 = H[1], h2 = H[2];
    const h3 = H[3], h4 = H[4], h5 = H[5];
    const h6 = H[6], h7 = H[7];

    for (let v = 0; v < outH; v++) {
      const rowOffset = v * outW * 4;
      const v1 = h1 * v + h2;
      const v4 = h4 * v + h5;
      const v7 = h7 * v + 1;

      for (let u = 0; u < outW; u++) {
        const denom = h6 * u + v7;
        if (Math.abs(denom) < 1e-7) continue;

        const sx = (h0 * u + v1) / denom;
        const sy = (h3 * u + v4) / denom;

        const x0 = sx | 0;
        const y0 = sy | 0;
        if (x0 < 0 || y0 < 0 || x0 >= sw - 1 || y0 >= sh - 1) {
          const cx = Math.min(sw - 1, Math.max(0, Math.round(sx)));
          const cy = Math.min(sh - 1, Math.max(0, Math.round(sy)));
          const sp = (cy * sw + cx) * 4;
          const dp = rowOffset + u * 4;
          dstData[dp] = srcData[sp];
          dstData[dp + 1] = srcData[sp + 1];
          dstData[dp + 2] = srcData[sp + 2];
          dstData[dp + 3] = 255;
          continue;
        }

        // Bilinear interpolation for crisp text edges
        const fx = sx - x0;
        const fy = sy - y0;
        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        const p00 = (y0 * sw + x0) * 4;
        const p10 = p00 + 4;
        const p01 = p00 + sw * 4;
        const p11 = p01 + 4;

        const dp = rowOffset + u * 4;
        dstData[dp] = (srcData[p00] * w00 + srcData[p10] * w10 + srcData[p01] * w01 + srcData[p11] * w11) | 0;
        dstData[dp + 1] = (srcData[p00 + 1] * w00 + srcData[p10 + 1] * w10 + srcData[p01 + 1] * w01 + srcData[p11 + 1] * w11) | 0;
        dstData[dp + 2] = (srcData[p00 + 2] * w00 + srcData[p10 + 2] * w10 + srcData[p01 + 2] * w01 + srcData[p11 + 2] * w11) | 0;
        dstData[dp + 3] = 255;
      }
    }

    outCtx.putImageData(outImgData, 0, 0);
    return outCanvas;
  }

  window.FormReadyPerspectiveCrop = {
    detectDocumentCorners,
    warpPerspective,
  };
})();
