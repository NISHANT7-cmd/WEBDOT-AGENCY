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

export async function generateQuotationPDF(quotation: Quotation): Promise<void> {
  const logoAsset = await loadQuotationBannerLogo();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const currency: 'USD' | 'INR' = quotation.currency || 'USD';
  const currencyLabel = currency === 'INR' ? 'INR' : 'USD';

  // Color Palette
  const primaryColor: [number, number, number] = [11, 22, 44]; // Deep Slate Blue (#0b162c)
  const accentColor: [number, number, number] = [59, 130, 246]; // WebDot Cyan/Blue (#3b82f6)
  const emeraldColor: [number, number, number] = [16, 185, 129]; // Emerald (#10b981)
  const textColor: [number, number, number] = [51, 65, 85]; // Charcoal (#334155)
  const lightBg: [number, number, number] = [248, 250, 252]; // Cool light gray (#f8fafc)
  const hostingBg: [number, number, number] = [239, 246, 255]; // Soft blue tint (#eff6ff)

  let y = 16;

  // Header Banner Logo (large logo asset, preserving natural aspect ratio)
  let headerBlockHeight = 18;
  if (logoAsset) {
    let logoHeight = 16;
    let logoWidth = logoHeight * logoAsset.aspectRatio;
    if (logoWidth > 82) {
      logoWidth = 82;
      logoHeight = logoWidth / logoAsset.aspectRatio;
    }
    doc.addImage(logoAsset.dataUrl, 'PNG', 15, y, logoWidth, logoHeight, undefined, 'FAST');
    headerBlockHeight = Math.max(18, logoHeight + 4);
  } else {
    doc.setFillColor(...primaryColor);
    doc.rect(15, y + 2, 45, 12, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('WEBDOT', 20, y + 10);
  }

  // Agency Info (right-aligned)
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('WEBDOT CREATIVE AGENCY', 195, y + 4, { align: 'right' });
  doc.text('hello@webdot.agency', 195, y + 8.5, { align: 'right' });
  doc.text('https://webdot.agency', 195, y + 13, { align: 'right' });

  y += headerBlockHeight;

  // Divider bar
  doc.setFillColor(...accentColor);
  doc.rect(15, y, 180, 1, 'F');

  y += 8;
  doc.setTextColor(...primaryColor);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('PROJECT QUOTATION', 15, y);

  if (quotation.createdByEmployeeName) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Prepared by: ${quotation.createdByEmployeeName} (${quotation.createdByEmployeeCode || 'Agent'})`,
      195,
      y,
      { align: 'right' }
    );
  }

  y += 8;

  // Meta info grid
  doc.setFillColor(...lightBg);
  doc.rect(15, y, 85, 34, 'F');
  doc.rect(110, y, 85, 34, 'F');

  doc.setFontSize(9);
  doc.setTextColor(...primaryColor);
  doc.setFont('helvetica', 'bold');
  doc.text('QUOTATION DETAILS', 20, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...textColor);
  doc.text(`Quotation ID: ${quotation.id}`, 20, y + 13);
  doc.text(`Date Issued: ${quotation.date}`, 20, y + 20);
  doc.text(`Valid Until: ${quotation.validUntil}`, 20, y + 27);

  doc.setTextColor(...primaryColor);
  doc.setFont('helvetica', 'bold');
  doc.text('PREPARED FOR CLIENT', 115, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...textColor);
  doc.text(`Client Name: ${quotation.clientName}`, 115, y + 13);
  doc.text(`Company: ${quotation.clientCompany || 'Independent'}`, 115, y + 20);
  doc.text(`Email: ${quotation.clientEmail || 'N/A'}`, 115, y + 27);

  y += 43;

  // Project Title
  doc.setTextColor(...primaryColor);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(`Project Target: ${quotation.projectName}`, 15, y);

  y += 7;

  // Items Table Header
  doc.setFillColor(...primaryColor);
  doc.rect(15, y, 180, 8, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('SCOPE DESCRIPTION (ONE-TIME DEVELOPMENT)', 20, y + 5.5);
  doc.text(`ESTIMATED COST (${currencyLabel})`, 148, y + 5.5);

  y += 8;

  // Items list
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...textColor);
  doc.setFontSize(8.5);

  quotation.items.forEach((item, index) => {
    if (y > 265) {
      doc.addPage();
      y = 20;
    }
    const wrappedDesc = doc.splitTextToSize(item.description || '-', 122);
    const rowHeight = Math.max(8, wrappedDesc.length * 4.5 + 3);
    if (index % 2 === 1) {
      doc.setFillColor(...lightBg);
      doc.rect(15, y, 180, rowHeight, 'F');
    }
    doc.text(wrappedDesc, 20, y + 5);
    doc.text(formatPdfCurrency(item.amount, currency), 148, y + 5);
    y += rowHeight;
  });

  // Table bottom border line
  doc.setFillColor(...primaryColor);
  doc.rect(15, y, 180, 0.5, 'F');

  y += 7;

  // Total Summary Panel (Clarifies One-Time Development Payment)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...primaryColor);
  doc.text('TOTAL ONE-TIME DEVELOPMENT BUDGET', 60, y);
  doc.setFontSize(12);
  doc.setTextColor(...accentColor);
  doc.text(formatPdfCurrency(quotation.totalAmount, currency), 148, y);

  y += 4;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('(One-time payment for website design, development & deployment)', 60, y + 1);

  y += 12;

  // Payment Schedule
  if (y > 240) {
    doc.addPage();
    y = 20;
  }

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...primaryColor);
  doc.text('PAYMENT MILESTONES & SCHEDULE', 15, y);

  y += 5;
  doc.setFillColor(...accentColor);
  doc.rect(15, y, 30, 0.8, 'F');

  y += 7;

  quotation.paymentMilestones.forEach((milestone) => {
    if (y > 258) {
      doc.addPage();
      y = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...primaryColor);
    doc.text(`${milestone.label} (${milestone.percentage}%)`, 15, y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...accentColor);
    doc.text(formatPdfCurrency(milestone.amount, currency), 148, y);

    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...textColor);

    const lines = doc.splitTextToSize(milestone.description || '', 170);
    doc.text(lines, 15, y);

    y += lines.length * 4 + 5;
  });

  // Terms and Conditions Section
  if (y > 220) {
    doc.addPage();
    y = 20;
  } else {
    y += 6;
  }

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...primaryColor);
  doc.text('TERMS & CONDITIONS', 15, y);

  y += 5;
  doc.setFillColor(...accentColor);
  doc.rect(15, y, 30, 0.8, 'F');

  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...textColor);

  quotation.terms.forEach((term, idx) => {
    if (y > 272) {
      doc.addPage();
      y = 20;
    }
    const lines = doc.splitTextToSize(`${idx + 1}. ${term}`, 175);
    doc.text(lines, 15, y);
    y += lines.length * 4.2 + 2;
  });

  // Notes if exists
  if (quotation.notes && quotation.notes.trim()) {
    if (y > 240) {
      doc.addPage();
      y = 20;
    } else {
      y += 6;
    }

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...primaryColor);
    doc.text('ADDITIONAL PROJECT NOTES', 15, y);

    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...textColor);

    const lines = doc.splitTextToSize(quotation.notes, 175);
    doc.text(lines, 15, y);
    y += lines.length * 4.2 + 4;
  }

  // YEARLY WEBSITE HOSTING & CONTINUATION FEES (AT THE END OF THE QUOTATION PDF)
  const hostingFee = Number(quotation.yearlyHostingFee ?? (currency === 'INR' ? 4999 : 240));
  const hostingLabel =
    quotation.yearlyHostingLabel?.trim() ||
    'Annual Cloud Hosting, SSL, Server Maintenance & Website Continuation Fee';
  const hostingNote =
    quotation.yearlyHostingNotes?.trim() ||
    'Important: The website development cost listed above is a one-time payment. To keep your website live, secure, and continuously running, annual hosting and server continuation charges will be billed yearly.';

  const noteLines = doc.splitTextToSize(hostingNote, 170);
  const boxHeight = 28 + noteLines.length * 3.8;

  if (y + boxHeight > 280) {
    doc.addPage();
    y = 20;
  } else {
    y += 8;
  }

  // Highlighted Yearly Continuation Box
  doc.setFillColor(...hostingBg);
  doc.setDrawColor(...accentColor);
  doc.setLineWidth(0.4);
  doc.rect(15, y, 180, boxHeight, 'FD');

  doc.setFillColor(...accentColor);
  doc.rect(15, y, 3, boxHeight, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...primaryColor);
  doc.text('YEARLY WEBSITE CONTINUATION & HOSTING FEES (RECURRING ANNUAL)', 22, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...textColor);
  doc.text(noteLines, 22, y + 13);

  const feeRowY = y + 15 + noteLines.length * 3.8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...primaryColor);
  doc.text(hostingLabel, 22, feeRowY + 4);

  doc.setTextColor(...emeraldColor);
  doc.setFontSize(10.5);
  doc.text(`${formatPdfCurrency(hostingFee, currency)} / Year`, 190, feeRowY + 4, { align: 'right' });

  // Save the PDF
  const safeClient = (quotation.clientName || 'Client').replace(/\s+/g, '_');
  const filename = `Quotation_${safeClient}_${quotation.id}.pdf`;
  doc.save(filename);
}
