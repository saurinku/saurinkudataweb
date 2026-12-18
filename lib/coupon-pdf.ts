/**
 * Builds printable wallet coupon PDFs in the browser without any dependency.
 * Every coupon is drawn to a canvas (A4 page) and the page image is embedded
 * in a multi-page PDF file.
 */

export type CouponPdfCoupon = {
  code: string;
  amountKobo: number;
  kind?: string | null;
  expiresAt?: string | null;
  eventName?: string | null;
  note?: string | null;
};

export type CouponPdfBrand = {
  mode: "saurinku" | "custom";
  name: string;
  tagline: string;
  color: string;
  website?: string;
  phone?: string;
  logoDataUrl?: string | null;
};

export type CouponPdfOptions = {
  coupons: CouponPdfCoupon[];
  brand: CouponPdfBrand;
  guide: string[];
  layout: "one" | "four" | "twelve" | "twentyfour" | "fortyeight";
  title?: string;
};

const PAGE_W = 794; // A4 at 96 dpi
const PAGE_H = 1123;
const SCALE = 2;
const PAGE_W_PT = 595.28;
const PAGE_H_PT = 841.89;

const SANS = `"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif`;
const MONO = `ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace`;

const INK = "#0f172a";
const MUTED = "#64748b";
const FAINT = "#94a3b8";
const LINE = "#cbd5e1";
const PAPER = "#ffffff";

export const DEFAULT_COUPON_GUIDE = [
  "Log in to Saurinku Data.",
  "Open Wallet, then Fund Wallet.",
  "Choose Fund with coupon.",
  "Enter the code above and apply.",
  "Value is added to your wallet.",
];

