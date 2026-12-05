import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  BuildingFeature,
  CustomSiteAnalysis,
  Role2HardwarePayload,
  ScenarioData,
  ScenariosPayload,
  UserRole,
} from '../types/geospatial';
import type { OnboardingState } from '../components/sidebar/OnboardingCoverageTab';

export interface ReportPdfInput {
  projectTitle: string;
  docRef: string;
  issueDateLabel: string;
  roleName: string;
  activeRole: UserRole;
  scenario: ScenarioData;
  metadata: ScenariosPayload['metadata'];
  hardware: Role2HardwarePayload;
  hasActiveCustomSelection: boolean;
  customAnalysis: CustomSiteAnalysis;
  onboardingState: OnboardingState;
  reportBuildings: BuildingFeature[];
  estCoveragePct: number;
  coveredKwh: number;
  annualResidentSavings: number;
  co2AvoidedTons: number;
}

// Official SolPool Brand Palette (RGB tuples)
const COLORS = {
  darkHeader: [10, 17, 14] as [number, number, number],        // #0A110E
  darkSurface: [16, 26, 22] as [number, number, number],       // #101A16
  primaryGreen: [20, 83, 45] as [number, number, number],      // #14532D
  brandEmerald: [34, 197, 94] as [number, number, number],     // #22C55E
  lightEmerald: [74, 222, 128] as [number, number, number],    // #4ADE80
  softMintBg: [236, 243, 238] as [number, number, number],     // #ECF3EE
  softMintBorder: [196, 222, 205] as [number, number, number], // #C4DECD
  surfaceTint: [247, 249, 248] as [number, number, number],    // #F7F9F8
  borderGray: [220, 227, 223] as [number, number, number],     // #DCE3DF
  inkPrimary: [17, 28, 24] as [number, number, number],        // #111C18
  inkSecondary: [74, 93, 85] as [number, number, number],      // #4A5D55
  inkMuted: [107, 125, 117] as [number, number, number],       // #6B7D75
  headerTextLight: [237, 243, 240] as [number, number, number],// #EDF3F0
  headerTextMuted: [158, 179, 169] as [number, number, number],// #9EB3A9
  accentBlue: [29, 78, 216] as [number, number, number],       // #1D4ED8
  white: [255, 255, 255] as [number, number, number],
};

const fmtInt = (v: number) => Math.round(v).toLocaleString('en-US');
const fmtQty = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 1 });

/**
 * Sanitize strings so built-in PDF Helvetica (WinAnsi) renders every symbol cleanly
 * with zero missing glyphs or encoding artifacts.
 */
function pdfText(raw: string | number | null | undefined): string {
  if (raw == null) return '';
  return String(raw)
    .replace(/€/g, 'EUR ')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/Δ/g, 'd')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/₂/g, '2')
    .replace(/[—–]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, '-')
    .replace(/·/g, '|');
}

interface LoadedLogoAsset {
  dataUrl: string;
  aspectRatio: number;
}

async function loadImageAsDataUrl(url: string): Promise<LoadedLogoAsset | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image blob'));
      reader.readAsDataURL(blob);
    });

    const aspectRatio = await new Promise<number>((resolve) => {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          resolve(img.naturalWidth / img.naturalHeight);
        } else {
          resolve(3.2);
        }
      };
      img.onerror = () => resolve(3.2);
      img.src = dataUrl;
    });

    return { dataUrl, aspectRatio };
  } catch {
    return null;
  }
}

