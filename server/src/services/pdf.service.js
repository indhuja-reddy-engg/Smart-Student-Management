/**
 * A small text-only PDF writer.
 * It makes a clean, printable A4 document with Helvetica text and thin rules,
 * so the academic record can be downloaded without adding a PDF library.
 */

const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = 50;
const BOTTOM = 60;
const MAX_CHARS = 108;

/** Keep the text inside the standard Helvetica character set. */
function clean(value) {
  return String(value ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E]/g, '')
    .slice(0, MAX_CHARS);
}

function escapeText(value) {
  return value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function contentStream(items) {
  const parts = [];

  for (const item of items) {
    if (item.rule) {
      parts.push(`0.8 G 0.6 w ${MARGIN} ${item.y.toFixed(2)} m ${(PAGE.width - MARGIN).toFixed(2)} ${item.y.toFixed(2)} l S`);
      continue;
    }

    const font = item.bold ? '/F2' : '/F1';
    parts.push(
      `BT ${font} ${item.size} Tf 1 0 0 1 ${MARGIN} ${item.y.toFixed(2)} Tm (${escapeText(item.text)}) Tj ET`
    );
  }

  return parts.join('\n');
}

function serialize(objectBodies) {
  let out = '%PDF-1.4\n';
  const offsets = [];

  objectBodies.forEach((body, index) => {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });

  const startxref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objectBodies.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((offset) => {
    out += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  out += `trailer\n<< /Size ${objectBodies.length + 1} /Root 1 0 R >>\nstartxref\n${startxref}\n%%EOF\n`;

  return Buffer.from(out, 'latin1');
}

/**
 * Build a PDF from simple lines.
 * Each line: { text, size = 10, bold = false, gap = 4 } or { rule: true }.
 */
export function buildTextPdf(lines = []) {
  const pages = [];
  let current = [];
  let y = PAGE.height - MARGIN;

  const startPage = () => {
    pages.push(current);
    current = [];
    y = PAGE.height - MARGIN;
  };

  for (const line of lines) {
    if (line.rule) {
      if (y - 12 < BOTTOM) startPage();
      y -= 8;
      current.push({ rule: true, y });
      y -= 6;
      continue;
    }

    const size = line.size || 10;
    const gap = line.gap ?? 4;
    const height = size * 1.35 + gap;

    if (y - height < BOTTOM) startPage();

    y -= size;
    current.push({ text: clean(line.text), size, bold: Boolean(line.bold), y });
    y -= gap;
  }

  if (current.length > 0 || pages.length === 0) pages.push(current);

  const objects = [];
  const pageObjectIds = pages.map((_, index) => 5 + index * 2);

  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push(
    `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`
  );
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  pages.forEach((items, index) => {
    const pageId = pageObjectIds[index];
    const contentId = pageId + 1;
    const stream = contentStream(items);
    const length = Buffer.byteLength(stream, 'latin1');

    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    objects.push(`<< /Length ${length} >>\nstream\n${stream}\nendstream`);
  });

  return serialize(objects);
}