export const SAURINKU_PDF_BRAND: CouponPdfBrand = {
  mode: "saurinku",
  name: "Saurinku Data",
  tagline: "Fast, simple bill payments & wallet funding",
  color: "#059669",
  website: "saurinku.com",
  phone: "",
  logoDataUrl: null,
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return { r: 5, g: 150, b: 105 };
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function tint(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatAmount(amountKobo: number): string {
  const naira = amountKobo / 100;
  const hasKobo = amountKobo % 100 !== 0;
  return `₦${naira.toLocaleString("en-NG", {
    minimumFractionDigits: hasKobo ? 2 : 0,
    maximumFractionDigits: hasKobo ? 2 : 0,
  })}`;
}

function formatExpiry(value?: string | null): string {
  if (!value) return "No expiry date";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "No expiry date";
  return `Valid until ${d.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}`;
}

function fit(ctx: CanvasRenderingContext2D, value: string, maxWidth: number): string {
  if (ctx.measureText(value).width <= maxWidth) return value;
  let text = value;
  while (text.length > 4 && ctx.measureText(`${text}…`).width > maxWidth) {
    text = text.slice(0, -1);
  }
  return `${text}…`;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !line) {
      line = test;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function loadImage(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

type DrawOptions = {
  brand: CouponPdfBrand;
  guide: string[];
  title?: string;
  logo: HTMLImageElement | null;
  compact: boolean;
  mini: boolean;
  square: boolean;
};

function drawBrandHeader(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  opts: DrawOptions,
) {
  const compact = opts.compact;
  const mini = opts.mini;
  const logoSize = mini ? 15 : compact ? 24 : 42;
  let textX = x;
  if (opts.logo) {
    const ratio = opts.logo.width / Math.max(opts.logo.height, 1);
    const lw = ratio >= 1 ? logoSize : logoSize * ratio;
    const lh = ratio >= 1 ? logoSize / ratio : logoSize;
    ctx.drawImage(opts.logo, x, y + (logoSize - lh) / 2, lw, lh);
    textX = x + lw + (mini ? 5 : compact ? 8 : 12);
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = INK;
  ctx.font = `700 ${mini ? 8.5 : compact ? 12 : 17}px ${SANS}`;
  ctx.fillText(fit(ctx, opts.brand.name || "Saurinku Data", w - (textX - x) - 8), textX, y + (mini ? 5 : compact ? 7 : 11));
  if (opts.brand.tagline) {
    ctx.fillStyle = MUTED;
    ctx.font = `500 ${mini ? 5.2 : compact ? 7.5 : 9.5}px ${SANS}`;
    ctx.fillText(
      fit(ctx, opts.brand.tagline, w - (textX - x) - 8),
      textX,
      y + (mini ? 12 : compact ? 18 : 28),
    );
  }
}

function drawVoucher(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  coupon: CouponPdfCoupon,
  opts: DrawOptions,
) {
  const compact = opts.compact;
  const mini = opts.mini;
  const color = opts.brand.color || SAURINKU_PDF_BRAND.color;
  const pad = mini ? 9 : compact ? 14 : 32;

  // Card
  ctx.save();
  roundRect(ctx, x, y, w, h, mini ? 8 : compact ? 14 : 22);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.strokeStyle = tint(color, 0.35);
  ctx.lineWidth = mini ? 0.8 : compact ? 1 : 1.5;
  ctx.stroke();
  ctx.clip();

  // Top band
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, mini ? 3 : compact ? 6 : 10);

  // Soft corner glow
  const glow = ctx.createRadialGradient(x + w, y, 10, x + w, y, w * 0.65);
  glow.addColorStop(0, tint(color, 0.12));
  glow.addColorStop(1, tint(color, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h * 0.55);
  ctx.restore();

  // Brand header
  drawBrandHeader(ctx, x + pad, y + (mini ? 8 : compact ? 12 : 22), w - pad * 2, opts);

  // Label + amount
  let cursor = y + (mini ? 27 : compact ? 44 : 78);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = MUTED;
  ctx.font = `700 ${mini ? 5.2 : compact ? 7 : 9}px ${SANS}`;
  ctx.fillText("WALLET FUNDING COUPON", x + pad, cursor);

  cursor += mini ? 13 : compact ? 19 : 32;
  ctx.fillStyle = INK;
  ctx.font = `800 ${mini ? 16 : compact ? 23 : 38}px ${SANS}`;
  ctx.fillText(formatAmount(coupon.amountKobo), x + pad, cursor);

  cursor += mini ? 11 : compact ? 18 : 30;
  ctx.fillStyle = MUTED;
  ctx.font = `500 ${mini ? 5.2 : compact ? 7.5 : 10}px ${SANS}`;
  const metaParts = [formatExpiry(coupon.expiresAt)];
  if (coupon.eventName) metaParts.unshift(coupon.eventName);
  ctx.fillText(fit(ctx, metaParts.join(" · "), w - pad * 2), x + pad, cursor);

  // Code box
  cursor += mini ? 7 : compact ? 14 : 26;
  const boxH = mini ? 28 : compact ? 44 : 70;
  const boxX = x + pad;
  const boxW = w - pad * 2;
  ctx.save();
  roundRect(ctx, boxX, cursor, boxW, boxH, mini ? 6 : compact ? 10 : 14);
  ctx.fillStyle = tint(color, 0.07);
  ctx.fill();
  ctx.strokeStyle = tint(color, 0.55);
  ctx.lineWidth = mini ? 0.8 : compact ? 1 : 1.5;
  ctx.setLineDash(mini ? [3, 2] : compact ? [4, 3] : [6, 5]);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = MUTED;
  ctx.font = `700 ${mini ? 5 : compact ? 7 : 9}px ${SANS}`;
  ctx.fillText("COUPON CODE", boxX + boxW / 2, cursor + (mini ? 8 : compact ? 11 : 17));

  ctx.fillStyle = INK;
  ctx.font = `700 ${mini ? 10.5 : compact ? 15 : 23}px ${MONO}`;
  ctx.fillText(
    fit(ctx, coupon.code, boxW - (mini ? 10 : 20)),
    boxX + boxW / 2,
    cursor + boxH - (mini ? 9 : compact ? 14 : 23),
  );

  // Redeem guide
  cursor += boxH + (mini ? 7 : compact ? 14 : 28);
  ctx.textAlign = "left";
  ctx.fillStyle = color;
  ctx.font = `800 ${mini ? 6.2 : compact ? 9.5 : 13}px ${SANS}`;
  ctx.fillText("HOW TO REDEEM", x + pad, cursor);

  cursor += mini ? 9 : compact ? 17 : 26;
  const steps = opts.guide.length ? opts.guide : DEFAULT_COUPON_GUIDE;
  let stepFont = mini ? 5.4 : compact ? 8.2 : 11.5;
  let lineHeight = mini ? 6.8 : compact ? 11 : 16;
  let stepGap = mini ? 1.4 : compact ? 4 : 7;
  const minStepFont = mini ? 4.4 : 5.2;
  const numCol = mini ? 8.5 : compact ? 15 : 22;
  const textWidth = boxW - numCol - 4;
  const footerY = y + h - (mini ? 8 : compact ? 24 : 34);
  const available = footerY - (mini ? 5 : compact ? 14 : 20) - cursor;

  const measureGuide = () => {
    let total = 0;
    ctx.font = `500 ${stepFont}px ${SANS}`;
    for (const step of steps) {
      const count = Math.max(1, wrapLines(ctx, step, textWidth).length);
      total += count * lineHeight + stepGap;
    }
    return total;
  };
  let used = measureGuide();
  while (used > available && stepFont > minStepFont) {
    stepFont = Math.max(minStepFont, stepFont - 0.4);
    lineHeight = stepFont * 1.35;
    stepGap = Math.max(mini ? 1.1 : 2, stepFont * 0.45);
    used = measureGuide();
  }

  steps.forEach((step, index) => {
    const numX = x + pad + (mini ? 4 : compact ? 7 : 10);
    const numR = mini ? 4.2 : compact ? 6.5 : 9;
    ctx.textAlign = "center";
    ctx.fillStyle = tint(color, 0.14);
    ctx.beginPath();
    ctx.arc(numX, cursor, numR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.font = `700 ${Math.max(6, stepFont - 1.2)}px ${SANS}`;
    ctx.fillText(String(index + 1), numX, cursor + 0.5);

    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = `500 ${stepFont}px ${SANS}`;
    const lines = wrapLines(ctx, step, textWidth);
    let lineY = cursor;
    for (const line of lines) {
      ctx.fillText(line, x + pad + numCol, lineY);
      lineY += lineHeight;
    }
    cursor = lineY + stepGap;
  });

  // Footer: website, phone, custom-brand credit
  const footerParts: string[] = [];
  if (opts.brand.website) footerParts.push(opts.brand.website);
  if (opts.brand.phone) footerParts.push(opts.brand.phone);
  const footerLine = footerParts.join("  •  ");
  const credit =
    opts.brand.mode === "custom" ? "Powered by Saurinku Data" : "Fund your wallet fast with Saurinku Data";
  ctx.textAlign = "left";
  ctx.fillStyle = color;
  ctx.font = `700 ${mini ? 5 : compact ? 7.5 : 10}px ${SANS}`;
  ctx.fillText(fit(ctx, footerLine || credit, boxW), x + pad, footerY);
  if (footerLine) {
    ctx.textAlign = "right";
    ctx.fillStyle = FAINT;
    ctx.font = `500 ${mini ? 4.6 : compact ? 7 : 9}px ${SANS}`;
    ctx.fillText(credit, x + pad + boxW, footerY);
  }
}

function drawSquareVoucher(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  coupon: CouponPdfCoupon,
  opts: DrawOptions,
) {
  const color = opts.brand.color || SAURINKU_PDF_BRAND.color;
  const pad = 16;

  // Card
  ctx.save();
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.strokeStyle = tint(color, 0.35);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.clip();

  // Top band
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, 6);

  // Soft corner glow
  const glow = ctx.createRadialGradient(x + w, y, 10, x + w, y, w * 0.65);
  glow.addColorStop(0, tint(color, 0.12));
  glow.addColorStop(1, tint(color, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h * 0.55);
  ctx.restore();

  // Brand header
  drawBrandHeader(ctx, x + pad, y + 14, w - pad * 2, { ...opts, compact: true, mini: false });

  // Amount panel on the right
  const panelW = Math.round(w * 0.4);
  const panelX = x + w - pad - panelW;
  const panelY = y + 48;
  const panelH = 74;
  ctx.save();
  roundRect(ctx, panelX, panelY, panelW, panelH, 10);
  ctx.fillStyle = tint(color, 0.09);
  ctx.fill();
  ctx.strokeStyle = tint(color, 0.45);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = MUTED;
  ctx.font = `700 6.5px ${SANS}`;
  ctx.fillText("VALUE", panelX + panelW / 2, panelY + 15);
  ctx.fillStyle = INK;
  ctx.font = `800 20px ${SANS}`;
  ctx.fillText(fit(ctx, formatAmount(coupon.amountKobo), panelW - 12), panelX + panelW / 2, panelY + 43);

  // Left column: label + meta
  const leftX = x + pad;
  const leftW = panelX - leftX - 10;
  ctx.textAlign = "left";
  ctx.fillStyle = MUTED;
  ctx.font = `700 7px ${SANS}`;
  ctx.fillText("WALLET FUNDING COUPON", leftX, y + 60);
  if (coupon.eventName) {
    ctx.fillStyle = INK;
    ctx.font = `700 8px ${SANS}`;
    ctx.fillText(fit(ctx, coupon.eventName, leftW), leftX, y + 79);
  }
  ctx.fillStyle = MUTED;
  ctx.font = `500 7.5px ${SANS}`;
  ctx.fillText(fit(ctx, formatExpiry(coupon.expiresAt), leftW), leftX, y + (coupon.eventName ? 95 : 81));

  // Code box
  const boxX = x + pad;
  const boxW = w - pad * 2;
  const boxY = y + 132;
  const boxH = 46;
  ctx.save();
  roundRect(ctx, boxX, boxY, boxW, boxH, 10);
  ctx.fillStyle = tint(color, 0.07);
  ctx.fill();
  ctx.strokeStyle = tint(color, 0.55);
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = MUTED;
  ctx.font = `700 7px ${SANS}`;
  ctx.fillText("COUPON CODE", boxX + boxW / 2, boxY + 12);
  ctx.fillStyle = INK;
  ctx.font = `700 15px ${MONO}`;
  ctx.fillText(fit(ctx, coupon.code, boxW - 20), boxX + boxW / 2, boxY + 31);

  // Redeem guide
  let cursor = boxY + boxH + 14;
  ctx.textAlign = "left";
  ctx.fillStyle = color;
  ctx.font = `800 9.5px ${SANS}`;
  ctx.fillText("HOW TO REDEEM", x + pad, cursor);

  cursor += 16;
  const steps = opts.guide.length ? opts.guide : DEFAULT_COUPON_GUIDE;
  let stepFont = 8;
  let lineHeight = 11;
  let stepGap = 3.5;
  const minStepFont = 5.2;
  const numCol = 15;
  const textWidth = boxW - numCol - 4;
  const footerY = y + h - 22;
  const available = footerY - 12 - cursor;

  const measureGuide = () => {
    let total = 0;
    ctx.font = `500 ${stepFont}px ${SANS}`;
    for (const step of steps) {
      const count = Math.max(1, wrapLines(ctx, step, textWidth).length);
      total += count * lineHeight + stepGap;
    }
    return total;
  };
  let used = measureGuide();
  while (used > available && stepFont > minStepFont) {
    stepFont = Math.max(minStepFont, stepFont - 0.4);
    lineHeight = stepFont * 1.35;
    stepGap = Math.max(2, stepFont * 0.45);
    used = measureGuide();
  }

  steps.forEach((step, index) => {
    const numX = x + pad + 7;
    const numR = 6.5;
    ctx.textAlign = "center";
    ctx.fillStyle = tint(color, 0.14);
    ctx.beginPath();
    ctx.arc(numX, cursor, numR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.font = `700 ${Math.max(6, stepFont - 1.2)}px ${SANS}`;
    ctx.fillText(String(index + 1), numX, cursor + 0.5);

    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = `500 ${stepFont}px ${SANS}`;
    const lines = wrapLines(ctx, step, textWidth);
    let lineY = cursor;
    for (const line of lines) {
      ctx.fillText(line, x + pad + numCol, lineY);
      lineY += lineHeight;
    }
    cursor = lineY + stepGap;
  });

  // Footer
  const footerParts: string[] = [];
  if (opts.brand.website) footerParts.push(opts.brand.website);
  if (opts.brand.phone) footerParts.push(opts.brand.phone);
  const footerLine = footerParts.join("  •  ");
  const credit =
    opts.brand.mode === "custom" ? "Powered by Saurinku Data" : "Fund your wallet fast with Saurinku Data";
  ctx.textAlign = "left";
  ctx.fillStyle = color;
  ctx.font = `700 7.5px ${SANS}`;
  ctx.fillText(fit(ctx, footerLine || credit, boxW), x + pad, footerY, boxW);
  if (footerLine) {
    ctx.textAlign = "right";
    ctx.fillStyle = FAINT;
    ctx.font = `500 7px ${SANS}`;
    ctx.fillText(credit, x + pad + boxW, footerY);
  }
}

/**
 * 48-up card. The layout is packed so every text block stays as large as
 * possible: the label shares the code-box line, and the brand header, amount
 * panel, code box and footer use the smallest gaps that still read cleanly.
 */
function drawTinyVoucher(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  coupon: CouponPdfCoupon,
  opts: DrawOptions,
) {
  const color = opts.brand.color || SAURINKU_PDF_BRAND.color;
  const pad = 5;
  const innerW = w - pad * 2;
  const LABEL = 4.8;

  // Card
  ctx.save();
  roundRect(ctx, x, y, w, h, 5);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.strokeStyle = tint(color, 0.35);
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, 2.5);
  const glow = ctx.createRadialGradient(x + w, y, 6, x + w, y, w * 0.65);
  glow.addColorStop(0, tint(color, 0.12));
  glow.addColorStop(1, tint(color, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h * 0.55);
  ctx.restore();

  const leftX = x + pad;
  ctx.textBaseline = "middle";

  // Brand header: logo + name + tagline
  let textX = leftX;
  if (opts.logo) {
    const logoSize = 9;
    const ratio = opts.logo.width / Math.max(opts.logo.height, 1);
    const lw = ratio >= 1 ? logoSize : logoSize * ratio;
    const lh = ratio >= 1 ? logoSize / ratio : logoSize;
    ctx.drawImage(opts.logo, leftX, y + 4 + (logoSize - lh) / 2, lw, lh);
    textX = leftX + lw + 3;
  }
  const headW = innerW - (textX - leftX);
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = `700 7px ${SANS}`;
  ctx.fillText(fit(ctx, opts.brand.name || "Saurinku Data", headW), textX, y + 8.5);
  if (opts.brand.tagline) {
    ctx.fillStyle = MUTED;
    ctx.font = `500 ${LABEL}px ${SANS}`;
    ctx.fillText(fit(ctx, opts.brand.tagline, headW), textX, y + 15.5);
  }

  // Amount panel on the right hand side
  const panelW = 43;
  const panelX = x + w - pad - panelW;
  const panelY = y + 19;
  const panelH = 26;
  const leftW = panelX - leftX - 4;
  ctx.save();
  roundRect(ctx, panelX, panelY, panelW, panelH, 4);
  ctx.fillStyle = tint(color, 0.1);
  ctx.fill();
  ctx.strokeStyle = tint(color, 0.45);
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = MUTED;
  ctx.font = `700 ${LABEL}px ${SANS}`;
  ctx.fillText("VALUE", panelX + panelW / 2, panelY + 6.5);
  const amountText = formatAmount(coupon.amountKobo);
  let amountSize = 11;
  ctx.font = `800 ${amountSize}px ${SANS}`;
  while (amountSize > 6.5 && ctx.measureText(amountText).width > panelW - 4) {
    amountSize -= 0.5;
    ctx.font = `800 ${amountSize}px ${SANS}`;
  }
  ctx.fillStyle = INK;
  ctx.fillText(amountText, panelX + panelW / 2, panelY + 18.5);

  // Left column: event + expiry
  ctx.textAlign = "left";
  if (coupon.eventName) {
    ctx.fillStyle = INK;
    ctx.font = `700 5.4px ${SANS}`;
    ctx.fillText(fit(ctx, coupon.eventName, leftW), leftX, y + 27);
  }
  ctx.fillStyle = MUTED;
  ctx.font = `500 ${LABEL}px ${SANS}`;
  ctx.fillText(fit(ctx, formatExpiry(coupon.expiresAt), leftW), leftX, coupon.eventName ? y + 38 : y + 32.5);

  // Code box (full width): code label left, coupon label right
  const boxY = y + 48.5;
  const boxH = 15.5;
  ctx.save();
  roundRect(ctx, leftX, boxY, innerW, boxH, 4);
  ctx.fillStyle = tint(color, 0.07);
  ctx.fill();
  ctx.strokeStyle = tint(color, 0.55);
  ctx.lineWidth = 0.7;
  ctx.setLineDash([3, 2]);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = MUTED;
  ctx.font = `700 ${LABEL}px ${SANS}`;
  ctx.textAlign = "left";
  ctx.fillText("COUPON CODE", leftX + 3, boxY + 5);
  ctx.textAlign = "right";
  ctx.fillText(fit(ctx, "WALLET FUNDING COUPON", innerW - 6 - ctx.measureText("COUPON CODE").width), leftX + innerW - 3, boxY + 5);
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = `700 7.5px ${MONO}`;
  ctx.fillText(fit(ctx, coupon.code, innerW - 6), leftX + innerW / 2, boxY + 11.5);

  // Full redeem guide
  let cursor = y + 69.5;
  ctx.textAlign = "left";
  ctx.fillStyle = color;
  ctx.font = `800 5.6px ${SANS}`;
  ctx.fillText("HOW TO REDEEM", leftX, cursor);

  cursor += 6;
  const steps = opts.guide.length ? opts.guide : DEFAULT_COUPON_GUIDE;
  let stepFont = 6.6;
  let lineHeight = stepFont * 1.25;
  let stepGap = stepFont * 0.12;
  const minStepFont = LABEL;
  const numCol = 7.5;
  const textWidth = innerW - numCol - 2;
  const footerY = y + h - 7;
  const available = footerY - 3 - cursor;

  const measureGuide = () => {
    let total = 0;
    ctx.font = `500 ${stepFont}px ${SANS}`;
    for (const step of steps) {
      const count = Math.max(1, wrapLines(ctx, step, textWidth).length);
      total += count * lineHeight + stepGap;
    }
    return total;
  };
  let used = measureGuide();
  while (used > available && stepFont > minStepFont) {
    stepFont = Math.max(minStepFont, stepFont - 0.2);
    lineHeight = stepFont * 1.25;
    stepGap = Math.max(0.5, stepFont * 0.12);
    used = measureGuide();
  }

  steps.forEach((step, index) => {
    const numX = leftX + 3;
    const numR = 3;
    ctx.textAlign = "center";
    ctx.fillStyle = tint(color, 0.16);
    ctx.beginPath();
    ctx.arc(numX, cursor, numR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.font = `700 ${Math.max(LABEL, stepFont - 1.2)}px ${SANS}`;
    ctx.fillText(String(index + 1), numX, cursor + 0.2);

    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = `500 ${stepFont}px ${SANS}`;
    const lines = wrapLines(ctx, step, textWidth);
    let lineY = cursor;
    for (const line of lines) {
      ctx.fillText(line, leftX + numCol, lineY);
      lineY += lineHeight;
    }
    cursor = lineY + stepGap;
  });

  // Footer: website/phone and credit
  const footerParts: string[] = [];
  if (opts.brand.website) footerParts.push(opts.brand.website);
  if (opts.brand.phone) footerParts.push(opts.brand.phone);
  const footerLine = footerParts.join("  •  ");
  const credit =
    opts.brand.mode === "custom" ? "Powered by Saurinku Data" : "Saurinku Data";
  ctx.textAlign = "left";
  ctx.fillStyle = color;
  ctx.font = `700 ${LABEL}px ${SANS}`;
  if (footerLine) {
    ctx.fillText(fit(ctx, footerLine, innerW), leftX, footerY);
  } else {
    ctx.fillText(fit(ctx, credit, innerW), leftX, footerY);
  }
  if (footerLine) {
    ctx.textAlign = "right";
    ctx.fillStyle = FAINT;
    ctx.font = `500 ${LABEL}px ${SANS}`;
    ctx.fillText(fit(ctx, credit, innerW * 0.5), leftX + innerW, footerY);
  }
}

function drawPage(
  coupons: CouponPdfCoupon[],
  opts: DrawOptions,
  layout: "one" | "four" | "twelve" | "twentyfour" | "fortyeight",
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W * SCALE;
  canvas.height = PAGE_H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  if (layout === "fortyeight") {
    // 48 almost-square coupons on an A4 page (6 x 8), amount on the right.
    const margin = 16;
    const gap = 5;
    const cols = 6;
    const rows = 8;
    const top = 14;
    const bottomPad = 24;
    const cardW = (PAGE_W - margin * 2 - gap * (cols - 1)) / cols;
    const cardH = (PAGE_H - top - bottomPad - gap * (rows - 1)) / rows;
    coupons.slice(0, cols * rows).forEach((coupon, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = margin + col * (cardW + gap);
      const y = top + row * (cardH + gap);
      drawTinyVoucher(ctx, x, y, cardW, cardH, coupon, opts);
      ctx.save();
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 0.5;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(x - gap / 2, y - gap / 2, cardW + gap, cardH + gap);
      ctx.restore();
    });
    ctx.textAlign = "center";
    ctx.fillStyle = FAINT;
    ctx.font = `500 7px ${SANS}`;
    ctx.fillText(
      opts.title || (opts.brand.mode === "custom" ? `Powered by Saurinku Data` : "Saurinku Data coupons"),
      PAGE_W / 2,
      PAGE_H - 10,
    );
  } else if (layout === "four") {
    // Four almost-square coupons on an A4 page (2 x 2).
    const margin = 40;
    const gap = 22;
    const cardW = (PAGE_W - margin * 2 - gap) / 2;
    const cardH = cardW - 6;
    const totalH = cardH * 2 + gap;
    const top = (PAGE_H - totalH) / 2 - 18;
    coupons.slice(0, 4).forEach((coupon, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const x = margin + col * (cardW + gap);
      const y = top + row * (cardH + gap);
      drawSquareVoucher(ctx, x, y, cardW, cardH, coupon, opts);
      ctx.save();
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(x - gap / 2, y - gap / 2, cardW + gap, cardH + gap);
      ctx.restore();
    });
    ctx.textAlign = "center";
    ctx.fillStyle = FAINT;
    ctx.font = `500 8px ${SANS}`;
    ctx.fillText(
      opts.title || (opts.brand.mode === "custom" ? `Powered by Saurinku Data` : "Saurinku Data coupons"),
      PAGE_W / 2,
      PAGE_H - 12,
    );
  } else if (layout !== "one") {
    const twentyfour = layout === "twentyfour";
    const twelve = layout === "twelve";
    const cols = twentyfour ? 4 : twelve ? 3 : 2;
    const rows = twentyfour ? 6 : twelve ? 4 : 2;
    const margin = twentyfour ? 18 : twelve ? 22 : 30;
    const gap = twentyfour ? 8 : twelve ? 10 : 18;
    const top = twentyfour ? 16 : twelve ? 18 : margin;
    const bottomPad = twentyfour ? 34 : twelve ? 26 : margin;
    const cardW = (PAGE_W - margin * 2 - gap * (cols - 1)) / cols;
    const cardH = (PAGE_H - top - bottomPad - gap * (rows - 1)) / rows;
    coupons.slice(0, cols * rows).forEach((coupon, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = margin + col * (cardW + gap);
      const y = top + row * (cardH + gap);
      drawVoucher(ctx, x, y, cardW, cardH, coupon, opts);
      // Cut line hint
      ctx.save();
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(x - gap / 2, y - gap / 2, cardW + gap, cardH + gap);
      ctx.restore();
    });
    // Tiny centered guide note at page bottom edge
    ctx.textAlign = "center";
    ctx.fillStyle = FAINT;
    ctx.font = `500 8px ${SANS}`;
    ctx.fillText(
      opts.title || (opts.brand.mode === "custom" ? `Powered by Saurinku Data` : "Saurinku Data coupons"),
      PAGE_W / 2,
      PAGE_H - 12,
    );
  } else {
    const coupon = coupons[0];
    if (coupon) {
      // Smaller voucher card, centered on the page.
      const cardW = PAGE_W - 170;
      const cardH = PAGE_H - 220;
      const cardX = (PAGE_W - cardW) / 2;
      const cardY = 110;
      drawVoucher(ctx, cardX, cardY, cardW, cardH, coupon, opts);
      // Cut line hint
      ctx.save();
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      roundRect(ctx, cardX - 12, cardY - 12, cardW + 24, cardH + 24, 12);
      ctx.stroke();
      ctx.restore();
      ctx.textAlign = "center";
      ctx.fillStyle = FAINT;
      ctx.font = `500 9px ${SANS}`;
      ctx.fillText(
        "Keep this coupon safe. Each code can be used only once.",
        PAGE_W / 2,
        PAGE_H - 58,
      );
    }
  }

  return canvas;
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error("Could not render the coupon image"));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      "image/jpeg",
      0.93,
    );
  });
}

type PdfImagePage = { jpeg: Uint8Array; width: number; height: number };

function jpegPagesToPdf(pages: PdfImagePage[]): Blob {
  const encoder = new TextEncoder();
  const pageWidth = PAGE_W_PT;
  const pageHeight = PAGE_H_PT;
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

  const pageIds = pages.map((_, i) => 3 + i * 3);
  startObject(2);
  write(
    `2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>\nendobj\n`,
  );

  pages.forEach((page, i) => {
    const pageId = 3 + i * 3;
    const imageId = pageId + 1;
    const contentId = pageId + 2;

    startObject(pageId);
    write(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
        `/Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`,
    );

    startObject(imageId);
    write(
      `${imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`,
    );
    write(page.jpeg);
    write("\nendstream\nendobj\n");

    startObject(contentId);
    write(`${contentId} 0 obj\n<< /Length ${content.length} >>\nstream\n`);
    write(content);
    write("\nendstream\nendobj\n");
  });

  const maxId = 2 + pages.length * 3;
  const xrefStart = length;
  let xref = `xref\n0 ${maxId + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= maxId; id++) {
    xref += `${String(objectOffsets[id] ?? 0).padStart(10, "0")} 00000 n \n`;
  }
  write(xref);
  write(
    `trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`,
  );

  return new Blob(parts, { type: "application/pdf" });
}

export async function buildCouponPdf(options: CouponPdfOptions): Promise<Blob> {
  if (!options.coupons.length) throw new Error("Select at least one coupon.");
  const brand: CouponPdfBrand = {
    ...SAURINKU_PDF_BRAND,
    ...options.brand,
    mode: options.brand.mode === "custom" ? "custom" : "saurinku",
    color: options.brand.color || SAURINKU_PDF_BRAND.color,
  };
  if (brand.mode === "saurinku") {
    brand.name = SAURINKU_PDF_BRAND.name;
    brand.tagline = SAURINKU_PDF_BRAND.tagline;
    brand.website = SAURINKU_PDF_BRAND.website;
  }
  const logo = await loadImage(brand.logoDataUrl);
  const guide = options.guide.map((g) => g.trim()).filter(Boolean);
  const perPage =
    options.layout === "fortyeight"
      ? 48
      : options.layout === "twentyfour"
        ? 24
        : options.layout === "twelve"
          ? 12
          : options.layout === "four"
            ? 4
            : 1;
  const pages: PdfImagePage[] = [];

  for (let i = 0; i < options.coupons.length; i += perPage) {
    const chunk = options.coupons.slice(i, i + perPage);
    const canvas = drawPage(
      chunk,
      {
        brand,
        guide,
        title: options.title,
        logo,
        compact: options.layout !== "one",
        mini: options.layout === "twentyfour",
        square: options.layout === "four",
      },
      options.layout,
    );
    const jpeg = await canvasToJpeg(canvas);
    pages.push({ jpeg, width: canvas.width, height: canvas.height });
    canvas.width = 0;
    canvas.height = 0;
  }

  return jpegPagesToPdf(pages);
}
