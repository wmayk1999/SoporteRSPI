/**
 * Soporte técnico - Red de Salud Puerto Inca
 * Recibe solicitudes del formulario público y entrega el panel solo a las cuentas autorizadas.
 *
 * Los datos privados NO van en este archivo. Se guardan en
 * Configuración del proyecto > Propiedades del script:
 *   SPREADSHEET_ID    ID de la hoja de Google
 *   GOOGLE_CLIENT_ID  ID de cliente OAuth (el mismo que en config.js)
 *   ADMIN_EMAILS      cuentas que pueden entrar, separadas por comas
 *   EMAIL_SOPORTE     correo que recibe los avisos
 */
const VERSION = '2026-12-22 mensajes'; // se ve al abrir la dirección del script
const HOJA = 'DataSoporteSistemas';
const HOJA_PAPELERA = 'Papelera'; // se crea sola al eliminar el primer ticket
const ZONA = 'America/Lima';
const COLUMNAS = 18;
const COL_TICKET = 16;
const COL_ESTADO = 17;
const SESION_SEGUNDOS = 21600; // 6 horas, el máximo de CacheService
const MAX_POR_HORA = 6;        // solicitudes por DNI


const MOTIVO_2027 = 'Habilitar para el año 2027';
const ENLACES = {
  'HIS MINSA': 'https://websalud.minsa.gob.pe/hisminsa',
  'SIHCE': 'https://sihce.minsa.gob.pe/',
  'SUSALUD': 'https://app8.susalud.gob.pe:8380/login',
  'FICHAS FAMILIARES': 'https://fichafamiliar.diresahuanuco.gob.pe/',
  'REFCON': 'https://refcon.minsa.gob.pe/refconv02/'
};

function doGet() {
  return json_({ status: 'success', message: 'Servicio de soporte activo', version: VERSION });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) throw new ErrorUsuario_('Solicitud vacía');
    const datos = JSON.parse(e.postData.contents);
    switch (datos.action) {
      case undefined: // el formulario anterior no envía "action"
      case 'nuevoTicket': return json_(nuevoTicket_(datos));
      case 'login': return json_(login_(datos));
      case 'logout': return json_(logout_(datos));
      case 'getTickets': exigirSesion_(datos); return json_(obtenerTickets_());
      case 'responderTicket': exigirSesion_(datos); return json_(responderTicket_(datos));
      case 'eliminarTicket': exigirSesion_(datos); return json_(eliminarTicket_(datos));
      case 'getPapelera': exigirSesion_(datos); return json_(obtenerPapelera_());
      case 'restaurarTicket': exigirSesion_(datos); return json_(restaurarTicket_(datos));
      default: throw new ErrorUsuario_('Acción no reconocida');
    }
  } catch (error) {
    if (error instanceof ErrorUsuario_) {
      return json_({ status: 'error', code: error.code, message: error.message });
    }
    console.error(error && error.stack ? error.stack : String(error));
    return json_({ status: 'error', code: 'INTERNO', message: 'No se pudo completar la operación. Intente nuevamente.' });
  }
}

class ErrorUsuario_ extends Error {
  constructor(mensaje, code) {
    super(mensaje);
    this.code = code || 'DATOS';
  }
}

/* ---------- Sesión ---------- */

function login_(datos) {
  const token = texto_(datos.idToken, 4096);
  if (!token) throw new ErrorUsuario_('No se recibió la cuenta de Google', 'SESION');

  // Google comprueba la firma y el vencimiento del token.
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new ErrorUsuario_('Google no pudo validar la cuenta', 'SESION');
  const t = JSON.parse(r.getContentText());

  const emisores = ['accounts.google.com', 'https://accounts.google.com'];
  const valido = t.aud === propiedad_('GOOGLE_CLIENT_ID') && emisores.indexOf(t.iss) !== -1 &&
    Number(t.exp) * 1000 > Date.now() && String(t.email_verified) === 'true';
  if (!valido) throw new ErrorUsuario_('La sesión de Google no es válida', 'SESION');

  const correo = String(t.email).toLowerCase();
  const permitidos = propiedad_('ADMIN_EMAILS').toLowerCase().split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  if (permitidos.indexOf(correo) === -1) throw new ErrorUsuario_('Esta cuenta no tiene acceso al panel', 'NO_AUTORIZADO');

  const sesion = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  CacheService.getScriptCache().put(claveSesion_(sesion), correo, SESION_SEGUNDOS);
  return { status: 'success', sesion: sesion, correo: correo };
}

