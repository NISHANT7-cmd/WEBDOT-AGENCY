import { jsPDF } from 'jspdf';
import { Quotation } from '../types';

export function formatPdfCurrency(amount: number, currency: 'USD' | 'INR' = 'USD'): string {
  const safeVal = Number(amount || 0).toLocaleString();
  return currency === 'INR' ? `Rs. ${safeVal}` : `$${safeVal}`;
}

export function formatUiCurrency(amount: number, currency: 'USD' | 'INR' = 'USD'): string {
  const safeVal = Number(amount || 0).toLocaleString();
  return currency === 'INR' ? `₹${safeVal}` : `$${safeVal}`;
}

const QUOTATION_BANNER_LOGO_URL = '/assets/aistudio/webdot_539e8d2d.png';

interface CachedPdfLogo {
  dataUrl: string;
  aspectRatio: number;
}

let cachedPdfLogoPromise: Promise<CachedPdfLogo | null> | null = null;

async function loadQuotationBannerLogo(): Promise<CachedPdfLogo | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }
  if (cachedPdfLogoPromise) {
    return cachedPdfLogoPromise;
  }

  cachedPdfLogoPromise = new Promise<CachedPdfLogo | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(null);
          return;
        }

        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = w;
        srcCanvas.height = h;
        const srcCtx = srcCanvas.getContext('2d');
        if (!srcCtx) {
          resolve(null);
          return;
        }
        srcCtx.drawImage(img, 0, 0);

        // Trim excessive white/transparent outer margin so the banner logo stays crisp and legible
        let minX = w;
        let minY = h;
        let maxX = -1;
        let maxY = -1;
        try {
          const pixels = srcCtx.getImageData(0, 0, w, h).data;
          for (let py = 0; py < h; py++) {
            for (let px = 0; px < w; px++) {
              const idx = (py * w + px) * 4;
              const r = pixels[idx];
              const g = pixels[idx + 1];
              const b = pixels[idx + 2];
              const a = pixels[idx + 3];
              const isVisibleNonWhite = a > 15 && (r < 245 || g < 245 || b < 245);
              if (isVisibleNonWhite) {
                if (px < minX) minX = px;
                if (py < minY) minY = py;
                if (px > maxX) maxX = px;
                if (py > maxY) maxY = py;
              }
            }
          }
        } catch {
          // If pixel inspection fails, use full canvas bounds
        }

        const hasValidBounds = maxX >= minX && maxY >= minY;
        const pad = 8;
        const cropX = hasValidBounds ? Math.max(0, minX - pad) : 0;
        const cropY = hasValidBounds ? Math.max(0, minY - pad) : 0;
        const cropW = hasValidBounds ? Math.min(w - cropX, maxX - minX + 1 + pad * 2) : w;
        const cropH = hasValidBounds ? Math.min(h - cropY, maxY - minY + 1 + pad * 2) : h;

        const outCanvas = document.createElement('canvas');
        outCanvas.width = cropW;
        outCanvas.height = cropH;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          resolve(null);
          return;
        }
        outCtx.fillStyle = '#ffffff';
        outCtx.fillRect(0, 0, cropW, cropH);
        outCtx.drawImage(srcCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

        resolve({
          dataUrl: outCanvas.toDataURL('image/png'),
          aspectRatio: cropW / Math.max(1, cropH)
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = QUOTATION_BANNER_LOGO_URL;
  });

  return cachedPdfLogoPromise;
}

// Vector Icon Helpers (sharp at any PDF zoom level)
function drawMailIcon(doc: jsPDF, x: number, y: number, color: [number, number, number]) {
  doc.setFillColor(...color);
  doc.roundedRect(x, y, 3.8, 2.8, 0.4, 0.4, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.32);
  doc.line(x + 0.3, y + 0.4, x + 1.9, y + 1.65);
  doc.line(x + 3.5, y + 0.4, x + 1.9, y + 1.65);
}

