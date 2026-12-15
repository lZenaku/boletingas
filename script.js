/**
 * ============================================================
 *  GENERADOR DE BOLETA & QR - Zen-Aku
 *  script.js  |  Compatible 100% con GitHub Pages (sin backend)
 *
 *  Funcionalidad preservada del original Python:
 *  - Misma cadena QR: RUC|tipo|boleta|correlativo|igv|total|fecha|flag|dni|cripto|
 *  - Contadores persistentes por tienda (localStorage en vez de JSON)
 *  - IGV 18% automático
 *  - Validación de campos (tienda, fecha, total, DNI)
 *  - Vista previa de boleta térmica
 *  - Descarga de QR como PNG
 *  - Impresión / descarga de boleta (jsPDF)
 *  + Metro añadido (RUC 20109072177 · B793-01669008)
 * ============================================================
 */

'use strict';

/* ============================================================
   1. DATOS MAESTROS DE TIENDAS
   ============================================================ */
const TIENDAS = {
  Tottus: {
    ruc: '20508565934',
    boleta: 'BV55',
    correlativoInicial: 74351,
    emoji: '🛒',
    badgeClass: 'badge-tottus',
    color: '#e60028'
  },
  Sodimac: {
    ruc: '20112273922',
    boleta: 'B751',
    correlativoInicial: 304648,
    emoji: '🏗️',
    badgeClass: 'badge-sodimac',
    color: '#e87722'
  },
  Falabella: {
    ruc: '20547836473',
    boleta: 'BA46',
    correlativoInicial: 53173,
    emoji: '🛍️',
    badgeClass: 'badge-falabella',
    color: '#006ab4'
  },
  Ripley: {
    ruc: '20337564373',
    boleta: 'BVN22',
    correlativoInicial: 22076,
    emoji: '🏬',
    badgeClass: 'badge-ripley',
    color: '#6e1b7c'
  },
  Metro: {
    ruc: '20109072177',
    boleta: 'B793',
    correlativoInicial: 1669008,
    emoji: '🏪',
    badgeClass: 'badge-metro',
    color: '#009b3a'
  }
};

const TIPO_DOC   = '03';       // Boleta de Venta
const LS_KEY     = 'boletaQR_contadores_v1';

/* ============================================================
   2. GESTIÓN DE CONTADORES (localStorage)
   Equivalente al archivo contadores.json del original Python
   ============================================================ */
function cargarContadores() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      // Verificar que todas las tiendas estén presentes (Metro puede ser nueva)
      Object.keys(TIENDAS).forEach(tienda => {
        if (!saved[tienda]) {
          saved[tienda] = {
            boleta: TIENDAS[tienda].boleta,
            correlativo: TIENDAS[tienda].correlativoInicial
          };
        }
      });
      return saved;
    }
  } catch (_) { /* localStorage no disponible */ }

  // Valores por defecto (equivalente a contadores_default del Python)
  const defaults = {};
  Object.keys(TIENDAS).forEach(tienda => {
    defaults[tienda] = {
      boleta: TIENDAS[tienda].boleta,
      correlativo: TIENDAS[tienda].correlativoInicial
    };
  });
  return defaults;
}

function guardarContadores(contadores) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(contadores));
  } catch (_) { /* silenciar si privado */ }
}

/* Estado global de contadores */
let contadores = cargarContadores();

/* ============================================================
   3. UTILIDADES GENERALES
   ============================================================ */

/** Genera cripto equivalente al secrets.token_bytes(20) del Python */
function generarCripto() {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  // Base64 estándar (igual que Python base64.b64encode)
  return btoa(String.fromCharCode(...bytes));
}

/** Formatea número con 2 decimales (igual que f"{x:.2f}") */
function fmt2(n) { return parseFloat(n).toFixed(2); }

/** Rellena número con ceros a la izquierda — zfill(8) */
function zfill(n, width = 8) { return String(n).padStart(width, '0'); }