function logout_(datos) {
  const sesion = texto_(datos.sesion, 200);
  if (sesion) CacheService.getScriptCache().remove(claveSesion_(sesion));
  return { status: 'success' };
}

function exigirSesion_(datos) {
  const sesion = texto_(datos.sesion, 200);
  const correo = sesion && CacheService.getScriptCache().get(claveSesion_(sesion));
  if (!correo) throw new ErrorUsuario_('Su sesión terminó. Inicie sesión nuevamente.', 'SESION');
}

function claveSesion_(sesion) {
  const h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sesion);
  return 'sesion:' + Utilities.base64EncodeWebSafe(h);
}

/* ---------- Tickets ---------- */

function nuevoTicket_(d) {
  if (d.sitioWeb) throw new ErrorUsuario_('Solicitud rechazada'); // campo trampa contra robots

  const s = {
    sistema: texto_(d.sistema, 40),
    microred: texto_(d.microred, 40),
    establecimiento: texto_(d.establecimiento, 120),
    dni: texto_(d.dni, 9),
    nombre: texto_(d.nombreApellidos, 120).toUpperCase(),
    fechaNacimiento: texto_(d.fechaNacimiento, 10),
    correo: texto_(d.correo, 120).toLowerCase(),
    whatsapp: texto_(d.whatsapp, 9),
    profesion: texto_(d.profesion, 60),
    nroColegio: texto_(d.nroColegio, 20),
    modalidad: texto_(d.modalidadContrato, 60),
    finContrato: texto_(d.finContrato, 10),
    motivo: texto_(d.motivo, 200),
    descripcion: texto_(d.descripcionDetallada, 2000)
  };

  // Las listas viven solo en datos.js: agregar una opción no exige volver a publicar este script.
  if (!s.sistema) throw new ErrorUsuario_('Seleccione el sistema');
  if (!s.microred) throw new ErrorUsuario_('Seleccione la MicroRed');
  if (!s.establecimiento) throw new ErrorUsuario_('Seleccione el establecimiento');
  if (!s.motivo) throw new ErrorUsuario_('Seleccione el motivo');
  if (!/^\d{8,9}$/.test(s.dni)) throw new ErrorUsuario_('El DNI debe tener 8 o 9 dígitos');
  if (!s.nombre) throw new ErrorUsuario_('Escriba sus nombres y apellidos');
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(s.correo)) throw new ErrorUsuario_('El correo no es válido');
  if (!/^9\d{8}$/.test(s.whatsapp)) throw new ErrorUsuario_('El WhatsApp debe tener 9 dígitos y empezar en 9');
  if (s.sistema === 'SUSALUD' && !s.fechaNacimiento) throw new ErrorUsuario_('Indique su fecha de nacimiento');

  const cache = CacheService.getScriptCache();
  const clave = 'envios:' + s.dni;
  const envios = Number(cache.get(clave) || 0);
  if (envios >= MAX_POR_HORA) throw new ErrorUsuario_('Ya registró varias solicitudes. Espere una hora para enviar otra.');

  const ticket = conBloqueo_(function () {
    const hoja = hoja_();
    // El aviso no dice nada del ticket anterior: cualquiera puede escribir un DNI ajeno.
    if (hayIgualPendienteHoy_(hoja, s)) throw new ErrorUsuario_('Hoy ya se registró una solicitud con este DNI para el mismo sistema y motivo. Espere la respuesta antes de enviar otra.', 'REPETIDO');
    const numero = numeroTicket_(hoja);
    const rango = hoja.getRange(filaNueva_(hoja), 1, 1, COLUMNAS);
    // Como texto: conserva los ceros del DNI y evita que un dato se ejecute como fórmula.
    rango.setNumberFormat('@');
    rango.setValues([[
      s.sistema, s.microred, s.establecimiento, s.dni, s.nombre, s.fechaNacimiento, s.correo, s.whatsapp,
      s.profesion, s.nroColegio, s.modalidad, s.finContrato, s.motivo, s.descripcion,
      new Date().toLocaleString('es-PE', { timeZone: ZONA }), numero, 'Pendiente', ''
    ]]);
    SpreadsheetApp.flush();
    return numero;
  });
  cache.put(clave, String(envios + 1), 3600);

  // El ticket ya quedó guardado: un fallo de correo no debe perderlo.
  const correos = {
    soporte: intentarCorreo_(function () { correoSoporte_(s, ticket); }),
    usuario: intentarCorreo_(function () { correoRecibido_(s, ticket); })
  };
  return { status: 'success', ticket: ticket, correoEnviado: correos.usuario };
}