function drawGlobeIcon(doc: jsPDF, x: number, y: number, color: [number, number, number]) {
  const cx = x + 1.9;
  const cy = y + 1.6;
  const r = 1.65;
  doc.setDrawColor(...color);
  doc.setLineWidth(0.32);
  doc.circle(cx, cy, r, 'S');
  doc.ellipse(cx, cy, 0.78, r, 'S');
  doc.line(cx - r, cy, cx + r, cy);
}

function drawDocCardIcon(doc: jsPDF, x: number, y: number, color: [number, number, number]) {
  doc.setFillColor(...color);
  doc.roundedRect(x, y, 3.6, 4.4, 0.5, 0.5, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.3);
  doc.line(x + 0.8, y + 1.4, x + 2.8, y + 1.4);
  doc.line(x + 0.8, y + 2.3, x + 2.8, y + 2.3);
  doc.line(x + 0.8, y + 3.2, x + 2.1, y + 3.2);
}

function drawUserCardIcon(doc: jsPDF, x: number, y: number, color: [number, number, number]) {
  doc.setFillColor(...color);
  doc.circle(x + 1.9, y + 1.35, 1.05, 'F');
  doc.roundedRect(x + 0.25, y + 2.7, 3.3, 1.7, 0.8, 0.8, 'F');
}

function drawHostingCloudIcon(doc: jsPDF, x: number, y: number, color: [number, number, number]) {
  // Server rack behind
  doc.setDrawColor(...color);
  doc.setFillColor(240, 247, 255);
  doc.setLineWidth(0.45);
  doc.roundedRect(x, y, 6.2, 7.6, 0.8, 0.8, 'FD');
  doc.line(x, y + 2.6, x + 6.2, y + 2.6);
  doc.line(x, y + 5.2, x + 6.2, y + 5.2);
  doc.setFillColor(...color);
  doc.circle(x + 1.3, y + 1.3, 0.35, 'F');
  doc.circle(x + 2.3, y + 1.3, 0.35, 'F');
  doc.circle(x + 1.3, y + 3.9, 0.35, 'F');
  doc.circle(x + 2.3, y + 3.9, 0.35, 'F');

  // Foreground cloud silhouette
  doc.setFillColor(240, 247, 255);
  doc.setDrawColor(...color);
  doc.circle(x + 6.8, y + 5.8, 1.8, 'FD');
  doc.circle(x + 5.3, y + 6.4, 1.35, 'FD');
  doc.circle(x + 8.3, y + 6.4, 1.35, 'FD');
  doc.setFillColor(240, 247, 255);
  doc.rect(x + 4.9, y + 6.1, 3.8, 1.6, 'F');
  doc.line(x + 5.1, y + 7.75, x + 8.5, y + 7.75);
}

function drawSectionAccent(doc: jsPDF, x: number, y: number, height: number, color: [number, number, number]) {
  doc.setFillColor(...color);
  doc.roundedRect(x, y, 1.5, height, 0.7, 0.7, 'F');
}

