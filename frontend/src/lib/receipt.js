import { jsPDF } from 'jspdf';

const PAGE_WIDTH = 612;
const BLACK = [20, 20, 20];
const GRAY = [105, 105, 105];
const RED = [242, 0, 0];
const LIGHT_GRAY = [226, 226, 226];
const CUSTOMER_X = 44;
const CUSTOMER_Y = 188;
const PRODUCT_X = 22;
const PRODUCT_Y = 281;
const PRODUCT_WIDTH = 568;
const PRODUCT_HEADER_HEIGHT = 21;
const PRODUCT_ROW_HEIGHT = 25.2;
const PRODUCT_ROWS_PER_PAGE = 15;
const PRODUCT_COLUMNS = [56, 278, 111, 123];
const TOTALS_X = 55;
const TOTALS_Y = 684;
const TOTALS_ROW_HEIGHT = 27;
const TOTALS_COLUMNS = [89, 134, 132, 135];

const paymentLabels = {
  CONTADO: 'Contado',
  PARCIAL: 'Pago parcial',
  FIADO: 'Fiado',
};

export function formatReceiptDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Bogota',
  }).format(new Date(`${value}T12:00:00`));
}

export function formatReceiptCurrency(value) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

export function getReceiptItems(receipt) {
  return (receipt?.sale_items || []).map((item) => {
    const product = item.products || item.product || {};
    const quantity = Number(item.quantity || 0);
    const unitPrice = Number(item.unit_price || 0);

    return {
      quantity,
      description: product.name || item.product_name || 'Producto',
      unit: product.units?.symbol || product.units?.name || '',
      unitPrice,
      total: Number(item.line_total ?? quantity * unitPrice),
    };
  });
}

function receiptCustomer(receipt) {
  return receipt?.customers || receipt?.customer || {};
}

function writeCell(doc, value, x, y, width, options = {}) {
  if (value === '' || value === null || value === undefined) return;
  const text = String(value);
  const lines = doc.splitTextToSize(text, Math.max(width - 10, 20));
  doc.setFont('helvetica', options.bold ? 'bold' : 'normal');
  doc.setFontSize(options.size || 9);
  doc.setTextColor(...(options.color || BLACK));
  const textX = options.align === 'right' ? x + width - 6 : x + 6;
  doc.text(lines[0] || '—', textX, y + (options.baseline || 17), { align: options.align || 'left' });
}

function drawHeader(doc, logoDataUrl) {
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', PAGE_WIDTH / 2 - 70, 0, 140, 130);
  }

  doc.setTextColor(...BLACK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('DEPOSITO LA Y', PAGE_WIDTH / 2, 139, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Todo para la construcción', PAGE_WIDTH / 2, 154, { align: 'center' });
  doc.setFontSize(10);
  doc.text('NIT: 15 327 915-3', PAGE_WIDTH / 2, 169, { align: 'center' });
}

function drawCustomerTable(doc, receipt) {
  const customer = receiptCustomer(receipt);
  const rowHeight = 28;
  const columns = [78, 222, 79, 133];
  const rows = [
    ['Cliente:', customer.name || '—', 'Fecha:', formatReceiptDate(receipt.operation_date)],
    ['Cédula:', customer.document || '—', 'Teléfono:', customer.phone || '—'],
    ['Dirección:', customer.address || '—', '', ''],
  ];

  doc.setLineWidth(0.8);
  doc.setDrawColor(...BLACK);
  rows.forEach((row, rowIndex) => {
    let cellX = CUSTOMER_X;
    row.forEach((value, columnIndex) => {
      const width = columns[columnIndex];
      const cellY = CUSTOMER_Y + rowIndex * rowHeight;
      doc.rect(cellX, cellY, width, rowHeight, 'S');
      writeCell(doc, value, cellX, cellY, width, {
        bold: columnIndex === 0 || columnIndex === 2,
      });
      cellX += width;
    });
  });
}

function drawWatermark(doc, logoDataUrl, y) {
  if (!logoDataUrl) return;

  try {
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.11 }));
    doc.addImage(logoDataUrl, 'PNG', PRODUCT_X + 8, y + 18, PRODUCT_WIDTH - 16, 365);
    doc.restoreGraphicsState();
  } catch {
    // El talonario sigue siendo legible si el visor PDF no admite opacidad.
  }
}