function obtenerTickets_() {
  const hoja = hoja_();
  const n = hoja.getLastRow() - 1;
  if (n < 1) return { status: 'success', tickets: [], papelera: true };
  const tickets = hoja.getRange(2, 1, n, COLUMNAS).getValues().map(aTicket_).filter(function (t) { return t.ticket; });
  return { status: 'success', tickets: tickets, papelera: true };
}

function responderTicket_(d) {
  const numero = texto_(d.ticket, 40);
  const respuesta = texto_(d.respuesta, 5000);
  if (!numero || !respuesta) throw new ErrorUsuario_('Escriba la respuesta');

  return conBloqueo_(function () {
    const hoja = hoja_();
    const fila = filaDe_(hoja, numero);
    if (!fila) throw new ErrorUsuario_('No se encontró el ticket');

    // Los datos del solicitante salen de la hoja, no del navegador.
    const t = aTicket_(hoja.getRange(fila, 1, 1, COLUMNAS).getValues()[0]);
    if (t.estado === 'Atendido') throw new ErrorUsuario_('Este ticket ya fue atendido', 'YA_ATENDIDO');

    const rango = hoja.getRange(fila, COL_ESTADO, 1, 2);
    rango.setNumberFormat('@');
    rango.setValues([['Atendido', respuesta]]);
    SpreadsheetApp.flush();
    const enviado = intentarCorreo_(function () { correoRespuesta_(t, respuesta); });
    return { status: 'success', ticket: numero, correoEnviado: enviado };
  });
}

/** El día sale del número (TK-aaaammdd-0000), que tiene el mismo formato en los tickets antiguos. */
function hayIgualPendienteHoy_(hoja, s) {
  const n = hoja.getLastRow() - 1;
  if (n < 1) return false;
  const hoy = 'TK-' + Utilities.formatDate(new Date(), ZONA, 'yyyyMMdd') + '-';
  return hoja.getRange(2, 1, n, COLUMNAS).getValues().some(function (f) {
    if (String(f[COL_TICKET - 1]).trim().indexOf(hoy) !== 0) return false;
    const t = aTicket_(f);
    return t.estado === 'Pendiente' && t.dni === s.dni && t.sistema === s.sistema && t.motivo === s.motivo;
  });
}

/* ---------- Papelera ---------- */

function eliminarTicket_(d) {
  const numero = texto_(d.ticket, 40);
  return conBloqueo_(function () {
    const hoja = hoja_();
    const fila = numero && filaDe_(hoja, numero);
    if (!fila) throw new ErrorUsuario_('No se encontró el ticket', 'NO_EXISTE');
    const papelera = papelera_(true);
    mover_(hoja, fila, papelera, numero, function (destino) {
      const celda = papelera.getRange(destino, COLUMNAS + 1);
      celda.setNumberFormat('@');
      celda.setValue(new Date().toLocaleString('es-PE', { timeZone: ZONA }));
    });
    return { status: 'success', ticket: numero };
  });
}

function restaurarTicket_(d) {
  const numero = texto_(d.ticket, 40);
  return conBloqueo_(function () {
    const papelera = papelera_(false);
    const fila = numero && papelera && filaDe_(papelera, numero);
    if (!fila) throw new ErrorUsuario_('El ticket no está en la papelera', 'NO_EXISTE');
    mover_(papelera, fila, hoja_(), numero);
    return { status: 'success', ticket: numero };
  });
}

function obtenerPapelera_() {
  const papelera = papelera_(false);
  const n = papelera ? papelera.getLastRow() - 1 : 0;
  if (n < 1) return { status: 'success', tickets: [] };
  const tickets = papelera.getRange(2, 1, n, COLUMNAS + 1).getValues().map(function (f) {
    const t = aTicket_(f);
    t.eliminado = String(f[COLUMNAS]);
    return t;
  }).filter(function (t) { return t.ticket; });
  return { status: 'success', tickets: tickets };
}

/** Copia y guarda antes de borrar: si algo falla a la mitad, el ticket queda repetido, nunca perdido. */
function mover_(origen, fila, destino, numero, alCopiar) {
  let nueva = filaDe_(destino, numero);
  if (!nueva) {
    nueva = filaNueva_(destino);
    origen.getRange(fila, 1, 1, COLUMNAS).copyTo(destino.getRange(nueva, 1, 1, COLUMNAS));
  }
  if (alCopiar) alCopiar(nueva);
  SpreadsheetApp.flush();
  if (filaDe_(destino, numero) !== nueva) throw new Error('No se pudo copiar el ticket ' + numero);
  origen.deleteRow(fila);
  SpreadsheetApp.flush();
}