function drawCornerDecorationsAndFooter(
  doc: jsPDF,
  pageNumber: number,
  totalPages: number,
  navy: [number, number, number],
  royalBlue: [number, number, number],
  softSky: [number, number, number]
) {
  // Top-right diagonal architectural accent ribbons
  doc.setFillColor(...softSky);
  doc.triangle(162, 0, 184, 0, 210, 26, 'F');
  doc.triangle(162, 0, 210, 26, 210, 40, 'F');

  doc.setFillColor(...navy);
  doc.triangle(184, 0, 210, 0, 210, 26, 'F');

  doc.setDrawColor(...royalBlue);
  doc.setLineWidth(0.35);
  doc.line(174, 0, 210, 36);

  // Bottom-left diagonal architectural accent ribbons
  doc.setFillColor(...softSky);
  doc.triangle(0, 255, 0, 272, 26, 297, 'F');
  doc.triangle(0, 255, 26, 297, 40, 297, 'F');

  doc.setFillColor(...navy);
  doc.triangle(0, 273, 0, 297, 24, 297, 'F');

  doc.setDrawColor(...royalBlue);
  doc.setLineWidth(0.35);
  doc.line(0, 263, 34, 297);

  // Bottom executive footer tagline with flanking horizontal hairlines
  const footerY = 285;
  doc.setDrawColor(...navy);
  doc.setLineWidth(0.3);
  doc.line(26, footerY - 1, 56, footerY - 1);
  doc.line(154, footerY - 1, 195, footerY - 1);

  doc.setFont('helvetica', 'bolditalic');
  doc.setFontSize(7.5);
  doc.setTextColor(...navy);
  doc.text("LET'S BUILD SOMETHING EXTRAORDINARY TOGETHER", 105, footerY, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Page ${pageNumber} of ${totalPages}`, 195, 291, { align: 'right' });
}

export async function generateQuotationPDF(quotation: Quotation): Promise<void> {
  const logoAsset = await loadQuotationBannerLogo();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const currency: 'USD' | 'INR' = quotation.currency || 'USD';
  const currencyLabel = currency === 'INR' ? 'INR' : 'USD';

  // Executive Palette inspired by attached WEBDot Quotation layout
  const navy: [number, number, number] = [11, 37, 69]; // Deep Executive Navy (#0b2545)
  const royalBlue: [number, number, number] = [18, 78, 163]; // Brand Cobalt Blue (#124ea3)
  const softBlueHeader: [number, number, number] = [232, 241, 253]; // Tinted card header (#e8f1fd)
  const softSkyBg: [number, number, number] = [240, 247, 255]; // Soft blue callout fill (#f0f7ff)
  const cardBorder: [number, number, number] = [203, 213, 225]; // Hairline border (#cbd5e1)
  const blueBorder: [number, number, number] = [125, 173, 232]; // Accent box border (#7dade8)
  const textColor: [number, number, number] = [30, 41, 59]; // Crisp dark slate (#1e293b)
  const mutedText: [number, number, number] = [71, 85, 105]; // Secondary slate (#475569)

  const pageBottomLimit = 272;

  const ensureSpace = (neededHeight: number): number => {
    if (y + neededHeight > pageBottomLimit) {
      doc.addPage();
      y = 20;
    }
    return y;
  };

  let y = 11;

  // 1. HEADER ZONE: Large Banner Logo + Vertical Divider + Vector Contact Info
  if (logoAsset) {
    let logoHeight = 16;
    let logoWidth = logoHeight * logoAsset.aspectRatio;
    if (logoWidth > 76) {
      logoWidth = 76;
      logoHeight = logoWidth / logoAsset.aspectRatio;
    }
    doc.addImage(logoAsset.dataUrl, 'PNG', 15, y, logoWidth, logoHeight, undefined, 'FAST');
  } else {
    doc.setFillColor(...navy);
    doc.roundedRect(15, y + 2, 46, 12, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.text('WEBDot', 22, y + 9.5);
  }

  // Vertical divider
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  doc.line(95, y + 2.5, 95, y + 15.5);

  // Contact Details with Crisp Vector Icons
  drawMailIcon(doc, 102, y + 4.2, navy);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...navy);
  doc.text('hello@webdot.agency', 108, y + 6.6);

  drawGlobeIcon(doc, 102, y + 9.8, navy);
  doc.text('https://webdot.agency', 108, y + 12.6);

  y = 33;

  // Full-width horizontal header hairline
  doc.setDrawColor(...navy);
  doc.setLineWidth(0.45);
  doc.line(15, y, 195, y);

  y += 9.5;

  // 2. TITLE ROW: Two-tone "PROJECT QUOTATION" + Prepared By
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19.5);
  doc.setTextColor(...navy);
  const firstWord = 'PROJECT ';
  doc.text(firstWord, 15, y);
  const firstWordWidth = doc.getTextWidth(firstWord);
  doc.setTextColor(...royalBlue);
  doc.text('QUOTATION', 15 + firstWordWidth, y);

  // Short underline bar under "PROJECT"
  doc.setFillColor(...royalBlue);
  doc.rect(15, y + 2.2, 23, 1, 'F');

  const preparedByText = quotation.createdByEmployeeName
    ? `Prepared by: ${quotation.createdByEmployeeName}${quotation.createdByEmployeeCode ? ` (${quotation.createdByEmployeeCode})` : ''}`
    : 'Prepared by: WEBDot Executive Desk';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...mutedText);
  doc.text(preparedByText, 195, y - 0.5, { align: 'right' });

  y += 8.5;

  // 3. METADATA CARDS: Side-by-side rounded info cards
  const cardWidth = 87;
  const cardHeight = 33.5;
  const leftCardX = 15;
  const rightCardX = 108;

  // Left card: QUOTATION DETAILS
  doc.setFillColor(250, 252, 255);
  doc.setDrawColor(...cardBorder);
  doc.setLineWidth(0.3);
  doc.roundedRect(leftCardX, y, cardWidth, cardHeight, 2.5, 2.5, 'FD');
  doc.setFillColor(...softBlueHeader);
  doc.roundedRect(leftCardX + 0.2, y + 0.2, cardWidth - 0.4, 9, 2.3, 2.3, 'F');
  doc.rect(leftCardX + 0.2, y + 5, cardWidth - 0.4, 4.4, 'F');
  doc.setDrawColor(215, 227, 244);
  doc.line(leftCardX, y + 9.4, leftCardX + cardWidth, y + 9.4);

  drawDocCardIcon(doc, leftCardX + 4, y + 2.4, navy);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...navy);
  doc.text('QUOTATION DETAILS', leftCardX + 10.5, y + 6.1);

  const metaRowsLeft = [
    ['Quotation ID', quotation.id || '-'],
    ['Date Issued', quotation.date || '-'],
    ['Valid Until', quotation.validUntil || '-']
  ];
  metaRowsLeft.forEach(([label, val], idx) => {
    const ry = y + 15.2 + idx * 6.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...textColor);
    doc.text(label, leftCardX + 4.5, ry);
    doc.setFont('helvetica', 'normal');
    doc.text(':', leftCardX + 27.5, ry);
    const clippedVal = doc.splitTextToSize(String(val), cardWidth - 35)[0] || '';
    doc.text(clippedVal, leftCardX + 31, ry);
  });

  // Right card: PREPARED FOR CLIENT
  doc.setFillColor(250, 252, 255);
  doc.setDrawColor(...cardBorder);
  doc.setLineWidth(0.3);
  doc.roundedRect(rightCardX, y, cardWidth, cardHeight, 2.5, 2.5, 'FD');
  doc.setFillColor(...softBlueHeader);
  doc.roundedRect(rightCardX + 0.2, y + 0.2, cardWidth - 0.4, 9, 2.3, 2.3, 'F');
  doc.rect(rightCardX + 0.2, y + 5, cardWidth - 0.4, 4.4, 'F');
  doc.setDrawColor(215, 227, 244);
  doc.line(rightCardX, y + 9.4, rightCardX + cardWidth, y + 9.4);

  drawUserCardIcon(doc, rightCardX + 4, y + 2.4, navy);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...navy);
  doc.text('PREPARED FOR CLIENT', rightCardX + 10.5, y + 6.1);

  const metaRowsRight = [
    ['Client Name', quotation.clientName || '-'],
    ['Company', quotation.clientCompany || 'Independent'],
    ['Email', quotation.clientEmail || 'N/A']
  ];
  metaRowsRight.forEach(([label, val], idx) => {
    const ry = y + 15.2 + idx * 6.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...textColor);
    doc.text(label, rightCardX + 4.5, ry);
    doc.setFont('helvetica', 'normal');
    doc.text(':', rightCardX + 27.5, ry);
    const clippedVal = doc.splitTextToSize(String(val), cardWidth - 35)[0] || '';
    doc.text(clippedVal, rightCardX + 31, ry);
  });

  y += cardHeight + 8.5;

  // 4. PROJECT TARGET HEADING WITH VERTICAL ACCENT BAR
  const targetPrefix = 'Project Target: ';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  const prefixWidth = doc.getTextWidth(targetPrefix);
  const wrappedTargetName = doc.splitTextToSize(quotation.projectName || 'Custom Digital Solution', 173 - prefixWidth);

  drawSectionAccent(doc, 15, y - 4, 5.2, royalBlue);
  doc.setTextColor(...navy);
  doc.text(targetPrefix, 19.5, y);
  doc.setTextColor(...royalBlue);
  doc.text(wrappedTargetName, 19.5 + prefixWidth, y);

  y += Math.max(7.5, wrappedTargetName.length * 5 + 2.5);

  // 5. SCOPE DESCRIPTION & ESTIMATED COST TABLE
  const tableHeaderH = 9.5;
  doc.setFillColor(...navy);
  doc.roundedRect(15, y, 180, tableHeaderH, 2, 2, 'F');
  doc.rect(15, y + 5, 180, 4.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('SCOPE DESCRIPTION (ONE-TIME DEVELOPMENT)', 20, y + 6.2);
  doc.text(`ESTIMATED COST (${currencyLabel})`, 190, y + 6.2, { align: 'right' });

  y += tableHeaderH;

  const items = quotation.items && quotation.items.length > 0 ? quotation.items : [];
  const itemsSubtotal = items.reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0);
  const rawDiscount = Math.max(0, Number(quotation.discount || 0));
  const inferredSubtotal = itemsSubtotal > 0
    ? itemsSubtotal
    : Math.max(0, Number(quotation.totalAmount || 0)) + rawDiscount;
  const grossSubtotal = Math.max(0, Number(quotation.subtotalAmount ?? inferredSubtotal));
  const discountVal = Math.min(rawDiscount, grossSubtotal);
  const netTotal = discountVal > 0
    ? Math.max(0, grossSubtotal - discountVal)
    : Math.max(0, Number(quotation.totalAmount ?? grossSubtotal));

  items.forEach((item, index) => {
    const wrappedDesc = doc.splitTextToSize(item.description || '-', 126);
    const rowHeight = Math.max(9, wrappedDesc.length * 4.4 + 4.5);
    if (y + rowHeight > pageBottomLimit - 16) {
      doc.addPage();
      y = 20;
    }

    // Row fill & subtle side/bottom border
    if (index % 2 === 1) {
      doc.setFillColor(250, 252, 255);
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.setDrawColor(...cardBorder);
    doc.setLineWidth(0.25);
    doc.rect(15, y, 180, rowHeight, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...textColor);
    doc.text(wrappedDesc, 20, y + 5.8);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...navy);
    doc.text(formatPdfCurrency(item.amount, currency), 190, y + 5.8, { align: 'right' });

    y += rowHeight;
  });

  // Subtotal & Discount Allowed breakdown rows (rendered whenever a discount is applied)
  if (discountVal > 0) {
    const subRowH = 9;
    ensureSpace(subRowH * 2 + 18);

    // Subtotal (Gross)
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(...cardBorder);
    doc.setLineWidth(0.25);
    doc.rect(15, y, 180, subRowH, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.6);
    doc.setTextColor(...mutedText);
    doc.text('Subtotal (One-Time Scope)', 20, y + 5.8);
    doc.setTextColor(...navy);
    doc.text(formatPdfCurrency(grossSubtotal, currency), 190, y + 5.8, { align: 'right' });
    y += subRowH;

    // Discount Allowed
    const emeraldText: [number, number, number] = [4, 120, 87]; // #047857
    doc.setFillColor(240, 253, 244); // #f0fdf4
    doc.setDrawColor(187, 247, 208); // #bbf7d0
    doc.setLineWidth(0.28);
    doc.rect(15, y, 180, subRowH, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...emeraldText);
    doc.text('Discount Allowed', 20, y + 5.8);
    doc.text(`- ${formatPdfCurrency(discountVal, currency)}`, 190, y + 5.8, { align: 'right' });
    y += subRowH;
  }

  // Total One-Time Development Summary Footer Band
  const summaryH = 15.5;
  ensureSpace(summaryH + 4);
  doc.setFillColor(...softBlueHeader);
  doc.setDrawColor(...blueBorder);
  doc.setLineWidth(0.35);
  doc.roundedRect(15, y, 180, summaryH, 2, 2, 'FD');
  doc.rect(15, y, 180, 4, 'FD');
  // Redraw clean top border line
  doc.setFillColor(...softBlueHeader);
  doc.rect(15.2, y + 0.2, 179.6, summaryH - 2.2, 'F');

  // Vertical separator between label & total price
  doc.setDrawColor(...blueBorder);
  doc.setLineWidth(0.35);
  doc.line(143, y + 2.5, 143, y + summaryH - 2.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...navy);
  doc.text('TOTAL ONE-TIME DEVELOPMENT BUDGET', 79, y + 6.5, { align: 'center' });

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.4);
  doc.setTextColor(...mutedText);
  doc.text(
    discountVal > 0
      ? '(Net one-time payment after discount for design, development & deployment)'
      : '(One-time payment for website design, development & deployment)',
    79,
    y + 11.3,
    { align: 'center' }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...royalBlue);
  doc.text(formatPdfCurrency(netTotal, currency), 169, y + 9.6, { align: 'center' });

  y += summaryH + 10;

  // 6. PAYMENT MILESTONES & SCHEDULE (WITH VERTICAL TIMELINE RAIL)
  const milestones = quotation.paymentMilestones || [];
  if (milestones.length > 0) {
    const rawMilestonesSum = milestones.reduce((s, m) => s + (Number(m.amount) || 0), 0);
    const shouldRecalcMilestones = discountVal > 0 && Math.abs(rawMilestonesSum - netTotal) > 5;

    ensureSpace(22);
    drawSectionAccent(doc, 15, y - 4, 5, royalBlue);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...navy);
    doc.text('PAYMENT MILESTONES & SCHEDULE', 19.5, y);

    y += 7.5;

    const milestoneDotCenters: number[] = [];
    const railX = 21;

    milestones.forEach((milestone, idx) => {
      const descLines = doc.splitTextToSize(milestone.description || '', 114);
      const blockH = Math.max(12, descLines.length * 4 + 7);
      ensureSpace(blockH + 2);

      const dotY = y - 1.2;
      if (idx === 0 || dotY > (milestoneDotCenters[milestoneDotCenters.length - 1] ?? 0)) {
        milestoneDotCenters.push(dotY);
      }

      // Draw vertical connector from previous dot on the same page
      if (milestoneDotCenters.length >= 2) {
        const prevDotY = milestoneDotCenters[milestoneDotCenters.length - 2];
        if (dotY - prevDotY < 60 && dotY > prevDotY) {
          doc.setDrawColor(...blueBorder);
          doc.setLineWidth(0.35);
          doc.line(railX, prevDotY, railX, dotY);
        }
      }

      // Solid Royal Blue Timeline Dot
      doc.setFillColor(...royalBlue);
      doc.circle(railX, dotY, 1.35, 'F');

      // Title + percentage
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(...navy);
      doc.text(`${milestone.label} (${milestone.percentage}%)`, 29.5, y);

      const effectiveMilestoneAmt = shouldRecalcMilestones
        ? Math.round((netTotal * (Number(milestone.percentage) || 0)) / 100)
        : Number(milestone.amount || 0);

      // Right-aligned soft-blue pill box for milestone amount
      doc.setFillColor(...softBlueHeader);
      doc.roundedRect(156, y - 4.2, 39, 7.2, 1.8, 1.8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...royalBlue);
      doc.text(formatPdfCurrency(effectiveMilestoneAmt, currency), 175.5, y + 0.4, { align: 'center' });

      // Description
      y += 4.3;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...mutedText);
      if (descLines.length > 0) {
        doc.text(descLines, 29.5, y);
      }

      y += Math.max(4.5, descLines.length * 3.9) + 3.2;
    });

    y += 3.5;
  }

  // 7. TERMS & CONDITIONS
  if (quotation.terms && quotation.terms.length > 0) {
    ensureSpace(18);
    drawSectionAccent(doc, 15, y - 4, 5, royalBlue);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...navy);
    doc.text('TERMS & CONDITIONS', 19.5, y);

    y += 7;

    quotation.terms.forEach((term, idx) => {
      const lines = doc.splitTextToSize(term || '', 170);
      const itemH = lines.length * 4 + 2;
      ensureSpace(itemH + 2);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.3);
      doc.setTextColor(...navy);
      doc.text(`${idx + 1}.`, 16.5, y);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...textColor);
      doc.text(lines, 22, y);

      y += itemH;
    });

    y += 3;
  }

  // 8. ADDITIONAL NOTES (OPTIONAL)
  if (quotation.notes && quotation.notes.trim()) {
    const noteLines = doc.splitTextToSize(quotation.notes.trim(), 172);
    ensureSpace(14 + noteLines.length * 4);

    drawSectionAccent(doc, 15, y - 4, 5, royalBlue);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...navy);
    doc.text('ADDITIONAL PROJECT NOTES', 19.5, y);

    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...textColor);
    doc.text(noteLines, 16.5, y);
    y += noteLines.length * 4 + 5;
  }

  // 9. YEARLY WEBSITE CONTINUATION & HOSTING FEES CALLOUT CARD (AT END OF QUOTATION)
  const hostingFee = Number(quotation.yearlyHostingFee ?? (currency === 'INR' ? 4999 : 240));
  const hostingLabel =
    quotation.yearlyHostingLabel?.trim() ||
    'Annual Cloud Hosting, SSL & Website Continuation Fee';
  const hostingNote =
    quotation.yearlyHostingNotes?.trim() ||
    'Website design & development is a one-time payment. Yearly hosting & server maintenance charges apply annually after launch to keep the website live and running.';

  const noteLines = doc.splitTextToSize(hostingNote, 96);
  const labelLines = doc.splitTextToSize(hostingLabel, 43);
  const middleH = 12 + noteLines.length * 3.8;
  const rightH = 14 + labelLines.length * 3.6;
  const boxHeight = Math.max(25, middleH, rightH);

  ensureSpace(boxHeight + 6);
  y += 2;

  doc.setFillColor(...softSkyBg);
  doc.setDrawColor(...blueBorder);
  doc.setLineWidth(0.45);
  doc.roundedRect(15, y, 180, boxHeight, 3, 3, 'FD');

  // Vertical column dividers inside callout box
  doc.setDrawColor(...blueBorder);
  doc.setLineWidth(0.3);
  doc.line(35, y + 3.5, 35, y + boxHeight - 3.5);
  doc.line(142, y + 3.5, 142, y + boxHeight - 3.5);

  // Left vector server-cloud icon centered vertically
  drawHostingCloudIcon(doc, 20.5, y + boxHeight / 2 - 4.2, royalBlue);

  // Middle explanation zone
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...navy);
  doc.text('YEARLY WEBSITE CONTINUATION & HOSTING FEES (RECURRING ANNUAL)', 39, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(...textColor);
  doc.text(noteLines, 39, y + 11.5);

  // Right pricing zone
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...navy);
  doc.text(labelLines, 146, y + 6.8);

  const feePriceY = y + 9 + labelLines.length * 3.5 + 3.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...royalBlue);
  doc.text(`${formatPdfCurrency(hostingFee, currency)} / Year`, 146, Math.min(y + boxHeight - 4.5, feePriceY));

  // Draw executive corner ribbons & footer across EVERY page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawCornerDecorationsAndFooter(doc, p, totalPages, navy, royalBlue, softBlueHeader);
  }

  const safeClient = (quotation.clientName || 'Client').replace(/\s+/g, '_');
  const filename = `Quotation_${safeClient}_${quotation.id}.pdf`;
  doc.save(filename);
}