/** Muestra un toast de notificación */
function showToast(msg, type = 'info', duration = 2800) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast toast-${type} show`;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.className = 'toast';
  }, duration);
}

/** Obtiene la fecha local de hoy en formato YYYY-MM-DD. */
function hoyISO() {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = zfill(ahora.getMonth() + 1, 2);
  const dia = zfill(ahora.getDate(), 2);
  return `${anio}-${mes}-${dia}`;
}

function restablecerFecha() {
  const fecha = document.getElementById('inputFecha');
  const hoy = hoyISO();
  fecha.min = hoy;
  fecha.value = hoy;
}

/* ============================================================
   4. VALIDACIÓN DE FORMULARIO
   ============================================================ */
function setError(inputId, errId, msg) {
  const el = document.getElementById(inputId);
  const er = document.getElementById(errId);
  if (el) el.classList.add('error');
  if (er) er.textContent = msg;
  return false;
}
function clearError(inputId, errId) {
  const el = document.getElementById(inputId);
  const er = document.getElementById(errId);
  if (el) { el.classList.remove('error'); el.classList.add('success'); }
  if (er) er.textContent = '';
}
function resetFieldState(inputId, errId) {
  const el = document.getElementById(inputId);
  const er = document.getElementById(errId);
  if (el) { el.classList.remove('error', 'success'); }
  if (er) er.textContent = '';
}

function validarFormulario() {
  let ok = true;

  const tienda   = document.getElementById('selectTienda').value;
  const fecha    = document.getElementById('inputFecha').value;
  const totalStr = document.getElementById('inputTotal').value;
  const inclDNI  = document.getElementById('checkDNI').checked;
  const dniStr   = document.getElementById('inputDNI').value.trim();

  // — Tienda —
  if (!tienda) {
    setError('selectTienda', 'errTienda', 'Seleccione una tienda.');
    ok = false;
  } else {
    clearError('selectTienda', 'errTienda');
  }

  // — Fecha —
  if (!fecha) {
    setError('inputFecha', 'errFecha', 'Ingrese una fecha válida.');
    ok = false;
  } else {
    clearError('inputFecha', 'errFecha');
  }

  // — Total —
  if (!totalStr) {
    setError('inputTotal', 'errTotal', 'Ingrese el precio total.');
    ok = false;
  } else {
    const val = parseFloat(totalStr);
    if (isNaN(val) || val <= 0) {
      setError('inputTotal', 'errTotal', 'El precio debe ser un número positivo.');
      ok = false;
    } else {
      clearError('inputTotal', 'errTotal');
    }
  }

  // — DNI (solo si está activado) —
  if (inclDNI) {
    if (!/^\d{8}$/.test(dniStr)) {
      setError('inputDNI', 'errDNI', 'El DNI debe tener exactamente 8 dígitos numéricos.');
      ok = false;
    } else {
      clearError('inputDNI', 'errDNI');
    }
  } else {
    resetFieldState('inputDNI', 'errDNI');
  }

  return ok;
}

/* ============================================================
   5. GENERACIÓN DEL CÓDIGO QR
   Lógica exactamente igual al generar_codigo() de Python
   ============================================================ */
let qrInstance        = null; // instancia QRCode principal
let qrReceiptInstance = null; // instancia QRCode en la boleta

function generarCodigo() {
  if (!validarFormulario()) {
    showToast('Corrige los errores del formulario.', 'error');
    return;
  }

  const tienda    = document.getElementById('selectTienda').value;
  const fecha     = document.getElementById('inputFecha').value;
  const totalRaw  = parseFloat(document.getElementById('inputTotal').value);
  const inclDNI   = document.getElementById('checkDNI').checked;
  const dniStr    = inclDNI ? document.getElementById('inputDNI').value.trim() : '-';

  const datosTienda  = contadores[tienda];
  const ruc          = TIENDAS[tienda].ruc;
  const boletaCode   = datosTienda.boleta;
  const correlativo  = zfill(datosTienda.correlativo, 8);

  const igv          = parseFloat(fmt2(totalRaw * 0.18));
  const totalFmt     = fmt2(totalRaw);
  const igvFmt       = fmt2(igv);
  const cripto       = generarCripto();
  const flagDNI      = inclDNI ? '1' : '-';

  /* Cadena QR — formato idéntico al Python:
     RUC|tipo_doc|boleta_code|correlativo|igv|total|fecha|flag_dni|dni|cripto| */
  const textoFinal = `${ruc}|${TIPO_DOC}|${boletaCode}|${correlativo}|${igvFmt}|${totalFmt}|${fecha}|${flagDNI}|${dniStr}|${cripto}|`;

  // ── Mostrar cadena QR ──────────────────────────────────────
  document.getElementById('outputTexto').textContent = textoFinal;
  mostrar('sectionQRText');

  // ── Renderizar QR principal ────────────────────────────────
  renderizarQR('qrcode', textoFinal, 220);

  // ── Mostrar boleta ─────────────────────────────────────────
  actualizarBoleta({
    tienda, ruc, boletaCode, correlativo,
    fecha, total: totalRaw, igv,
    inclDNI, dni: dniStr,
    textoFinal
  });

  // ── Incrementar correlativo y persistir (equivalente a guardar_contadores) ──
  contadores[tienda].correlativo += 1;
  guardarContadores(contadores);

  // ── Info del correlativo actual ────────────────────────────
  document.getElementById('counterInfoText').textContent =
    `✅ Correlativo usado: ${boletaCode}-${correlativo} · Próximo: ${zfill(contadores[tienda].correlativo, 8)}`;
  mostrar('counterInfo');

  // ── Revelar tarjetas ──────────────────────────────────────
  mostrarConAnimacion('cardQR');
  mostrarConAnimacion('cardReceipt');

  showToast(`¡QR generado para ${tienda}! 🎉`, 'success');
}

/* ============================================================
   6. RENDERIZADO DE QR (usa qrcode.js CDN)
   ============================================================ */
function renderizarQR(containerId, texto, size) {
  const container = document.getElementById(containerId);
  container.innerHTML = ''; // limpiar QR anterior

  return new QRCode(container, {
    text: texto,
    width: size,
    height: size,
    colorDark:  '#000000',
    colorLight: '#ffffff',
    correctLevel: QRCode.CorrectLevel.M
  });
}

/* ============================================================
   7. BOLETA TÉRMICA (Vista previa)
   Replica la estructura del imprimir_boleta() de Python
   ============================================================ */
const STORE_EMOJIS = {
  Tottus: '🛒', Sodimac: '🏗️', Falabella: '🛍️', Ripley: '🏬', Metro: '🏪'
};

function actualizarBoleta({ tienda, ruc, boletaCode, correlativo, fecha, total, igv, inclDNI, dni, textoFinal }) {
  const opGravada = parseFloat(fmt2(total - igv));

  document.getElementById('rStoreLogo').textContent = STORE_EMOJIS[tienda] || '🛒';
  document.getElementById('rStoreName').textContent = tienda.toUpperCase();
  document.getElementById('rRUC').textContent       = `RUC: ${ruc}`;
  document.getElementById('rDocNum').textContent    = `${boletaCode}-${correlativo}`;
  document.getElementById('rFecha').textContent     = fecha;
  document.getElementById('rOpGravada').textContent = `S/ ${fmt2(opGravada)}`;
  document.getElementById('rIGV').textContent       = `S/ ${fmt2(igv)}`;
  document.getElementById('rTotal').textContent     = `S/ ${fmt2(total)}`;

  const rowDNI = document.getElementById('rRowDNI');
  if (inclDNI && dni !== '-') {
    document.getElementById('rDNI').textContent = dni;
    rowDNI.style.display = 'flex';
  } else {
    rowDNI.style.display = 'none';
  }

  // QR dentro de la boleta (tamaño pequeño, igual al de la boleta PDF original)
  renderizarQR('receiptQRCode', textoFinal, 90);
}

/* ============================================================
   8. DESCARGA DEL QR COMO PNG
   ============================================================ */
function descargarQR() {
  const container = document.getElementById('qrcode');
  const canvas    = container.querySelector('canvas');
  const img       = container.querySelector('img');

  if (canvas) {
    const link    = document.createElement('a');
    link.download = `qr_boleta_${Date.now()}.png`;
    link.href     = canvas.toDataURL('image/png');
    link.click();
    showToast('QR descargado como PNG ✅', 'success');
    return;
  }

  if (img) {
    // Fallback: convertir img a canvas
    const c = document.createElement('canvas');
    c.width  = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    const link    = document.createElement('a');
    link.download = `qr_boleta_${Date.now()}.png`;
    link.href     = c.toDataURL('image/png');
    link.click();
    showToast('QR descargado ✅', 'success');
    return;
  }

  showToast('Genera primero el código QR.', 'warn');
}

/* ============================================================
   9. IMPRESIÓN DE BOLETA (usa jsPDF — equivalente a reportlab)
   Papel térmico de 57 mm con altura según el contenido
   ============================================================ */
async function imprimirODescargarBoleta(descargar = false) {
  const { jsPDF } = window.jspdf;

  const tienda   = document.getElementById('selectTienda').value;
  const ruc      = TIENDAS[tienda]?.ruc ?? '00000000000';
  const totalStr = document.getElementById('inputTotal').value;
  const fecha    = document.getElementById('inputFecha').value;

  if (!tienda || !totalStr) {
    showToast('Genera una boleta primero.', 'warn');
    return;
  }

  const total    = parseFloat(totalStr);
  const igv      = parseFloat(fmt2(total * 0.18));
  const opGrav   = parseFloat(fmt2(total - igv));
  const inclDNI  = document.getElementById('checkDNI').checked;
  const dni      = inclDNI ? document.getElementById('inputDNI').value.trim() : null;

  // Datos del correlativo actual (ya fue incrementado, usar el anterior)
  const boletaCode  = contadores[tienda].boleta;
  const correlativo = zfill(contadores[tienda].correlativo - 1, 8);

  const pageWidth = 57;
  const sideMargin = 5;
  const bottomMargin = 6;
  const cx = pageWidth / 2;

  const yBase = dni ? 57 : 52;
  const yTotalsDivider = yBase + 25;
  const qrCanvas = document.querySelector('#qrcode canvas');
  const qrSize = 30;
  const qrY = yTotalsDivider + 5;
  const qrBottom = qrY + (qrCanvas ? qrSize : 0);
  const yFooter = qrBottom + (qrCanvas ? 7 : 0);
  const pageHeight = yFooter + bottomMargin;

  const doc = new jsPDF({
    unit: 'mm',
    format: [pageWidth, pageHeight],
    orientation: 'portrait'
  });

  // ── Fuente y colores ────────────────────────────────────────
  doc.setFont('Courier', 'bold');
  doc.setFontSize(10);
  doc.text(tienda.toUpperCase(), cx, 12, { align: 'center' });

  doc.setFont('Courier', 'normal');
  doc.setFontSize(8);
  doc.text(`RUC: ${ruc}`, cx, 17, { align: 'center' });

  doc.setFont('Courier', 'italic');
  doc.setFontSize(7);
  doc.text('Programmed by Zen-Aku', cx, 22, { align: 'center' });

  // ── Separador ───────────────────────────────────────────────
  doc.setFont('Courier', 'normal');
  doc.setFontSize(7);
  doc.text('- - - - - - - - - - - - - -', cx, 27, { align: 'center' });

  // ── Tipo de documento ────────────────────────────────────────
  doc.setFont('Courier', 'bold');
  doc.setFontSize(7.5);
  doc.text('BOLETA DE VENTA ELECTRONICA', cx, 32, { align: 'center' });
  doc.setFontSize(8);
  doc.text(`${boletaCode}-${correlativo}`, cx, 37, { align: 'center' });

  doc.setFont('Courier', 'normal');
  doc.setFontSize(7);
  doc.text('- - - - - - - - - - - - - -', cx, 41, { align: 'center' });

  // ── Fecha / DNI ──────────────────────────────────────────────
  doc.setFontSize(8);
  doc.text(`Fecha: ${fecha}`, sideMargin, 47);
  if (dni) {
    doc.text(`DNI: ${dni}`, sideMargin, 52);
  }

  // ── Separador ───────────────────────────────────────────────
  doc.setFontSize(7);
  doc.text('- - - - - - - - - - - - - -', cx, yBase, { align: 'center' });

  // ── Totales ─────────────────────────────────────────────────
  doc.setFont('Courier', 'normal');
  doc.setFontSize(8.5);
  doc.text(`OP. GRAVADA:`, sideMargin, yBase + 6);
  doc.text(`S/ ${fmt2(opGrav)}`, pageWidth - sideMargin, yBase + 6, { align: 'right' });

  doc.text(`I.G.V. (18%):`, sideMargin, yBase + 12);
  doc.text(`S/ ${fmt2(igv)}`, pageWidth - sideMargin, yBase + 12, { align: 'right' });

  doc.setFont('Courier', 'bold');
  doc.setFontSize(10);
  doc.text(`TOTAL:`, sideMargin, yBase + 20);
  doc.text(`S/ ${fmt2(total)}`, pageWidth - sideMargin, yBase + 20, { align: 'right' });

  doc.setFont('Courier', 'normal');
  doc.setFontSize(7);
  doc.text('- - - - - - - - - - - - - -', cx, yTotalsDivider, { align: 'center' });

  // ── QR como imagen ──────────────────────────────────────────
  if (qrCanvas) {
    const qrDataUrl = qrCanvas.toDataURL('image/png');
    const qrX = (pageWidth - qrSize) / 2;
    doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
  }

  doc.setFontSize(7);
  doc.text('¡Gracias por su compra!', cx, yFooter, { align: 'center' });

  // ── Guardar o imprimir ───────────────────────────────────────
  if (descargar) {
    doc.save(`boleta_${tienda}_${correlativo}.pdf`);
    showToast('PDF descargado ✅', 'success');
  } else {
    // Abrir en nueva pestaña para imprimir (equivalente a os.startfile del Python)
    const blob = doc.output('blob');
    const url  = URL.createObjectURL(blob);
    const w    = window.open(url, '_blank');
    if (w) {
      w.onload = () => { w.print(); };
    } else {
      // Si el popup fue bloqueado, descargamos directamente
      doc.save(`boleta_${tienda}_${correlativo}.pdf`);
      showToast('Popup bloqueado: PDF descargado en su lugar.', 'warn');
    }
    showToast('Abriendo boleta para imprimir 🖨️', 'info');
  }
}

/* ============================================================
   10. IMPRESIÓN DIRECTA DEL QR (solo el QR)
   ============================================================ */
function imprimirSoloQR() {
  const container = document.getElementById('qrcode');
  if (!container.querySelector('canvas') && !container.querySelector('img')) {
    showToast('Genera primero el código QR.', 'warn');
    return;
  }
  window.print();
}

/* ============================================================
   11. LIMPIAR FORMULARIO
   ============================================================ */
function limpiarFormulario() {
  document.getElementById('formBoleta').reset();

  // Limpiar estados de campo
  ['selectTienda','inputFecha','inputTotal','inputDNI'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('error', 'success');
  });
  ['errTienda','errFecha','errTotal','errDNI'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
  });

  // Ocultar sección DNI
  document.getElementById('groupDNI').style.display = 'none';
  document.getElementById('checkDNI').checked = false;

  // Limpiar hint RUC
  document.getElementById('hintRuc').textContent = 'RUC aparecerá aquí';
  document.getElementById('hintRuc').className   = 'field-hint';

  // Ocultar resultados
  ['sectionQRText','counterInfo','cardQR','cardReceipt'].forEach(ocultar);

  // Limpiar QR canvases
  document.getElementById('qrcode').innerHTML        = '';
  document.getElementById('receiptQRCode').innerHTML = '';

  restablecerFecha();

  showToast('Formulario limpiado 🗑️', 'info');
}

/* ============================================================
   12. UTILIDADES DE VISIBILIDAD
   ============================================================ */
function mostrar(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = '';
}
function ocultar(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}
function mostrarConAnimacion(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.display = '';
  el.classList.remove('animate-in');
  void el.offsetWidth; // reflow
  el.classList.add('animate-in');
}

/* ============================================================
   13. HINT DEL RUC AL CAMBIAR TIENDA
   ============================================================ */
function actualizarHintRUC() {
  const tienda = document.getElementById('selectTienda').value;
  const hint   = document.getElementById('hintRuc');
  if (tienda && TIENDAS[tienda]) {
    hint.textContent = `RUC: ${TIENDAS[tienda].ruc}`;
    hint.className   = `field-hint store-badge ${TIENDAS[tienda].badgeClass}`;
  } else {
    hint.textContent = 'RUC aparecerá aquí';
    hint.className   = 'field-hint';
  }
}

/* ============================================================
   14. TOGGLE DNI
   ============================================================ */
function toggleDNI() {
  const checked  = document.getElementById('checkDNI').checked;
  const groupDNI = document.getElementById('groupDNI');
  groupDNI.style.display = checked ? '' : 'none';
  if (!checked) {
    document.getElementById('inputDNI').value = '';
    resetFieldState('inputDNI', 'errDNI');
  }
}

/* ============================================================
   15. COPIAR TEXTO AL PORTAPAPELES
   ============================================================ */
async function copiarTextoQR() {
  const texto = document.getElementById('outputTexto').textContent;
  if (!texto) { showToast('No hay texto para copiar.', 'warn'); return; }
  try {
    await navigator.clipboard.writeText(texto);
    showToast('¡Copiado al portapapeles! 📋', 'success');
  } catch (_) {
    // Fallback para navegadores sin clipboard API
    const ta = document.createElement('textarea');
    ta.value = texto;
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0;';
    document.body.appendChild(ta);
    ta.focus(); ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('¡Copiado! 📋', 'success');
  }
}

/* ============================================================
   16. INICIALIZACIÓN DEL DOM
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {

  restablecerFecha();

  // ── Event Listeners ────────────────────────────────────────

  // Formulario submit → Generar
  document.getElementById('formBoleta').addEventListener('submit', e => {
    e.preventDefault();
    generarCodigo();
  });

  // Botón limpiar
  document.getElementById('btnLimpiar').addEventListener('click', limpiarFormulario);

  // Cambio de tienda → actualizar hint RUC
  document.getElementById('selectTienda').addEventListener('change', actualizarHintRUC);

  // Toggle DNI
  document.getElementById('checkDNI').addEventListener('change', toggleDNI);

  // Copiar QR text
  document.getElementById('btnCopiar').addEventListener('click', copiarTextoQR);

  // Descargar QR
  document.getElementById('btnDescargarQR').addEventListener('click', descargarQR);

  // Imprimir solo QR
  document.getElementById('btnImprimirQR').addEventListener('click', imprimirSoloQR);

  // Imprimir boleta completa
  document.getElementById('btnImprimirBoleta').addEventListener('click', () => {
    imprimirODescargarBoleta(false);
  });

  // Descargar PDF
  document.getElementById('btnDescargarPDF').addEventListener('click', () => {
    imprimirODescargarBoleta(true);
  });

  // ── Validación en tiempo real ───────────────────────────────
  document.getElementById('selectTienda').addEventListener('change', () => {
    const v = document.getElementById('selectTienda').value;
    if (v) clearError('selectTienda', 'errTienda');
    else   setError('selectTienda', 'errTienda', 'Seleccione una tienda.');
  });

  document.getElementById('inputFecha').addEventListener('change', () => {
    const v = document.getElementById('inputFecha').value;
    if (v) clearError('inputFecha', 'errFecha');
    else   setError('inputFecha', 'errFecha', 'Ingrese una fecha.');
  });

  document.getElementById('inputTotal').addEventListener('input', () => {
    const v = parseFloat(document.getElementById('inputTotal').value);
    if (!isNaN(v) && v > 0) clearError('inputTotal', 'errTotal');
    else if (document.getElementById('inputTotal').value)
      setError('inputTotal', 'errTotal', 'Ingrese un monto positivo.');
  });

  document.getElementById('inputDNI').addEventListener('input', () => {
    const v = document.getElementById('inputDNI').value.trim();
    if (/^\d{8}$/.test(v)) clearError('inputDNI', 'errDNI');
    else if (v.length > 0) setError('inputDNI', 'errDNI', 'El DNI debe tener exactamente 8 dígitos.');
    else resetFieldState('inputDNI', 'errDNI');
  });

  // Solo permitir dígitos en campo DNI
  document.getElementById('inputDNI').addEventListener('keypress', e => {
    if (!/\d/.test(e.key)) e.preventDefault();
  });
});
