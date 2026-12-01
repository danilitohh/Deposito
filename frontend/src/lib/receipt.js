import { jsPDF } from 'jspdf';

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN_X = 56;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const RED = [232, 0, 0];
const BLACK = [20, 20, 20];
const GRAY = [105, 105, 105];
const LIGHT_GRAY = [226, 226, 226];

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
  const text = String(value || '—');
  const lines = doc.splitTextToSize(text, Math.max(width - 10, 20));
  doc.setFont('helvetica', options.bold ? 'bold' : 'normal');
  doc.setFontSize(options.size || 9);
  doc.setTextColor(...(options.color || BLACK));
  const textX = options.align === 'right' ? x + width - 5 : x + 5;
  doc.text(lines[0] || '—', textX, y + 17, { align: options.align || 'left' });
}

function drawHeader(doc, logoDataUrl) {
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', PAGE_WIDTH / 2 - 58, 18, 116, 98);
  }

  doc.setTextColor(...BLACK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('DEPOSITO LA Y', PAGE_WIDTH / 2, 132, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Todo para la construcción', PAGE_WIDTH / 2, 146, { align: 'center' });
  doc.setFontSize(10);
  doc.text('NIT: 15 327 915-3', PAGE_WIDTH / 2, 160, { align: 'center' });
}

function drawCustomerTable(doc, receipt) {
  const customer = receiptCustomer(receipt);
  const x = MARGIN_X;
  const y = 174;
  const rowHeight = 25;
  const columns = [70, 200, 70, CONTENT_WIDTH - 340];
  const rows = [
    ['Cliente:', customer.name || '—', 'Fecha:', formatReceiptDate(receipt.operation_date)],
    ['Cédula:', customer.document || '—', 'Teléfono:', customer.phone || '—'],
    ['Dirección:', customer.address || '—', '', ''],
  ];

  doc.setLineWidth(0.8);
  doc.setDrawColor(...BLACK);
  rows.forEach((row, rowIndex) => {
    let cellX = x;
    row.forEach((value, columnIndex) => {
      const width = columns[columnIndex];
      doc.rect(cellX, y + rowIndex * rowHeight, width, rowHeight);
      writeCell(doc, value, cellX, y + rowIndex * rowHeight, width, {
        bold: columnIndex === 0 || columnIndex === 2,
      });
      cellX += width;
    });
  });
}

function drawWatermark(doc) {
  doc.setTextColor(247, 231, 231);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(58);
  doc.text('DEPOSITO', PAGE_WIDTH / 2, 520, { align: 'center' });
  doc.setFontSize(44);
  doc.text('LAY', PAGE_WIDTH / 2, 565, { align: 'center' });
}

function drawTableHeader(doc, y) {
  const columns = [52, 250, 100, CONTENT_WIDTH - 402];
  const labels = ['Cant.', 'Descripción', 'V. Unitario', 'Total'];
  let x = MARGIN_X;

  doc.setFillColor(...RED);
  doc.setDrawColor(...BLACK);
  doc.rect(MARGIN_X, y, CONTENT_WIDTH, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  labels.forEach((label, index) => {
    doc.text(label, x + 6, y + 16);
    x += columns[index];
    if (index < labels.length - 1) doc.line(x, y, x, y + 24);
  });
  return columns;
}

function drawItemsTable(doc, items) {
  let y = 264;
  let columns = drawTableHeader(doc, y);
  y += 24;

  const rows = items.length ? items : [{ quantity: '', description: 'Sin productos', unitPrice: 0, total: 0 }];
  rows.forEach((item) => {
    if (y + 24 > 640) {
      doc.addPage();
      y = 52;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...BLACK);
      doc.text('Recibo de venta · continuación', MARGIN_X, 32);
      columns = drawTableHeader(doc, y);
      y += 24;
    }

    let x = MARGIN_X;
    const values = [
      item.quantity === '' ? '' : `${item.quantity}${item.unit ? ` ${item.unit}` : ''}`,
      item.description,
      formatReceiptCurrency(item.unitPrice),
      formatReceiptCurrency(item.total),
    ];
    doc.setDrawColor(...BLACK);
    doc.setTextColor(...BLACK);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    values.forEach((value, index) => {
      doc.rect(x, y, columns[index], 24);
      const align = index >= 2 ? 'right' : 'left';
      const textX = align === 'right' ? x + columns[index] - 6 : x + 6;
      doc.text(String(value || ''), textX, y + 16, { align });
      x += columns[index];
    });
    y += 24;
  });

  return y;
}

function drawTotals(doc, receipt, y) {
  if (y + 118 > PAGE_HEIGHT - 35) {
    doc.addPage();
    y = 48;
  } else {
    y += 14;
  }

  const x = 86;
  const width = 440;
  const columns = [80, 120, 120, width - 320];
  const rowHeight = 25;
  const total = Number(receipt.total || 0);
  const rows = [
    ['Subtotal:', formatReceiptCurrency(total), 'Firma Cliente:', '________________'],
    ['Descuento:', formatReceiptCurrency(0), 'Firma Vendedor:', '________________'],
    ['TOTAL:', formatReceiptCurrency(total), '', ''],
  ];

  rows.forEach((row, rowIndex) => {
    let cellX = x;
    row.forEach((value, columnIndex) => {
      const cellY = y + rowIndex * rowHeight;
      doc.setFillColor(...(rowIndex === 2 && columnIndex < 2 ? LIGHT_GRAY : [255, 255, 255]));
      doc.setDrawColor(...BLACK);
      doc.rect(cellX, cellY, columns[columnIndex], rowHeight, rowIndex === 2 && columnIndex < 2 ? 'FD' : 'S');
      writeCell(doc, value, cellX, cellY, columns[columnIndex], {
        bold: rowIndex === 2 || columnIndex === 0 || columnIndex === 2,
        align: columnIndex === 1 || columnIndex === 3 ? 'right' : 'left',
      });
      cellX += columns[columnIndex];
    });
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...GRAY);
  doc.text(`Forma de pago: ${paymentLabels[receipt.payment_status] || 'Contado'}`, x, y + 91);
  doc.text('Gracias por su compra', 12, PAGE_HEIGHT - 16);
}

function createDocument(receipt, logoDataUrl) {
  const doc = new jsPDF({ unit: 'pt', format: 'letter', compress: true });
  drawHeader(doc, logoDataUrl);
  drawCustomerTable(doc, receipt);
  drawWatermark(doc);
  const y = drawItemsTable(doc, getReceiptItems(receipt));
  drawTotals(doc, receipt, y);
  return doc;
}

async function loadLogo() {
  const response = await fetch('/branding/logo.png');
  if (!response.ok) throw new Error('No se pudo cargar el logo del recibo.');
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('No se pudo preparar el logo del recibo.'));
    reader.readAsDataURL(blob);
  });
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