function drawProductHeader(doc, y) {
  let cellX = PRODUCT_X;
  const labels = ['Cant.', 'Descripción', 'V. Unitario', 'Total'];

  doc.setFillColor(...RED);
  doc.setDrawColor(...BLACK);
  doc.rect(PRODUCT_X, y, PRODUCT_WIDTH, PRODUCT_HEADER_HEIGHT, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  labels.forEach((label, index) => {
    doc.text(label, cellX + 5, y + 14);
    cellX += PRODUCT_COLUMNS[index];
    if (index < labels.length - 1) doc.line(cellX, y, cellX, y + PRODUCT_HEADER_HEIGHT);
  });
}

function drawProductTable(doc, items, y, logoDataUrl) {
  drawWatermark(doc, logoDataUrl, y);
  drawProductHeader(doc, y);

  const rows = Array.from({ length: PRODUCT_ROWS_PER_PAGE }, (_, index) => items[index] || null);
  rows.forEach((item, rowIndex) => {
    const rowY = y + PRODUCT_HEADER_HEIGHT + rowIndex * PRODUCT_ROW_HEIGHT;
    let cellX = PRODUCT_X;
    const values = item
      ? [
        `${item.quantity}${item.unit ? ` ${item.unit}` : ''}`,
        item.description,
        formatReceiptCurrency(item.unitPrice),
        formatReceiptCurrency(item.total),
      ]
      : ['', '', '', ''];

    doc.setDrawColor(...BLACK);
    doc.setTextColor(...BLACK);
    values.forEach((value, columnIndex) => {
      const width = PRODUCT_COLUMNS[columnIndex];
      doc.rect(cellX, rowY, width, PRODUCT_ROW_HEIGHT, 'S');
      if (value) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        const align = columnIndex >= 2 ? 'right' : 'left';
        const textX = align === 'right' ? cellX + width - 6 : cellX + 6;
        doc.text(String(value), textX, rowY + 16, { align });
      }
      cellX += width;
    });
  });

  return y + PRODUCT_HEADER_HEIGHT + PRODUCT_ROWS_PER_PAGE * PRODUCT_ROW_HEIGHT;
}

function drawTotals(doc, receipt, y) {
  const total = Number(receipt.total || 0);
  const rows = [
    ['Subtotal:', formatReceiptCurrency(total), 'Firma Cliente:', '________________'],
    ['Descuento:', formatReceiptCurrency(0), 'Firma Vendedor:', '________________'],
    ['TOTAL:', formatReceiptCurrency(total), '', ''],
  ];

  rows.forEach((row, rowIndex) => {
    let cellX = TOTALS_X;
    const cellY = y + rowIndex * TOTALS_ROW_HEIGHT;
    row.forEach((value, columnIndex) => {
      const width = TOTALS_COLUMNS[columnIndex];
      const isTotalCell = rowIndex === 2 && columnIndex < 2;
      doc.setFillColor(...(isTotalCell ? LIGHT_GRAY : [255, 255, 255]));
      doc.setDrawColor(...BLACK);
      doc.rect(cellX, cellY, width, TOTALS_ROW_HEIGHT, isTotalCell ? 'FD' : 'S');
      writeCell(doc, value, cellX, cellY, width, {
        bold: rowIndex === 2 || columnIndex === 0 || columnIndex === 2,
        align: columnIndex === 1 || columnIndex === 3 ? 'right' : 'left',
      });
      cellX += width;
    });
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...GRAY);
  doc.text(`Forma de pago: ${paymentLabels[receipt.payment_status] || 'Contado'}`, TOTALS_X, y + 96);
}

function drawContinuationHeader(doc) {
  doc.setTextColor(...BLACK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Recibo de venta · continuación', PRODUCT_X, 40);
}

function createDocument(receipt, logoDataUrl) {
  const doc = new jsPDF({ unit: 'pt', format: 'letter', compress: true });
  const items = getReceiptItems(receipt);
  let remainingItems = items;
  let pageIndex = 0;

  while (true) {
    if (pageIndex === 0) {
      drawHeader(doc, logoDataUrl);
      drawCustomerTable(doc, receipt);
    } else {
      doc.addPage();
      drawContinuationHeader(doc);
    }

    const tableY = pageIndex === 0 ? PRODUCT_Y : 64;
    const pageItems = remainingItems.slice(0, PRODUCT_ROWS_PER_PAGE);
    const tableEnd = drawProductTable(doc, pageItems, tableY, logoDataUrl);
    remainingItems = remainingItems.slice(pageItems.length);

    if (remainingItems.length === 0) {
      drawTotals(doc, receipt, pageIndex === 0 ? TOTALS_Y : tableEnd + 12);
      break;
    }

    pageIndex += 1;
  }

  return doc;
}

async function loadLogo() {
  const paths = ['/branding/logo-transparent.png', '/branding/logo.png'];
  for (const path of paths) {
    const response = await fetch(path);
    if (!response.ok) continue;
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('No se pudo preparar el logo del recibo.'));
      reader.readAsDataURL(blob);
    });
  }
  throw new Error('No se pudo cargar el logo del recibo.');
}

export async function createReceiptPdf(receipt) {
  let logoDataUrl = null;
  try {
    logoDataUrl = await loadLogo();
  } catch {
    // El recibo sigue siendo utilizable aunque el logo no esté disponible.
  }
  return createDocument(receipt, logoDataUrl);
}

export async function downloadReceiptPdf(receipt) {
  const document = await createReceiptPdf(receipt);
  document.save(`recibo-venta-${receipt.receipt_number || 'nuevo'}.pdf`);
}

export async function openReceiptForPrinting(receipt) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) throw new Error('El navegador bloqueó la ventana de impresión. Permite ventanas emergentes e inténtalo de nuevo.');

  try {
    const document = await createReceiptPdf(receipt);
    const url = URL.createObjectURL(document.output('blob'));
    printWindow.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) {
    printWindow.close();
    throw error;
  }
}