function papelera_(crear) {
  const libro = SpreadsheetApp.openById(propiedad_('SPREADSHEET_ID'));
  let hoja = libro.getSheetByName(HOJA_PAPELERA);
  if (!hoja && crear) {
    hoja = libro.insertSheet(HOJA_PAPELERA, libro.getSheets().length);
    hoja.getRange(1, 1, 1, COLUMNAS + 1).setValues([['Sistema', 'MicroRed', 'Establecimiento', 'DNI', 'Nombre', 'Nacimiento', 'Correo', 'WhatsApp',
      'Profesión', 'N° colegio', 'Modalidad', 'Fin de contrato', 'Motivo', 'Descripción', 'Fecha', 'Ticket', 'Estado', 'Respuesta', 'Eliminado el']]);
  }
  return hoja;
}

/** Número de fila del ticket, o 0 si no está. */
function filaDe_(hoja, numero) {
  const n = hoja.getLastRow() - 1;
  if (n < 1) return 0;
  const i = hoja.getRange(2, COL_TICKET, n, 1).getValues().findIndex(function (f) { return String(f[0]).trim() === numero; });
  return i === -1 ? 0 : i + 2;
}

function filaNueva_(hoja) {
  const fila = hoja.getLastRow() + 1;
  if (fila > hoja.getMaxRows()) hoja.insertRowsAfter(hoja.getMaxRows(), 1);
  return fila;
}

function aTicket_(f) {
  let dni = String(f[3]).trim();
  if (/^\d{1,7}$/.test(dni)) dni = dni.padStart(8, '0'); // la hoja antigua quitó los ceros iniciales
  return {
    sistema: String(f[0]), microred: String(f[1]), establecimiento: String(f[2]), dni: dni, nombre: String(f[4]),
    fechaNacimiento: fecha_(f[5]), correo: String(f[6]).trim(), whatsapp: String(f[7]), profesion: String(f[8]),
    nroColegio: String(f[9]), modalidad: String(f[10]), finContrato: fecha_(f[11]), motivo: String(f[12]),
    descripcion: String(f[13]),
    fecha: esFecha_(f[14]) ? f[14].toLocaleString('es-PE', { timeZone: ZONA }) : String(f[14]),
    ticket: String(f[15]).trim(), estado: String(f[16]) === 'Atendido' ? 'Atendido' : 'Pendiente', respuesta: String(f[17])
  };
}

function numeroTicket_(hoja) {
  const papelera = papelera_(false);
  const dia = Utilities.formatDate(new Date(), ZONA, 'yyyyMMdd');
  for (let k = 0; k < 200; k++) {
    const numero = 'TK-' + dia + '-' + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    if (!filaDe_(hoja, numero) && !(papelera && filaDe_(papelera, numero))) return numero;
  }
  throw new Error('Sin números de ticket libres');
}

/* ---------- Correos ---------- */

function intentarCorreo_(enviar) {
  try { enviar(); return true; } catch (error) { console.error('Correo: ' + error); return false; }
}

function plantilla_(titulo, cuerpo) {
  return '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #cfdbd2">' +
    '<div style="background:#123f2b;color:#fff;padding:22px 26px"><div style="font-size:13px">Red de Salud Puerto Inca · Soporte técnico</div>' +
    '<div style="font-size:22px;font-weight:bold;margin-top:4px">' + esc_(titulo) + '</div></div>' +
    '<div style="padding:26px;color:#17291f;font-size:15px;line-height:1.5">' + cuerpo + '</div>' +
    '<div style="background:#eef3ee;padding:14px 26px;font-size:13px;color:#50635a">Área de Estadística e Informática</div></div>';
}

function filas_(pares) {
  return pares.filter(function (p) { return p[1]; }).map(function (p) {
    return '<p style="margin:6px 0"><strong>' + p[0] + ':</strong> ' + esc_(p[1]) + '</p>';
  }).join('');
}

