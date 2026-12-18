/**
 * Builds a receipt PDF in the browser without any dependency: the receipt is
 * drawn to a canvas (so the naira sign and the app's own look render exactly as
 * on screen) and the canvas JPEG is embedded as a single-page PDF image.
 */

export type ReceiptTone = "success" | "danger" | "pending";

export type ReceiptPdfInput = {
  brand: string;
  subtitle: string;
  amount: string;
  status: string;
  tone: ReceiptTone;
  rows: Array<[string, string]>;
  footer: string[];
};

const WIDTH = 560;
const SCALE = 2;
const PAD = 36;
const ROW_HEIGHT = 26;

const COLORS = {
  ink: "#0f172a",
  muted: "#64748b",
  line: "#cbd5e1",
  faint: "#94a3b8",
};

const TONES: Record<ReceiptTone, { bg: string; fg: string }> = {
  success: { bg: "#ecfdf5", fg: "#047857" },
  danger: { bg: "#fef2f2", fg: "#b91c1c" },
  pending: { bg: "#fffbeb", fg: "#b45309" },
};

const SANS = `"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif`;
const MONO = `ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace`;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Shorten a value with an ellipsis so it never overruns its half of the row. */
function fit(ctx: CanvasRenderingContext2D, value: string, maxWidth: number) {
  if (ctx.measureText(value).width <= maxWidth) return value;
  let text = value;
  while (text.length > 4 && ctx.measureText(`${text}…`).width > maxWidth) {
    text = text.slice(0, -1);
  }
  return `${text}…`;
}

function drawReceipt(input: ReceiptPdfInput): HTMLCanvasElement {
  const headerHeight = 196;
  const footerHeight = 18 * input.footer.length + 40;
  const height = Math.round(headerHeight + input.rows.length * ROW_HEIGHT + footerHeight);

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDTH, height);

  // Brand + subtitle
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 21px ${SANS}`;
  ctx.fillText(input.brand, WIDTH / 2, 46);

  ctx.fillStyle = COLORS.muted;
  ctx.font = `600 10px ${SANS}`;
  ctx.fillText(input.subtitle.toUpperCase(), WIDTH / 2, 68);

  // Amount
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 30px ${SANS}`;
  ctx.fillText(input.amount, WIDTH / 2, 112);

  // Status pill
  const tone = TONES[input.tone];
  ctx.font = `600 12px ${SANS}`;
  const pillWidth = ctx.measureText(input.status).width + 28;
  const pillHeight = 24;
  const pillX = WIDTH / 2 - pillWidth / 2;
  ctx.fillStyle = tone.bg;
  roundRect(ctx, pillX, 136, pillWidth, pillHeight, pillHeight / 2);
  ctx.fill();
  ctx.fillStyle = tone.fg;
  ctx.fillText(input.status, WIDTH / 2, 136 + pillHeight / 2 + 0.5);

  // Dashed divider
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(PAD, 182);
  ctx.lineTo(WIDTH - PAD, 182);
  ctx.stroke();
  ctx.setLineDash([]);

  // Detail rows
  const valueMaxWidth = WIDTH / 2 - PAD;
  let y = headerHeight + ROW_HEIGHT / 2;
  for (const [label, value] of input.rows) {
    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.muted;
    ctx.font = `400 12.5px ${SANS}`;
    ctx.fillText(label, PAD, y);

    const isCode = /id$|^\s*reference$/i.test(label) || /reference/i.test(label);
    ctx.textAlign = "right";
    ctx.fillStyle = COLORS.ink;
    ctx.font = isCode ? `400 11px ${MONO}` : `600 12.5px ${SANS}`;
    ctx.fillText(fit(ctx, value || "—", valueMaxWidth), WIDTH - PAD, y);
    y += ROW_HEIGHT;
  }

  // Footer
  let footerY = height - footerHeight + 28;
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.faint;
  ctx.font = `400 10.5px ${SANS}`;
  for (const line of input.footer) {
    ctx.fillText(line, WIDTH / 2, footerY);
    footerY += 18;
  }

  return canvas;
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error("Could not render the receipt image"));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      "image/jpeg",
      0.95,
    );
  });
}

/** Wrap the JPEG in a minimal single-page PDF. */
function jpegToPdf(jpeg: Uint8Array, pixelWidth: number, pixelHeight: number): Blob {
  const encoder = new TextEncoder();
  const pageWidth = (WIDTH * 72) / 96;
  const pageHeight = Math.round(((pageWidth * pixelHeight) / pixelWidth) * 100) / 100;
  const content = encoder.encode(`q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im0 Do Q`);

  const parts: BlobPart[] = [];
  const objectOffsets: number[] = [];
  let length = 0;

  const write = (data: string | Uint8Array) => {
    const bytes = typeof data === "string" ? encoder.encode(data) : data;
    parts.push(bytes as unknown as BlobPart);
    length += bytes.length;
  };
  const startObject = (id: number) => {
    objectOffsets[id] = length;
  };

  write("%PDF-1.4\n");

  startObject(1);
  write("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  startObject(2);
  write("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  startObject(3);
  write(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
      `/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );

  startObject(4);
  write(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
  );
  write(jpeg);
  write("\nendstream\nendobj\n");

  startObject(5);
  write(`5 0 obj\n<< /Length ${content.length} >>\nstream\n`);
  write(content);
  write("\nendstream\nendobj\n");

  const xrefStart = length;
  let xref = "xref\n0 6\n0000000000 65535 f \n";
  for (let id = 1; id <= 5; id++) {
    xref += `${String(objectOffsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  write(xref);
  write(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  return new Blob(parts, { type: "application/pdf" });
}

export async function buildReceiptPdf(input: ReceiptPdfInput): Promise<Blob> {
  const canvas = drawReceipt(input);
  const jpeg = await canvasToJpeg(canvas);
  return jpegToPdf(jpeg, canvas.width, canvas.height);
}
