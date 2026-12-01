import { jsPDF } from 'jspdf';
import { formatReceiptCurrency, formatReceiptDate } from './receipt';

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN_X = 56;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const RED = [201, 29, 36];
const DARK_RED = [128, 25, 30];
const BLACK = [24, 24, 24];
const GRAY = [105, 105, 105];
const LIGHT = [248, 245, 241];
const LINE = [224, 218, 211];

function reportDate(report, key) {
  const camelCaseKey = key === 'start' ? 'startDate' : 'endDate';
  return report?.[camelCaseKey] || report?.[`${key}_date`] || '—';
}

function reportValue(report, key) {
  return Number(report?.[key] || 0);
}

function reportDateLabel(value) {
  return value && value !== '—' ? formatReceiptDate(value) : '—';
}

function drawHeader(doc, logoDataUrl) {
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', MARGIN_X, 28, 74, 74);
  }

  const textX = MARGIN_X + 91;
  doc.setTextColor(...BLACK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('DEPOSITO LA Y', textX, 57);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...GRAY);
  doc.text('Todo para la construcción', textX, 73);
  doc.text('NIT: 15 327 915-3', textX, 88);

  doc.setTextColor(...DARK_RED);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('REPORTE OPERATIVO', PAGE_WIDTH - MARGIN_X, 57, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...GRAY);
  doc.text('Ventas, compras y gastos', PAGE_WIDTH - MARGIN_X, 73, { align: 'right' });

  doc.setDrawColor(...RED);
  doc.setLineWidth(2);
  doc.line(MARGIN_X, 119, PAGE_WIDTH - MARGIN_X, 119);
}

function drawPeriod(doc, report) {
  const startDate = reportDate(report, 'start');
  const endDate = reportDate(report, 'end');

  doc.setFillColor(...LIGHT);
  doc.setDrawColor(...LINE);
  doc.roundedRect(MARGIN_X, 137, CONTENT_WIDTH, 48, 8, 8, 'FD');
  doc.setTextColor(...GRAY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('PERIODO CONSULTADO', MARGIN_X + 14, 157);
  doc.setTextColor(...BLACK);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text(`${reportDateLabel(startDate)} a ${reportDateLabel(endDate)}`, MARGIN_X + 14, 174);
}

function drawSummaryCards(doc, report) {
  const gap = 12;
  const cardWidth = (CONTENT_WIDTH - gap) / 2;
  const cardHeight = 82;
  const cards = [
    { label: 'Ventas', value: reportValue(report, 'sales'), detail: `${reportValue(report, 'salesCount')} operaciones activas` },
    { label: 'Compras', value: reportValue(report, 'purchases'), detail: 'Entradas del periodo' },
    { label: 'Gastos', value: reportValue(report, 'expenses'), detail: 'Salidas registradas' },
    { label: 'Resultado bruto', value: reportValue(report, 'grossResult'), detail: 'Ventas - compras - gastos' },
  ];

  cards.forEach((card, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = MARGIN_X + column * (cardWidth + gap);
    const y = 207 + row * (cardHeight + gap);

    doc.setFillColor(...LIGHT);
    doc.setDrawColor(...LINE);
    doc.roundedRect(x, y, cardWidth, cardHeight, 8, 8, 'FD');
    doc.setFillColor(...RED);
    doc.roundedRect(x, y, cardWidth, 5, 8, 8, 'F');
    doc.rect(x, y + 2, cardWidth, 6, 'F');

    doc.setTextColor(...GRAY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(card.label.toUpperCase(), x + 14, y + 27);
    doc.setTextColor(...BLACK);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(formatReceiptCurrency(card.value), x + 14, y + 51);
    doc.setTextColor(...GRAY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(card.detail, x + 14, y + 68);
  });
}

function drawDetailTable(doc, report) {
  const x = MARGIN_X;
  const y = 395;
  const rowHeight = 29;
  const labelWidth = 280;
  const valueWidth = CONTENT_WIDTH - labelWidth;
  const rows = [
    ['Ventas', reportValue(report, 'sales')],
    ['Compras', reportValue(report, 'purchases')],
    ['Gastos', reportValue(report, 'expenses')],
    ['Resultado bruto', reportValue(report, 'grossResult')],
  ];

  doc.setTextColor(...DARK_RED);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Detalle del periodo', x, y - 16);

  rows.forEach(([label, value], index) => {
    const rowY = y + index * rowHeight;
    doc.setFillColor(...(index === rows.length - 1 ? [246, 231, 231] : [255, 255, 255]));
    doc.setDrawColor(...LINE);
    doc.rect(x, rowY, CONTENT_WIDTH, rowHeight, 'FD');
    doc.setTextColor(...(index === rows.length - 1 ? DARK_RED : BLACK));
    doc.setFont('helvetica', index === rows.length - 1 ? 'bold' : 'normal');
    doc.setFontSize(9.5);
    doc.text(label, x + 12, rowY + 19);
    doc.text(formatReceiptCurrency(value), x + labelWidth + valueWidth - 12, rowY + 19, { align: 'right' });
  });
}

function drawFooter(doc) {
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.8);
  doc.line(MARGIN_X, PAGE_HEIGHT - 48, PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 48);
  doc.setTextColor(...GRAY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Reporte generado por Depósito Lay · Valores expresados en pesos colombianos (COP)', MARGIN_X, PAGE_HEIGHT - 30);
  doc.text('Página 1', PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 30, { align: 'right' });
}

function createDocument(report, logoDataUrl) {
  const doc = new jsPDF({ unit: 'pt', format: 'letter', compress: true });
  drawHeader(doc, logoDataUrl);
  drawPeriod(doc, report);
  drawSummaryCards(doc, report);
  drawDetailTable(doc, report);
  drawFooter(doc);
  return doc;
}

async function loadLogo() {
  const response = await fetch('/branding/logo.png');
  if (!response.ok) throw new Error('No se pudo cargar el logo del reporte.');
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('No se pudo preparar el logo del reporte.'));
    reader.readAsDataURL(blob);
  });
}

export async function createReportPdf(report) {
  let logoDataUrl = null;
  try {
    logoDataUrl = await loadLogo();
  } catch {
    // El reporte sigue siendo utilizable aunque el logo no esté disponible.
  }
  return createDocument(report, logoDataUrl);
}

function reportFileName(report) {
  const startDate = reportDate(report, 'start');
  const endDate = reportDate(report, 'end');
  return `reporte-${startDate}-${endDate}.pdf`;
}

export async function downloadReportPdf(report) {
  const document = await createReportPdf(report);
  document.save(reportFileName(report));
}

export async function openReportForPrinting(report) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) throw new Error('El navegador bloqueó la ventana de impresión. Permite ventanas emergentes e inténtalo de nuevo.');

  try {
    const document = await createReportPdf(report);
    const url = URL.createObjectURL(document.output('blob'));
    printWindow.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) {
    printWindow.close();
    throw error;
  }
}