function correoSoporte_(s, ticket) {
  MailApp.sendEmail({
    to: propiedad_('EMAIL_SOPORTE'), name: 'Sistema de Soporte RSPI', replyTo: s.correo,
    subject: 'Nueva solicitud de soporte - ' + ticket,
    htmlBody: plantilla_('Nueva solicitud ' + ticket, filas_([
      ['Sistema', s.sistema], ['Motivo', s.motivo], ['Descripción', s.descripcion], ['Nombre', s.nombre], ['DNI', s.dni],
      ['Profesión', s.profesion], ['MicroRed', s.microred], ['Establecimiento', s.establecimiento],
      ['WhatsApp', s.whatsapp], ['Correo', s.correo]]))
  });
}

function correoRecibido_(s, ticket) {
  MailApp.sendEmail({
    to: s.correo, name: 'Soporte Técnico RSPI', replyTo: propiedad_('EMAIL_SOPORTE'),
    subject: 'Solicitud recibida - Ticket ' + ticket,
    htmlBody: plantilla_('Solicitud recibida', '<p>Estimado/a <strong>' + esc_(s.nombre) + '</strong>:</p>' +
      '<p>Registramos su solicitud. Su número de ticket es:</p><p style="font-size:24px;font-weight:bold;color:#17603f">' + ticket + '</p>' +
      filas_([['Sistema', s.sistema], ['Motivo', s.motivo], ['Establecimiento', s.establecimiento]]) +
      '<p>Le enviaremos la respuesta a esta dirección de correo.</p>' + aviso2027_(s))
  });
}

function aviso2027_(s) {
  if (s.motivo !== MOTIVO_2027) return '';
  const enlace = ENLACES[s.sistema];
  return '<p style="background:#fff0d6;padding:14px;border-radius:8px"><strong>Importante:</strong> cuando le avisemos que su usuario está habilitado, ingrese ese mismo día para activarlo.' +
    (enlace ? '<br><a href="' + enlace + '">' + enlace + '</a>' : '') + '</p>';
}

function correoRespuesta_(t, respuesta) {
  MailApp.sendEmail({
    to: t.correo, name: 'Soporte Técnico RSPI', replyTo: propiedad_('EMAIL_SOPORTE'),
    subject: 'Respuesta a su ticket ' + t.ticket,
    htmlBody: plantilla_('Respuesta a su ticket ' + t.ticket, '<p>Estimado/a <strong>' + esc_(t.nombre) + '</strong>:</p>' +
      '<div style="background:#eef3ee;padding:18px;border-radius:8px;white-space:pre-wrap">' + esc_(respuesta) + '</div>' +
      '<p>Si tiene otra consulta, contacte con el administrador del sistema.</p>')
  });
}

/* ---------- Utilidades ---------- */

function hoja_() {
  const hoja = SpreadsheetApp.openById(propiedad_('SPREADSHEET_ID')).getSheetByName(HOJA);
  if (!hoja) throw new Error('No existe la hoja ' + HOJA);
  if (hoja.getMaxColumns() < COLUMNAS) hoja.insertColumnsAfter(hoja.getMaxColumns(), COLUMNAS - hoja.getMaxColumns());
  return hoja;
}

function conBloqueo_(fn) {
  const bloqueo = LockService.getScriptLock();
  if (!bloqueo.tryLock(20000)) throw new ErrorUsuario_('El sistema está ocupado. Intente en un momento.');
  try { return fn(); } finally { bloqueo.releaseLock(); }
}

function propiedad_(nombre) {
  const v = PropertiesService.getScriptProperties().getProperty(nombre);
  if (!v) throw new Error('Falta la propiedad del script ' + nombre);
  return v.trim();
}

function texto_(v, max) {
  return v === undefined || v === null ? '' : String(v).trim().slice(0, max);
}

function esFecha_(v) {
  return Object.prototype.toString.call(v) === '[object Date]';
}

function fecha_(v) {
  if (esFecha_(v)) return Utilities.formatDate(v, ZONA, 'dd/MM/yyyy');
  return String(v).replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');
}

function esc_(v) {
  return String(v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Ejecútela una vez desde el editor: pide los permisos y revisa la configuración. No modifica la hoja ni envía correos. */
function revisarConfiguracion() {
  ['SPREADSHEET_ID', 'GOOGLE_CLIENT_ID', 'ADMIN_EMAILS', 'EMAIL_SOPORTE'].forEach(propiedad_);
  const filas = hoja_().getLastRow();
  UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo', { muteHttpExceptions: true });
  console.log('Todo listo. Filas en la hoja: ' + filas + '. Correos disponibles hoy: ' + MailApp.getRemainingDailyQuota());
}