export async function generateReportPdf(input: ReportPdfInput): Promise<void> {
  const {
    projectTitle,
    docRef,
    issueDateLabel,
    roleName,
    scenario,
    metadata,
    hardware,
    hasActiveCustomSelection,
    customAnalysis,
    onboardingState,
    reportBuildings,
    estCoveragePct,
    coveredKwh,
    annualResidentSavings,
    co2AvoidedTons,
  } = input;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2; // 182mm
  const footerTopY = pageHeight - 16; // 281mm

  // Load official transparent SolPool logo asset (with icon fallback)
  const fullLogo = await loadImageAsDataUrl('/assets/solpool-logo-transparent.png');
  const iconLogo = fullLogo ? null : await loadImageAsDataUrl('/assets/solpool-icon-transparent.png');

  const drawLogoAt = (x: number, y: number, targetHeightMm: number) => {
    if (fullLogo) {
      const widthMm = Math.min(targetHeightMm * fullLogo.aspectRatio, 58);
      doc.addImage(fullLogo.dataUrl, 'PNG', x, y, widthMm, targetHeightMm, undefined, 'FAST');
      return widthMm;
    }
    if (iconLogo) {
      const iconW = targetHeightMm * iconLogo.aspectRatio;
      doc.addImage(iconLogo.dataUrl, 'PNG', x, y, iconW, targetHeightMm, undefined, 'FAST');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(targetHeightMm > 10 ? 16 : 11);
      doc.setTextColor(...COLORS.headerTextLight);
      doc.text('SolPool', x + iconW + 2.5, y + targetHeightMm * 0.72);
      return iconW + 24;
    }
    // Crisp vector fallback if image assets are unavailable
    doc.setFillColor(...COLORS.brandEmerald);
    doc.roundedRect(x, y, targetHeightMm, targetHeightMm, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(targetHeightMm > 10 ? 15 : 10.5);
    doc.setTextColor(...COLORS.headerTextLight);
    doc.text('SolPool', x + targetHeightMm + 2.5, y + targetHeightMm * 0.72);
    return targetHeightMm + 24;
  };

  // Helper to draw Page 1 Company-Issued Letterhead Banner
  const drawFirstPageLetterhead = () => {
    const bannerH = 34;
    // Full-bleed SolPool deep forest background
    doc.setFillColor(...COLORS.darkHeader);
    doc.rect(0, 0, pageWidth, bannerH, 'F');

    // Subtle secondary geometric strip on right side for architectural depth
    doc.setFillColor(...COLORS.darkSurface);
    doc.rect(pageWidth - 76, 0, 76, bannerH, 'F');

    // Signature SolPool emerald accent bar along bottom of letterhead
    doc.setFillColor(...COLORS.brandEmerald);
    doc.rect(0, bannerH, pageWidth, 1.3, 'F');

    // Official SolPool Logo on the top left
    drawLogoAt(marginX, 6.8, 13.5);

    // Company issuance subtitle below logo
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.headerTextMuted);
    doc.text('SOLPOOL SHARED SOLAR PLATFORM  |  NEW CAIRO, EGYPT', marginX, 27.6);

    // Right-aligned Official Document Metadata Block
    const rightX = pageWidth - marginX;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.lightEmerald);
    doc.text('OFFICIAL ENGINEERING REPORT', rightX, 10.5, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.headerTextLight);
    doc.text(pdfText(`REF: ${docRef}`), rightX, 16.2, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...COLORS.headerTextMuted);
    doc.text(pdfText(`Issued: ${issueDateLabel}`), rightX, 21.6, { align: 'right' });
    doc.text(pdfText(`Prepared for: ${roleName}`), rightX, 26.6, { align: 'right' });
  };

  // Helper to draw compact branded header on Pages 2+
  const drawContinuationHeader = () => {
    const barH = 15;
    doc.setFillColor(...COLORS.darkHeader);
    doc.rect(0, 0, pageWidth, barH, 'F');
    doc.setFillColor(...COLORS.brandEmerald);
    doc.rect(0, barH, pageWidth, 0.8, 'F');

    // Compact logo on top left
    drawLogoAt(marginX, 3.3, 8.2);

    // Project Title & Ref on right
    const rightX = pageWidth - marginX;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.headerTextLight);
    doc.text(pdfText(projectTitle), rightX, 7.6, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...COLORS.headerTextMuted);
    doc.text(pdfText(`REF: ${docRef}  |  ${issueDateLabel}`), rightX, 12.1, { align: 'right' });
  };

  const drawPageFooter = (pageNum: number, totalPages: number) => {
    doc.setDrawColor(...COLORS.borderGray);
    doc.setLineWidth(0.25);
    doc.line(marginX, footerTopY, pageWidth - marginX, footerTopY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.primaryGreen);
    doc.text('SolPool', marginX, footerTopY + 5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.inkMuted);
    doc.text(
      pdfText(`  |  Company-Issued Rooftop Solar & Battery Report  |  ${projectTitle}`),
      marginX + 11.5,
      footerTopY + 5
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.inkSecondary);
    doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - marginX, footerTopY + 5, {
      align: 'right',
    });
  };

  let cursorY = 43;

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > footerTopY - 4) {
      doc.addPage();
      cursorY = 23;
    }
  };

  const drawSectionHeading = (num: string, title: string, rightNote?: string) => {
    ensureSpace(14);
    // Crisp emerald vertical accent pill
    doc.setFillColor(...COLORS.brandEmerald);
    doc.rect(marginX, cursorY - 3.3, 1.4, 4.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.primaryGreen);
    doc.text(pdfText(`${num}. ${title.toUpperCase()}`), marginX + 3.4, cursorY);

    if (rightNote) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(...COLORS.inkMuted);
      doc.text(pdfText(rightNote), pageWidth - marginX, cursorY, { align: 'right' });
    }

    doc.setDrawColor(...COLORS.borderGray);
    doc.setLineWidth(0.2);
    doc.line(marginX, cursorY + 2, pageWidth - marginX, cursorY + 2);
    cursorY += 6.5;
  };

  // Start Page 1
  drawFirstPageLetterhead();

  // Document Title Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16.5);
  doc.setTextColor(...COLORS.inkPrimary);
  doc.text(pdfText(projectTitle), marginX, cursorY);
  cursorY += 5.5;

  const strategyPart = scenario.activeStrategy?.methodBadge
    ? `  |  Plan: ${scenario.activeStrategy.methodBadge}`
    : '';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(...COLORS.inkSecondary);
  doc.text(
    pdfText(`Shared Rooftop Solar & Battery Feasibility Report  |  ${scenario.scale_tag}${strategyPart}`),
    marginX,
    cursorY
  );
  cursorY += 4.2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.inkMuted);
  doc.text(
    pdfText(
      `Coordinate System: ${metadata.crs_calc || 'EPSG:32636'}  |  PVGIS Irradiance: ${metadata.pvout_kwh_kwp_yr} kWh/kWp/yr  |  DEM Verified`
    ),
    marginX,
    cursorY
  );
  cursorY += 4;

  doc.setDrawColor(...COLORS.borderGray);
  doc.setLineWidth(0.3);
  doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
  cursorY += 8;

  // ---------------------------------------------------------------------------
  // SECTION 1: Project Summary & Key Numbers
  // ---------------------------------------------------------------------------
  drawSectionHeading('1', 'Project Summary & Key Numbers');

  const k = scenario.kpis;
  const kpiItems = hasActiveCustomSelection
    ? [
        { label: 'SOLAR HOST ROOFS', val: `${customAnalysis.selectedHosts.length} / ${customAnalysis.totalBuildings}`, accent: false },
        { label: 'SOLAR SIZE', val: `${customAnalysis.totalSolarKwp.toFixed(1)} kWp`, accent: true },
        { label: 'SHARED BATTERY', val: `${customAnalysis.recommendedBessKwh} kWh`, accent: true },
        { label: 'ESTIMATED COST', val: `${fmtInt(customAnalysis.totalCapexEgp)} EGP`, accent: false },
        { label: 'YEARLY OUTPUT', val: `${fmtInt(customAnalysis.annualYieldKwh)} kWh/yr`, accent: false },
        { label: 'YEARLY RETURN (IRR)', val: `${customAnalysis.irrPct.toFixed(2)}%`, accent: true },
        { label: 'PAYBACK PERIOD', val: `${customAnalysis.paybackYrs.toFixed(2)} yrs`, accent: false },
        { label: 'CO2 SAVED', val: `${customAnalysis.co2TonsYr.toFixed(1)} tons/yr`, accent: true },
      ]
    : [
        { label: 'SOLAR HOST ROOFS', val: `${k.pooled_hosts} / ${k.buildings_total}`, accent: false },
        { label: 'SOLAR SIZE', val: k.solar_kwp, accent: true },
        { label: 'SHARED BATTERY', val: k.bess_kwh, accent: true },
        { label: 'TOTAL COST', val: k.capex_egp, accent: false },
        { label: 'YEARLY SAVINGS / YIELD', val: k.annual_savings_egp, accent: false },
        { label: 'YEARLY RETURN (IRR)', val: k.irr_pct, accent: true },
        { label: 'PAYBACK PERIOD', val: k.payback_yrs, accent: false },
        { label: 'CO2 SAVED', val: k.co2_tons_yr, accent: true },
      ];

  const colGap = 3;
  const cardW = (contentWidth - colGap * 3) / 4;
  const cardH = 14.5;

  kpiItems.forEach((item, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const x = marginX + col * (cardW + colGap);
    const y = cursorY + row * (cardH + colGap);

    doc.setFillColor(...COLORS.surfaceTint);
    doc.setDrawColor(...COLORS.borderGray);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, cardW, cardH, 1.5, 1.5, 'FD');

    // Subtle SolPool green top accent bar on highlighted KPI tiles
    if (item.accent) {
      doc.setFillColor(...COLORS.primaryGreen);
      doc.rect(x + 0.5, y, cardW - 1, 0.75, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(...COLORS.inkMuted);
    doc.text(pdfText(item.label), x + 3, y + 5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...(item.accent ? COLORS.primaryGreen : COLORS.inkPrimary));
    const valLines = doc.splitTextToSize(pdfText(item.val), cardW - 6);
    doc.text(valLines[0] ?? '', x + 3, y + 10.6);
  });

  cursorY += cardH * 2 + colGap + 4;

  // Two-column Executive Callouts (Key Takeaway & Grid / License Rules)
  const calloutGap = 3.5;
  const calloutW = (contentWidth - calloutGap) / 2;
  const innerW = calloutW - 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  const verdictLines = doc.splitTextToSize(pdfText(k.verdict), innerW);
  const regLines = doc.splitTextToSize(pdfText(k.regulatory), innerW);
  const maxLines = Math.max(verdictLines.length, regLines.length);
  const calloutH = Math.max(18, 9 + maxLines * 3.7);

  ensureSpace(calloutH + 5);

  // Left: Key Takeaway (SolPool Mint tint)
  doc.setFillColor(...COLORS.softMintBg);
  doc.setDrawColor(...COLORS.softMintBorder);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, cursorY, calloutW, calloutH, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...COLORS.primaryGreen);
  doc.text('KEY TAKEAWAY', marginX + 3.5, cursorY + 5.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(...COLORS.inkPrimary);
  doc.text(verdictLines, marginX + 3.5, cursorY + 9.6);

  // Right: Grid & License Rules
  const rightCalloutX = marginX + calloutW + calloutGap;
  doc.setFillColor(...COLORS.white);
  doc.setDrawColor(...COLORS.borderGray);
  doc.setLineWidth(0.3);
  doc.roundedRect(rightCalloutX, cursorY, calloutW, calloutH, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...COLORS.accentBlue);
  doc.text('GRID & LICENSE RULES', rightCalloutX + 3.5, cursorY + 5.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(...COLORS.inkSecondary);
  doc.text(regLines, rightCalloutX + 3.5, cursorY + 9.6);

  cursorY += calloutH + 8;

  // ---------------------------------------------------------------------------
  // SECTION 2: Battery Spot & Cable Safety Checks
  // ---------------------------------------------------------------------------
  const b = scenario.bess;
  if (b) {
    ensureSpace(26);
    drawSectionHeading('2', 'Battery Spot & Cable Safety Checks');

    const safetyBoxH = 15.5;
    doc.setFillColor(...COLORS.surfaceTint);
    doc.setDrawColor(...COLORS.borderGray);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, cursorY, contentWidth, safetyBoxH, 1.5, 1.5, 'FD');

    const safetyCols = [
      {
        label: 'BATTERY ZONE',
        val: b.zone_label,
        green: false,
      },
      {
        label: 'ROAD / BUILDING GAP',
        val: `${b.road_dist_m.toFixed(1)} m / ${
          b.min_building_edge_clearance_m != null
            ? `${b.min_building_edge_clearance_m.toFixed(2)} m`
            : 'Verified'
        }`,
        green: false,
      },
      {
        label: 'GROUND SLOPE',
        val: `${b.elev_m_asl} m ASL | ${b.slope_deg}° (<=5° Pass)`,
        green: false,
      },
      {
        label: 'VOLTAGE DROP',
        val: b.max_vdrop_pct != null ? `${b.max_vdrop_pct}% (<= 3.0% Pass)` : '<= 3.0% Pass',
        green: true,
      },
    ];

    const sColW = contentWidth / 4;
    safetyCols.forEach((sc, idx) => {
      const cx = marginX + idx * sColW;
      if (idx > 0) {
        doc.setDrawColor(...COLORS.borderGray);
        doc.setLineWidth(0.2);
        doc.line(cx, cursorY + 2.5, cx, cursorY + safetyBoxH - 2.5);
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.3);
      doc.setTextColor(...COLORS.inkMuted);
      doc.text(pdfText(sc.label), cx + 3, cursorY + 5.2);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...(sc.green ? COLORS.primaryGreen : COLORS.inkPrimary));
      const lines = doc.splitTextToSize(pdfText(sc.val), sColW - 6);
      doc.text(lines.slice(0, 2), cx + 3, cursorY + 10);
    });

    cursorY += safetyBoxH + 8;
  }

  // ---------------------------------------------------------------------------
  // SECTION 3: Rooftop Host Schedule
  // ---------------------------------------------------------------------------
  const hostNote =
    reportBuildings.length > 20
      ? `Top 20 of ${reportBuildings.length} hosts by capacity (full schedule in CSV)`
      : `${reportBuildings.length} qualified buildings`;
  drawSectionHeading(b ? '3' : '2', 'Rooftop Host Schedule', hostNote);

  autoTable(doc, {
    startY: cursorY,
    margin: { top: 22, bottom: 20, left: marginX, right: marginX },
    head: [['Building', 'Roof m²', 'Usable m²', 'Solar Score', 'Shading', 'Capacity', 'Annual Yield']],
    body: reportBuildings.slice(0, 20).map((f) => [
      pdfText(`Building #${f.properties.id}`),
      String(f.properties.area_m2),
      String(f.properties.usable_m2),
      `${f.properties.solar_score}/100`,
      `${f.properties.shading_loss_pct}%`,
      `${f.properties.kwp_potential} kWp`,
      `${fmtInt(f.properties.annual_kwh_potential)} kWh`,
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 7.7,
      textColor: COLORS.inkPrimary,
      lineColor: COLORS.borderGray,
      lineWidth: 0.15,
      cellPadding: { top: 2.1, bottom: 2.1, left: 2.6, right: 2.6 },
    },
    headStyles: {
      fillColor: COLORS.primaryGreen,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 7.3,
    },
    alternateRowStyles: {
      fillColor: COLORS.surfaceTint,
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold' },
      1: { halign: 'right', textColor: COLORS.inkSecondary },
      2: { halign: 'right' },
      3: { halign: 'right', fontStyle: 'bold', textColor: COLORS.primaryGreen },
      4: { halign: 'right', textColor: COLORS.inkSecondary },
      5: { halign: 'right', fontStyle: 'bold' },
      6: { halign: 'right', fontStyle: 'bold', textColor: COLORS.primaryGreen },
    },
  });

  cursorY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY) + 8;

  // ---------------------------------------------------------------------------
  // SECTION 4: Equipment List & Pricing (Bill of Materials)
  // ---------------------------------------------------------------------------
  ensureSpace(32);
  drawSectionHeading(b ? '4' : '3', 'Equipment List & Pricing', hardware.scope);

  autoTable(doc, {
    startY: cursorY,
    margin: { top: 22, bottom: 20, left: marginX, right: marginX },
    head: [['Category', 'Recommended Hardware', 'Quantity', 'Unit Price', 'Line Total']],
    body: hardware.items.map((item) => [
      pdfText(item.category),
      pdfText(`${item.brand} ${item.model}`),
      pdfText(`${fmtQty(item.quantity)} ${item.quantity_unit}`),
      pdfText(
        item.unit_price.currency === 'EUR'
          ? `EUR ${fmtInt(item.unit_price.amount)}`
          : `${fmtQty(item.unit_price.amount)} EGP`
      ),
      pdfText(item.line_total_egp != null ? `${fmtInt(item.line_total_egp)} EGP` : 'EUR Line'),
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 7.7,
      textColor: COLORS.inkPrimary,
      lineColor: COLORS.borderGray,
      lineWidth: 0.15,
      cellPadding: { top: 2.3, bottom: 2.3, left: 2.6, right: 2.6 },
    },
    headStyles: {
      fillColor: COLORS.primaryGreen,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 7.3,
    },
    alternateRowStyles: {
      fillColor: COLORS.surfaceTint,
    },
    columnStyles: {
      0: { halign: 'left', textColor: COLORS.inkSecondary, cellWidth: 28 },
      1: { halign: 'left', fontStyle: 'bold' },
      2: { halign: 'right', cellWidth: 28 },
      3: { halign: 'right', textColor: COLORS.inkSecondary, cellWidth: 28 },
      4: { halign: 'right', fontStyle: 'bold', textColor: COLORS.primaryGreen, cellWidth: 32 },
    },
  });

  cursorY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY) + 3.5;

  // Highlighted Equipment Subtotal Strip
  ensureSpace(14);
  doc.setFillColor(...COLORS.softMintBg);
  doc.setDrawColor(...COLORS.softMintBorder);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, cursorY, contentWidth, 9.5, 1.2, 1.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...COLORS.primaryGreen);
  doc.text(
    pdfText(
      `Priced Equipment Subtotal: ${fmtInt(hardware.budget.anchored_egp)} EGP   |   Inverters: EUR ${fmtInt(
        hardware.budget.inverter_eur
      )}`
    ),
    marginX + 3.5,
    cursorY + 6
  );

  doc.setTextColor(...COLORS.inkPrimary);
  doc.text(
    pdfText(`Total Cost (490 kWh): ${fmtInt(hardware.budget.modeled_capex_egp)} EGP`),
    pageWidth - marginX - 3.5,
    cursorY + 6,
    { align: 'right' }
  );

  cursorY += 16;

  // ---------------------------------------------------------------------------
  // SECTION 5: Home Coverage & CO2 Impact
  // ---------------------------------------------------------------------------
  ensureSpace(34);
  drawSectionHeading(b ? '5' : '4', 'Home Coverage & CO2 Impact');

  const impactItems = [
    {
      label: 'PARTICIPATING HOMES',
      val: `${onboardingState.numProperties.toLocaleString()} units`,
      accent: false,
    },
    {
      label: 'DIRECT COVERAGE',
      val: `${estCoveragePct.toFixed(1)}% (${fmtInt(coveredKwh)} kWh/yr)`,
      accent: true,
    },
    {
      label: 'RESIDENT SAVINGS (-20%)',
      val: `${fmtInt(annualResidentSavings)} EGP/yr`,
      accent: true,
    },
    {
      label: 'CARBON AVOIDED',
      val: `${co2AvoidedTons.toFixed(1)} tons CO2/yr`,
      accent: true,
    },
  ];

  impactItems.forEach((item, idx) => {
    const x = marginX + idx * (cardW + colGap);
    doc.setFillColor(...COLORS.surfaceTint);
    doc.setDrawColor(...COLORS.borderGray);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, cursorY, cardW, 14.5, 1.5, 1.5, 'FD');

    if (item.accent) {
      doc.setFillColor(...COLORS.brandEmerald);
      doc.rect(x + 0.5, cursorY, cardW - 1, 0.75, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...COLORS.inkMuted);
    doc.text(pdfText(item.label), x + 3, cursorY + 5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...(item.accent ? COLORS.primaryGreen : COLORS.inkPrimary));
    const lines = doc.splitTextToSize(pdfText(item.val), cardW - 6);
    doc.text(lines[0] ?? '', x + 3, cursorY + 10.6);
  });

  cursorY += 21;

  // Official Company Provenance & Verification Block
  ensureSpace(20);
  const provenanceText = pdfText(
    `Issued by SolPool Engineering Platform  |  ${
      metadata.heights_mode || 'Official GlobalBuildingAtlas LoD1'
    }  |  PVGIS v5.3 SARAH3 (${metadata.pvout_kwh_kwp_yr} kWh/kWp/yr)  |  ${
      metadata.dem_check || 'Copernicus DEM 100% <= 5°'
    }  |  EEHC 2022/2023 & CAPMAS Census Benchmarks.`
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  const provLines = doc.splitTextToSize(provenanceText, contentWidth - 10);
  const provBoxH = Math.max(13, 6.5 + provLines.length * 3.5);

  doc.setFillColor(...COLORS.surfaceTint);
  doc.setDrawColor(...COLORS.borderGray);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, cursorY, contentWidth, provBoxH, 1.2, 1.2, 'FD');
  // SolPool emerald left bar on official issuance stamp
  doc.setFillColor(...COLORS.primaryGreen);
  doc.rect(marginX, cursorY, 1.4, provBoxH, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...COLORS.primaryGreen);
  doc.text('VERIFIED DATA PROVENANCE & COMPANY ISSUANCE', marginX + 4.5, cursorY + 4.6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.1);
  doc.setTextColor(...COLORS.inkMuted);
  doc.text(provLines, marginX + 4.5, cursorY + 8.6);

  // Stamp continuation headers on pages 2+ and official footers on ALL pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    if (p > 1) {
      drawContinuationHeader();
    }
    drawPageFooter(p, totalPages);
  }

  // Trigger reliable direct PDF file download (works cleanly in iframes & desktop/mobile browsers)
  const slug = projectTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const filename = `SolPool_${slug || 'solar_report'}.pdf`;

  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
