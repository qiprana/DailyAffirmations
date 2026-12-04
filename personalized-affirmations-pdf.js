/* InnerDivine portable PDF backups. Runs entirely in the browser, no external PDF service. */
(function () {
  "use strict";
  const PREFIX = "InnerDivineBackupV1:";
  const W = 612, H = 792, SCALE = 2, MARGIN = 46;

  function ascii(value) {
    const bytes = new Uint8Array(value.length);
    for (let i = 0; i < value.length; i++) {
      const c = value.charCodeAt(i);
      if (c > 127) throw new Error("Non-ASCII content in PDF structure");
      bytes[i] = c;
    }
    return bytes;
  }
  function encodePayload(entries) {
    const json = JSON.stringify({
      format: "innerdivine-personal-affirmations",
      version: 1,
      affirmations: entries
    });
    const bytes = new TextEncoder().encode(json);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 16384) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
    }
    return btoa(binary);
  }
  function jpegBytes(canvas) {
    const b64 = canvas.toDataURL("image/jpeg", 0.88).split(",")[1];
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  function renderPages(entries) {
    const canvas = document.createElement("canvas");
    canvas.width = W * SCALE;
    canvas.height = H * SCALE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas support is unavailable");
    ctx.scale(SCALE, SCALE);
    const pages = [];
    let y = 0;

    function font(size, bold) {
      ctx.font = (bold ? "600 " : "400 ") + size + 'px Georgia,"Times New Roman",serif';
    }
    function pageStart() {
      ctx.fillStyle = "#fffaf5";
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#6b4a60";
      font(19, true);
      ctx.fillText("INNER DIVINE", MARGIN, 57);
      ctx.fillStyle = "#b68d45";
      ctx.fillRect(MARGIN, 71, W - 2 * MARGIN, 1.5);
      ctx.fillStyle = "#5c4056";
      font(20, true);
      ctx.fillText("My Personalized Affirmations", MARGIN, 108);
      ctx.fillStyle = "#7c6974";
      font(10, false);
      ctx.fillText("Saved from InnerDivine  |  " + new Date().toLocaleDateString(), MARGIN, 129);
      y = 154;
    }
    function pageEnd() {
      ctx.fillStyle = "#d7c5ba";
      ctx.fillRect(MARGIN, 746, W - 2 * MARGIN, 1);
      font(9, false);
      ctx.fillStyle = "#7b6976";
      ctx.fillText("Personal affirmation backup - keep this PDF in a safe place", MARGIN, 762);
      ctx.textAlign = "right";
      ctx.fillText("Page " + (pages.length + 1), W - MARGIN, 762);
      ctx.textAlign = "left";
      pages.push(jpegBytes(canvas));
    }
    function nextPage() { pageEnd(); pageStart(); }
    function drawLine(line, size, color, bold, lineHeight) {
      if (y + lineHeight > 730) nextPage();
      font(size, bold);
      ctx.fillStyle = color;
      ctx.fillText(line, MARGIN, y);
      y += lineHeight;
    }
    function wrappedLines(value, size, bold) {
      font(size, bold);
      const maxWidth = W - 2 * MARGIN;
      const result = [];
      for (const para of String(value).split(/\r?\n/)) {
        if (!para.trim()) { result.push(""); continue; }
        let line = "";
        for (const word of para.trim().split(/\s+/)) {
          const candidate = line ? line + " " + word : word;
          if (ctx.measureText(candidate).width <= maxWidth) {
            line = candidate;
            continue;
          }
          if (line) { result.push(line); line = ""; }
          // Break long unspaced words without clipping them.
          for (const glyph of Array.from(word)) {
            if (ctx.measureText(line + glyph).width > maxWidth && line) {
              result.push(line); line = "";
            }
            line += glyph;
          }
        }
        result.push(line);
      }
      return result;
    }
    pageStart();
    entries.forEach(function (entry, index) {
      if (y > 690) nextPage();
      ctx.fillStyle = "#e8d8cb";
      ctx.fillRect(MARGIN, y - 13, W - MARGIN * 2, 1);
      y += 11;
      const title = String(entry.title || ("Affirmation " + (index + 1)));
      wrappedLines(title, 15, true).forEach(function (line) {
        drawLine(line, 15, "#61425a", true, 23);
      });
      y += 3;
      wrappedLines(entry.text, 12, false).forEach(function (line) {
        drawLine(line, 12, "#513f4f", false, 19);
      });
      [
        ["My situation", entry.situation],
        ["My intention", entry.intention],
        ["Meaningful action", entry.action]
      ].forEach(function (pair) {
        if (typeof pair[1] !== "string" || !pair[1].trim()) return;
        y += 7;
        drawLine(pair[0], 10, "#986b42", true, 17);
        wrappedLines(pair[1], 11, false).forEach(function (line) {
          drawLine(line, 11, "#604d5c", false, 17);
        });
      });
      y += 20;
    });
    pageEnd();
    return pages;
  }

  function makePdf(jpegs, payload) {
    if (!jpegs.length) throw new Error("No PDF pages");
    const objects = [];
    objects[1] = [ascii("<< /Type /Catalog /Pages 2 0 R /InnerDivineBackup 3 0 R >>")];
    const kidIds = [];
    for (let i = 0; i < jpegs.length; i++) kidIds.push(6 + 3 * i);
    objects[2] = [ascii("<< /Type /Pages /Kids [" + kidIds.map(function (x) { return x + " 0 R"; }).join(" ") + "] /Count " + kidIds.length + " >>")];
    const storedBackup = ascii(PREFIX + payload);
    objects[3] = [ascii("<< /Type /InnerDivineBackup /Length " + storedBackup.length + " >>\nstream\n"), storedBackup, ascii("\nendstream")];
    for (let i = 0; i < jpegs.length; i++) {
      const imgId = 4 + 3 * i, contentId = imgId + 1, pageId = imgId + 2;
      const jpeg = jpegs[i];
      objects[imgId] = [
        ascii("<< /Type /XObject /Subtype /Image /Width " + (W * SCALE) + " /Height " + (H * SCALE) + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + jpeg.length + " >>\nstream\n"),
        jpeg,
        ascii("\nendstream")
      ];
      const instructions = ascii("q\n" + W + " 0 0 " + H + " 0 0 cm\n/I0 Do\nQ\n");
      objects[contentId] = [
        ascii("<< /Length " + instructions.length + " >>\nstream\n"),
        instructions,
        ascii("endstream")
      ];
      objects[pageId] = [ascii("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources << /XObject << /I0 " + imgId + " 0 R >> >> /Contents " + contentId + " 0 R >>")];
    }
    const parts = [ascii("%PDF-1.4\n%InnerDivine\n")];
    const offsets = [0];
    let position = parts[0].length;
    const add = function (bytes) { parts.push(bytes); position += bytes.length; };
    for (let n = 1; n < objects.length; n++) {
      if (!objects[n]) throw new Error("Invalid PDF object");
      offsets[n] = position;
      add(ascii(n + " 0 obj\n"));
      objects[n].forEach(add);
      add(ascii("\nendobj\n"));
    }
    const xrefPosition = position;
    let xref = "xref\n0 " + objects.length + "\n0000000000 65535 f \n";
    for (let n = 1; n < objects.length; n++) {
      xref += String(offsets[n]).padStart(10, "0") + " 00000 n \n";
    }
    add(ascii(xref));
    add(ascii("trailer\n<< /Size " + objects.length + " /Root 1 0 R >>\nstartxref\n" + xrefPosition + "\n%%EOF\n"));
    return new Blob(parts, { type: "application/pdf" });
  }

  function findBytes(haystack, needle) {
    outer: for (let i = 0; i + needle.length <= haystack.length; i++) {
      for (let j = 0; j < needle.length; j++) if (haystack[i + j] !== needle[j]) continue outer;
      return i;
    }
    return -1;
  }
  async function readBackupPdf(file) {
    if (!file || file.size > 35 * 1024 * 1024) throw new Error("PDF too large");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length < 8 || String.fromCharCode(...bytes.subarray(0, 5)) !== "%PDF-") {
      throw new Error("Not a PDF");
    }
    const marker = ascii(PREFIX);
    const start = findBytes(bytes, marker);
    if (start < 0) throw new Error("Not an InnerDivine backup PDF");
    const from = start + marker.length;
    let to = from;
    const limit = Math.min(bytes.length, from + 8 * 1024 * 1024);
    while (to < limit && bytes[to] !== 10 && bytes[to] !== 13) to++;
    if (to >= limit) throw new Error("Invalid backup metadata");
    let base64 = "";
    for (let i = from; i < to; i++) {
      const b = bytes[i];
      const valid = (b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b === 43 || b === 47 || b === 61;
      if (!valid) throw new Error("Invalid backup encoding");
      base64 += String.fromCharCode(b);
    }
    const encoded = atob(base64);
    const jsonBytes = new Uint8Array(encoded.length);
    for (let i = 0; i < encoded.length; i++) jsonBytes[i] = encoded.charCodeAt(i);
    const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(jsonBytes));
    if (!data || data.format !== "innerdivine-personal-affirmations" || data.version !== 1 || !Array.isArray(data.affirmations)) {
      throw new Error("Unsupported InnerDivine backup");
    }
    return data;
  }

  window.InnerDivinePdfBackup = {
    async download(entries) {
      const pages = renderPages(entries);
      const blob = makePdf(pages, encodePayload(entries));
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "innerdivine-personal-affirmations.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    },
    read: readBackupPdf
  };
})();