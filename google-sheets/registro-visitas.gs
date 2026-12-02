/**
 * MueblesJP · Registro de visitas en Google Sheets
 *
 * Pega este archivo en Extensiones → Apps Script de una planilla nueva, ejecuta
 * `configurar` una vez y publícalo como aplicación web (ver LEEME.md).
 * Cada visita al sitio agrega una fila en la hoja "Visitas"; la hoja "Resumen" cuenta
 * visitas, visitantes distintos y de qué dispositivos, idiomas y zonas horarias vienen.
 */

const HOJA_VISITAS = 'Visitas';
const HOJA_RESUMEN = 'Resumen';
const COLUMNAS = ['Fecha', 'Visitante', 'Visita n.º', 'Idioma de la app', 'Idioma del navegador', 'Dispositivo', 'Navegador', 'Sistema', 'Pantalla', 'Zona horaria', 'Viene de', 'Página'];
const CAMPOS = ['visitor', 'visit', 'lang', 'browserLang', 'device', 'browser', 'os', 'screen', 'timeZone', 'referrer', 'page'];

/** Recibe la visita que manda la app. */
function doPost(e) {
  let datos;
  try {
    datos = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return ContentService.createTextOutput('json inválido');
  }
  const fila = [new Date()].concat(CAMPOS.map((c) => limpiar(datos[c])));
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    hojaVisitas().appendRow(fila);
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput('ok');
}

/** Para probar la URL en el navegador. */
function doGet() {
  return ContentService.createTextOutput('MueblesJP: registro de visitas activo.');
}

/** Texto corto y sin fórmulas: cualquiera puede mandar datos a esta URL. */
function limpiar(valor) {
  if (valor === undefined || valor === null) return '';
  if (typeof valor === 'number') return isFinite(valor) ? valor : '';
  let texto = String(valor).slice(0, 120).replace(/[\r\n\t]/g, ' ');
  if (/^[=+\-@]/.test(texto)) texto = "'" + texto;
  return texto;
}

function hojaVisitas() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  let hoja = libro.getSheetByName(HOJA_VISITAS);
  if (!hoja) {
    hoja = libro.insertSheet(HOJA_VISITAS, 0);
    hoja.appendRow(COLUMNAS);
    hoja.setFrozenRows(1);
    hoja.getRange(1, 1, 1, COLUMNAS.length).setFontWeight('bold').setBackground('#e2e8e4');
    hoja.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm');
  }
  return hoja;
}

/** Ejecútala una vez desde el editor: crea las hojas "Visitas" y "Resumen". */
function configurar() {
  hojaVisitas();
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  const resumen = libro.getSheetByName(HOJA_RESUMEN) || libro.insertSheet(HOJA_RESUMEN);
  resumen.clear();
  const v = "'" + HOJA_VISITAS + "'!";
  const totales = [
    ['Visitas totales', '=COUNTA(' + v + 'A2:A)'],
    ['Visitantes distintos', '=IFERROR(COUNTUNIQUE(' + v + 'B2:B), 0)'],
    ['Visitantes nuevos', '=COUNTIF(' + v + 'C2:C, 1)'],
    ['Visitas de los últimos 7 días', '=COUNTIF(' + v + 'A2:A, ">=" & (TODAY() - 7))'],
    ['Visitas de los últimos 30 días', '=COUNTIF(' + v + 'A2:A, ">=" & (TODAY() - 30))'],
    ['Última visita', '=IFERROR(MAX(' + v + 'A2:A), "")'],
  ];
  resumen.getRange(1, 1, totales.length, 2).setValues(totales);
  resumen.getRange(1, 1, totales.length, 1).setFontWeight('bold');
  resumen.getRange(totales.length, 2).setNumberFormat('yyyy-mm-dd hh:mm');

  // Tablas lado a lado: columna de "Visitas" a agrupar.
  const tablas = [
    ['F', 'D'], // Dispositivo
    ['J', 'G'], // Zona horaria
    ['G', 'J'], // Navegador
    ['D', 'M'], // Idioma de la app
    ['K', 'P'], // Viene de
  ];
  tablas.forEach(function (t) {
    const col = t[0];
    const destino = t[1];
    const consulta =
      '=QUERY(' + v + 'A1:L, "select ' + col + ', count(A) where A is not null and ' + col + " <> '' group by " + col + ' order by count(A) desc label count(A) \'Visitas\'", 1)';
    resumen.getRange(destino + '1').setFormula(consulta);
    resumen.getRange(destino + '1:' + String.fromCharCode(destino.charCodeAt(0) + 1) + '1').setFontWeight('bold');
  });
  resumen.autoResizeColumns(1, 17);
  SpreadsheetApp.getUi().alert('Listo: hojas "Visitas" y "Resumen" creadas. Ahora publícalo como aplicación web.');
}
