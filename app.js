'use strict';
const $ = (id) => document.getElementById(id);
const el = (tag, props, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos.filter((h) => h != null)); return n; };
const MOTIVO = Object.fromEntries(MOTIVOS);
const POR_PAGINA = 15;

class ErrorServicio extends Error { constructor(mensaje, code) { super(mensaje); this.code = code; } }

// text/plain evita la consulta previa CORS, que Apps Script no responde.
async function llamar(action, datos) {
  let r;
  try {
    const resp = await fetch(CONFIG.SCRIPT_URL, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...datos, action }) });
    r = await resp.json();
  } catch (e) { throw new ErrorServicio('No hay conexión con el servicio. Revise su internet e intente nuevamente.', 'RED'); }
  if (r.status !== 'success') throw new ErrorServicio(r.message || 'No se pudo completar la operación', r.code);
  return r;
}

let avisoId;
function avisar(texto) { $('aviso').textContent = texto; $('aviso').hidden = false; clearTimeout(avisoId); avisoId = setTimeout(() => { $('aviso').hidden = true; }, 6000); }
function error(id, texto) { $(id).textContent = texto || ''; $(id).hidden = !texto; }

const ES_ANGOSTO = matchMedia('(max-width:1239px)'); // el mismo corte que estilos.css

/* ---------- Formulario ---------- */
const form = $('form'), campo = form.elements;

function llenar(select, opciones, vacio) { select.replaceChildren(el('option', { value: '', textContent: vacio }), ...opciones.map(([v, t]) => el('option', { value: v, textContent: t }))); }
function establecimientos() { const m = campo.microred.value; llenar(campo.establecimiento, (ESTABLECIMIENTOS[m] || []).map((x) => [x, x]), m ? 'Seleccione' : 'Primero elija la MicroRed'); }
function condicional(id, nombre, visible) { $(id).hidden = !visible; campo[nombre].required = visible; if (!visible) campo[nombre].value = ''; }
function condicionales() {
  $('nombre-completo').textContent = campo.establecimiento.value.length > 24 ? campo.establecimiento.value : ''; // en el celular, la lista lo corta
  const profesion = campo.profesion.value;
  $('campo-colegio').hidden = !profesion || ES_TECNICO(profesion);
  if ($('campo-colegio').hidden) campo.nroColegio.value = '';
  const conDetalle = MOTIVOS_CON_DETALLE.includes(campo.motivo.value);
  campo.descripcionDetallada.required = conDetalle;
  $('detalle-opcional').textContent = conDetalle ? '' : '(opcional)';
  if (!conDetalle) marcar(campo.descripcionDetallada);
  condicional('campo-nacimiento', 'fechaNacimiento', campo.sistema.value === 'SUSALUD');
  condicional('campo-fin', 'finContrato', !!campo.modalidadContrato.value && !SIN_FIN_CONTRATO.includes(campo.modalidadContrato.value));
}
// El mensaje va junto al campo: en el celular, el final del formulario no se ve.
function marcar(c, texto) {
  const l = c.closest('label'), previo = l.querySelector('.error');
  if (previo) previo.remove();
  if (texto) { c.setAttribute('aria-invalid', 'true'); l.append(el('span', { className: 'error', textContent: texto })); } else c.removeAttribute('aria-invalid');
}
function revisar() {
  [...campo].forEach((c) => { if (c.willValidate && c.closest('label')) marcar(c); });
  const malo = [...campo].find((c) => c.willValidate && (!c.checkValidity() || (c.required && !c.value.trim())));
  if (!malo) return true;
  const etiqueta = (malo.closest('label').querySelector('span') || malo.closest('label').firstChild).textContent.trim();
  const invalido = malo.value.trim() && malo.dataset.error;
  marcar(malo, invalido || ({ 'select-one': 'Elija una opción', date: 'Elija la fecha', textarea: 'Explique el detalle de su solicitud' }[malo.type] || 'Complete este campo'));
  error('form-error', invalido || `Falta completar «${etiqueta}».`);
  malo.focus({ preventScroll: true });
  malo.closest('label').scrollIntoView({ block: 'center' });
  return false;
}
function reiniciar() { form.reset(); [...campo].forEach((c) => { if (c.closest('label')) marcar(c); }); establecimientos(); condicionales(); error('form-error'); $('repetido').hidden = true; form.hidden = false; $('listo').hidden = true; }

llenar(campo.sistema, SISTEMAS, 'Seleccione');
llenar(campo.motivo, MOTIVOS, 'Seleccione');
llenar(campo.microred, Object.keys(ESTABLECIMIENTOS).map((x) => [x, x]), 'Seleccione');
llenar(campo.profesion, PROFESIONES, 'Seleccione');
llenar(campo.modalidadContrato, MODALIDADES, 'Seleccione');
reiniciar();
campo.microred.addEventListener('change', establecimientos);
form.addEventListener('change', () => { condicionales(); $('repetido').hidden = true; });
// Al pegar o autocompletar, el número puede traer espacios o el +51.
function soloDigitos(c) {
  let v = c.value.replace(/\D/g, '');
  if (c === campo.whatsapp) v = v.replace(/^51(?=9\d{8}$)/, '');
  v = v.slice(0, 9);
  if (v !== c.value) c.value = v;
}
[campo.dni, campo.whatsapp].forEach((c) => c.addEventListener('input', () => soloDigitos(c)));
form.addEventListener('input', (e) => { marcar(e.target); error('form-error'); });
$('limpiar').addEventListener('click', reiniciar);
$('otra').addEventListener('click', reiniciar);
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!revisar()) return;
  const d = Object.fromEntries(new FormData(form));
  $('enviar').disabled = $('limpiar').disabled = true; $('enviar').textContent = 'Enviando…'; $('enviar').classList.add('cargando'); error('form-error');
  try {
    const r = await llamar('nuevoTicket', d);
    $('listo-ticket').textContent = r.ticket;
    $('listo-correo').textContent = r.correoEnviado ? 'También se lo enviamos por correo. Ahí mismo recibirá la respuesta.' : 'Anote este número: no pudimos enviarle el correo de confirmación.';
    const enlace = ENLACES[d.sistema];
    $('listo-2027').hidden = d.motivo !== MOTIVO_2027;
    $('listo-2027').replaceChildren(el('strong', { textContent: 'Importante: ' }), 'cuando le avisemos que su usuario está habilitado, ingrese ese mismo día para activarlo. ',
      ...(enlace ? [el('a', { href: enlace, target: '_blank', rel: 'noopener', textContent: `Ingresar a ${d.sistema}` })] : []));
    form.hidden = true; $('listo').hidden = false; scrollTo(0, 0);
  } catch (x) {
    error('form-error', x.message);
    if (x.code === 'REPETIDO') { $('repetido').hidden = false; $('repetido').focus({ preventScroll: true }); $('repetido').scrollIntoView({ block: 'center' }); }
  }
  $('enviar').disabled = $('limpiar').disabled = false; $('enviar').textContent = 'Enviar solicitud'; $('enviar').classList.remove('cargando');
});

/* ---------- Sesión ---------- */
let sesion = sessionStorage.getItem('sesion'), googleListo = false;

function prepararGoogle() {
  if (googleListo) return;
  googleListo = true;
  const s = el('script', { src: 'https://accounts.google.com/gsi/client', async: true });
  s.onload = () => {
    google.accounts.id.initialize({ client_id: CONFIG.GOOGLE_CLIENT_ID, callback: entrar });
    google.accounts.id.renderButton($('google'), { theme: 'outline', size: 'large', text: 'continue_with', locale: 'es', width: Math.min(300, $('google').clientWidth) });
  };
  s.onerror = () => { googleListo = false; error('entrar-error', 'No se pudo cargar el acceso de Google. Revise su internet y recargue la página.'); };
  document.head.append(s);
}
async function entrar(respuesta) {
  error('entrar-error');
  try {
    sesion = (await llamar('login', { idToken: respuesta.credential })).sesion;
    sessionStorage.setItem('sesion', sesion);
    location.hash = 'dashboard';
  } catch (x) { error('entrar-error', x.message); }
}
function cerrar(mensaje) {
  sesion = null; tickets = null; actual = null; papelera = []; pagina = paginaPapelera = 1;
  sessionStorage.removeItem('sesion');
  $('tickets').classList.remove('abierto');
  if ($('confirmar').open) $('confirmar').close();
  $('eliminados').replaceChildren(); $('items').replaceChildren(); $('detalle').replaceChildren(); $('cifras').replaceChildren(); $('graficos').replaceChildren();
  location.hash = mensaje ? 'entrar' : '';
  mostrar();
  if (mensaje) error('entrar-error', mensaje);
}
async function llamarPanel(action, datos) {
  try { return await llamar(action, { ...datos, sesion }); }
  catch (x) { if (x.code === 'SESION') cerrar(x.message); throw x; }
}

/* ---------- Panel ---------- */
let tickets = null, actual = null, pagina = 1, cargando = false, ultimaCarga = 0, conPapelera = false;
const quitados = new Map(); // ticket: hora en que se eliminó aquí
const CADA = 30 * 60000; // el panel se actualiza solo cada 30 minutos

// La hoja guarda "21/12/2026, 3:27:17 p. m."
function aFecha(t) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])?)?/i.exec(t);
  if (!m) return null;
  let h = Number(m[4] || 0);
  if (m[7]) h = (h % 12) + (m[7].toLowerCase() === 'p' ? 12 : 0);
  return new Date(Number(m[3]), m[2] - 1, Number(m[1]), h, Number(m[5] || 0), Number(m[6] || 0));
}
const limpio = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function estado(texto) { $('conteo').textContent = texto; $('estado-panel').textContent = texto; }
function hayBorrador() { const a = $('detalle').querySelector('textarea'); return !!a && a.value !== a.defaultValue; }
async function cargar(sola) {
  if (cargando) return;
  const inicio = Date.now();
  cargando = true; $('actualizar').disabled = true;
  if (!sola) estado('Cargando tickets…');
  try {
    const r = await llamar('getTickets', { sesion });
    if (!sesion) throw new ErrorServicio('Sesión cerrada', 'CERRADA');
    // Se conserva el mismo objeto de cada ticket: la respuesta que se está escribiendo depende de él.
    const previos = new Map((tickets || []).map((t) => [t.ticket, t]));
    conPapelera = !!r.papelera; $('ir-papelera').hidden = !conPapelera;
    tickets = r.tickets.filter((t) => !(quitados.get(t.ticket) > inicio)).map((t) => {
      const previo = previos.get(t.ticket) || {};
      return previo.respondido > inicio ? previo : Object.assign(previo, t, { cuando: aFecha(t.fecha) });
    }).sort((a, b) => (b.cuando || 0) - (a.cuando || 0));
    const elegido = $('f-sistema').value;
    llenar($('f-sistema'), [...new Set(tickets.map((t) => t.sistema))].filter(Boolean).sort().map((s) => [s, s]), 'Todos');
    $('f-sistema').value = elegido;
    actual = actual && tickets.find((t) => t.ticket === actual.ticket);
    ultimaCarga = Date.now();
    pintarLista(); pintarResumen();
    const enCurso = hayBorrador() || $('detalle').querySelector('.cargando');
    if (!actual || !enCurso || (!sola && actual.estado === 'Atendido')) pintarDetalle();
    if (!actual) $('tickets').classList.remove('abierto');
    $('estado-panel').textContent = `Actualizado a las ${new Date().toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit' })} · se actualiza solo cada 30 minutos`;
  } catch (x) {
    if (x.code === 'SESION' && !hayBorrador()) cerrar(x.message);
    else if (x.code === 'SESION') { ultimaCarga = Date.now(); avisar('Su sesión venció. Copie la respuesta que está escribiendo antes de volver a entrar.'); }
    else if (!sola && x.code !== 'CERRADA') { estado(x.message); avisar(x.message); }
  }
  cargando = false; $('actualizar').disabled = false;
}
function cargarSiToca() {
  if (sesion && tickets && !document.hidden && !$('vista-panel').hidden && !document.querySelector('.cargando') && Date.now() - ultimaCarga >= CADA) cargar(true);
}
setInterval(cargarSiToca, 60000);

function filtrados() {
  const q = limpio($('buscar').value.trim()), est = $('f-estado').value, sis = $('f-sistema').value;
  const desde = $('f-desde').value && new Date($('f-desde').value + 'T00:00:00'), hasta = $('f-hasta').value && new Date($('f-hasta').value + 'T23:59:59');
  return tickets.filter((t) => (!est || t.estado === est) && (!sis || t.sistema === sis) &&
    (!desde || (t.cuando && t.cuando >= desde)) && (!hasta || (t.cuando && t.cuando <= hasta)) &&
    (!q || limpio(`${t.ticket} ${t.nombre} ${t.dni}`).includes(q)));
}
const dePagina = (lista, n) => lista.slice((n - 1) * POR_PAGINA, n * POR_PAGINA);
/** Dibuja los botones y devuelve la página vigente: si la lista se acortó, la última que exista. */
function pintarPaginas(caja, total, n, ir) {
  const ultima = Math.max(1, Math.ceil(total / POR_PAGINA)), actual = Math.min(n, ultima);
  const boton = (texto, destino) => { const b = el('button', { type: 'button', className: 'btn claro', textContent: texto, disabled: destino < 1 || destino > ultima }); b.addEventListener('click', () => ir(destino)); return b; };
  caja.hidden = ultima === 1;
  caja.replaceChildren(boton('Anterior', actual - 1), el('span', { textContent: `Página ${actual} de ${ultima}` }), boton('Siguiente', actual + 1));
  return actual;
}
function pintarLista() {
  if (!tickets) return;
  const lista = filtrados(), pendientes = tickets.filter((t) => t.estado === 'Pendiente').length;
  $('ver-pendientes').textContent = pendientes === 1 ? 'Ver el pendiente' : `Ver los ${pendientes} pendientes`; $('ver-pendientes').hidden = !pendientes;
  pagina = pintarPaginas($('paginas'), lista.length, pagina, (n) => { pagina = n; pintarLista(); $('conteo').scrollIntoView(); });
  $('conteo').textContent = lista.length === 1 ? '1 ticket' : `${lista.length} tickets`;
  $('items').replaceChildren(...dePagina(lista, pagina).map((t) => {
    const abrir = el('button', { type: 'button', className: 'abrir', textContent: t.ticket });
    const elegido = !!actual && actual.ticket === t.ticket;
    abrir.setAttribute('aria-pressed', String(elegido));
    const fila = el('tr', { className: elegido ? 'elegido' : '' },
      el('th', { scope: 'row' }, abrir, el('small', { textContent: t.fecha })), el('td', { textContent: t.nombre }), el('td', { textContent: t.dni }), el('td', { textContent: t.establecimiento }),
      el('td', {}, el('div', { textContent: MOTIVO[t.motivo] || t.motivo }), el('small', { textContent: t.sistema })),
      el('td', {}, chip(t.estado)));
    fila.addEventListener('click', () => { actual = t; pintarLista(); pintarDetalle(); abrirDetalle(); });
    return fila;
  }));
}
// En celular y tablet el ticket ocupa la pantalla; el botón Atrás del equipo vuelve a la lista.
let altura = 0;
function abrirDetalle() {
  if (ES_ANGOSTO.matches) {
    altura = scrollY;
    $('tickets').classList.add('abierto');
    history.pushState({ detalle: true }, '');
    scrollTo(0, 0);
  }
  $('detalle').focus({ preventScroll: true });
}
function verLista() {
  if (!$('tickets').classList.contains('abierto')) return;
  $('tickets').classList.remove('abierto');
  scrollTo(0, altura);
}
const chip = (estado) => el('span', { className: estado === 'Atendido' ? 'chip ok' : 'chip', textContent: estado });
function pintarDetalle() {
  const t = actual;
  if (!t) { $('detalle').replaceChildren(el('p', { className: 'suave', textContent: 'Elija un ticket de la lista para ver sus datos y responder.' })); return; }
  const atendido = t.estado === 'Atendido';
  const datos = [['Solicitante', t.nombre], ['DNI', t.dni], ['Fecha de nacimiento', t.fechaNacimiento], ['Sistema', t.sistema], ['MicroRed', t.microred], ['Establecimiento', t.establecimiento],
    ['Correo', t.correo], ['WhatsApp', t.whatsapp], ['Profesión', t.profesion], ['N° de colegio', t.nroColegio], ['Contrato', t.modalidad], ['Fin de contrato', t.finContrato]].filter((p) => p[1]);
  const ficha = el('div', {}, el('dl', {}, ...datos.map(([k, v]) => el('div', { className: ['Solicitante', 'Establecimiento', 'Correo'].includes(k) ? 'ancho' : '' }, el('dt', { textContent: k }), el('dd', { textContent: v })))),
    t.descripcion ? el('p', { className: 'texto', textContent: t.descripcion }) : null);
  let pie;
  if (atendido) pie = el('div', {}, el('strong', { textContent: 'Respuesta' }), el('p', { className: 'texto', textContent: t.respuesta || 'Sin texto registrado.' }), ...resultadoEnvio(t));
  else {
    const area = el('textarea', { rows: 10, required: true, maxLength: 5000, defaultValue: t.motivo === MOTIVO_2027 ? RESPUESTA_2027(t.sistema) : (RESPUESTAS[t.sistema] || {})[t.motivo] || RESPUESTA_GENERAL });
    const enviar = el('button', { type: 'button', className: 'btn', textContent: 'Enviar respuesta' });
    enviar.addEventListener('click', () => responder(t, area, enviar));
    pie = el('div', { className: 'responder' }, el('label', {}, 'Respuesta sugerida', area), el('div', { className: 'botones' }, enviar), el('small', { textContent: enlaceWhatsapp(t, '') ? 'Se envía por correo y se abre WhatsApp con el mensaje listo.' : 'Se envía por correo. El ticket no tiene un WhatsApp válido.' }));
  }
  const volver = el('button', { type: 'button', className: 'btn claro volver', textContent: '← Volver a la lista' });
  volver.addEventListener('click', () => history.back());
  $('detalle').replaceChildren(volver, el('div', { className: 'cabeza' }, el('h2', { textContent: t.ticket }), chip(t.estado)),
    el('p', {}, el('strong', { textContent: MOTIVO[t.motivo] || t.motivo }), el('br'), el('span', { className: 'suave', textContent: t.fecha })), ficha, pie);
  if (!conPapelera) return;
  const quitar = el('button', { type: 'button', className: 'btn claro rojo', textContent: 'Eliminar ticket' });
  quitar.addEventListener('click', () => { if ($('detalle').querySelector('.cargando')) return; error('confirmar-error'); $('confirmar-datos').replaceChildren(el('strong', { textContent: t.ticket }), `\n${t.nombre} · ${MOTIVO[t.motivo] || t.motivo} · ${t.sistema}`); $('confirmar').showModal(); });
  $('detalle').append(el('div', { className: 'quitar' }, quitar));
}
async function eliminar() {
  const t = actual, si = $('confirmar-si');
  si.disabled = $('confirmar-no').disabled = true; si.classList.add('cargando'); error('confirmar-error');
  try {
    await llamarPanel('eliminarTicket', { ticket: t.ticket });
    quitados.set(t.ticket, Date.now());
    tickets = tickets.filter((x) => x.ticket !== t.ticket); actual = null;
    $('confirmar').close();
    if ($('tickets').classList.contains('abierto')) history.back();
    pintarLista(); pintarDetalle(); pintarResumen();
    avisar(`Ticket ${t.ticket} enviado a la papelera`);
  } catch (x) { error('confirmar-error', x.message); }
  si.disabled = $('confirmar-no').disabled = false; si.classList.remove('cargando');
}
$('confirmar-si').addEventListener('click', eliminar);
$('confirmar-no').addEventListener('click', () => $('confirmar').close());
$('confirmar').addEventListener('cancel', (e) => { if ($('confirmar-si').disabled) e.preventDefault(); });

let papelera = [], paginaPapelera = 1;
function pintarPapelera() {
  paginaPapelera = pintarPaginas($('paginas-papelera'), papelera.length, paginaPapelera, (n) => { paginaPapelera = n; pintarPapelera(); $('papelera').scrollIntoView(); });
  $('estado-papelera').textContent = papelera.length ? '' : 'La papelera está vacía.';
  $('eliminados').replaceChildren(...dePagina(papelera, paginaPapelera).map((t) => {
    const boton = el('button', { type: 'button', className: 'btn claro', textContent: 'Restaurar' });
    const fila = el('div', { className: 'tarjeta' }, el('div', {}, el('strong', { textContent: t.ticket }), el('small', { textContent: t.fecha })), el('div', { textContent: t.nombre }),
      el('div', {}, MOTIVO[t.motivo] || t.motivo, el('small', { textContent: t.sistema })), el('div', {}, el('small', { textContent: 'Eliminado' }), t.eliminado), boton);
    boton.addEventListener('click', async () => {
      boton.disabled = true; boton.classList.add('cargando');
      try {
        await llamarPanel('restaurarTicket', { ticket: t.ticket });
        quitados.delete(t.ticket); papelera = papelera.filter((x) => x !== t); pintarPapelera(); avisar(`Ticket ${t.ticket} restaurado`);
        cargar();
      } catch (x) { avisar(x.message); boton.disabled = false; boton.classList.remove('cargando'); }
    });
    return fila;
  }));
}
async function cargarPapelera() {
  $('eliminados').replaceChildren(); $('estado-papelera').textContent = 'Cargando la papelera…';
  try {
    const lista = (await llamarPanel('getPapelera')).tickets.sort((a, b) => (aFecha(b.eliminado) || 0) - (aFecha(a.eliminado) || 0));
    papelera = lista; pintarPapelera();
  } catch (x) { $('estado-papelera').textContent = x.message; }
}
function enlaceWhatsapp(t, respuesta) {
  const numero = t.whatsapp.replace(/\D/g, '').slice(-9);
  if (!/^9\d{8}$/.test(numero)) return '';
  const texto = `Hola ${t.nombre}, respuesta a su ticket ${t.ticket}:\n\n${respuesta}\n\nÁrea de Soporte - Red de Salud Puerto Inca`;
  return `https://wa.me/51${numero}?text=${encodeURIComponent(texto)}`;
}
// Queda fijo en el ticket: al enviar, WhatsApp tapa la página y un aviso breve no se vería.
function resultadoEnvio(t) {
  if (!t.envio) return [];
  const enlace = enlaceWhatsapp(t, t.respuesta);
  const abrir = enlace && (!t.envio.correo || !t.envio.whatsapp);
  return [el('p', { className: t.envio.correo ? 'suave' : 'error', textContent: t.envio.correo ? 'Correo enviado.' : `El correo no salió, pero el ticket quedó como atendido. ${enlace ? 'Avise por WhatsApp.' : 'Avise a la persona por otro medio.'}` }),
    abrir ? el('a', { className: 'btn', href: enlace, target: '_blank', rel: 'noopener', textContent: 'Abrir WhatsApp' }) : null].filter(Boolean);
}
async function responder(t, area, enviar) {
  const respuesta = area.value.trim();
  if (!respuesta) { avisar('Escriba la respuesta'); area.focus(); return; }
  const enlace = enlaceWhatsapp(t, respuesta);
  // La ventana se abre dentro del clic; después del envío, el navegador la bloquearía.
  const ventana = enlace ? window.open('', '_blank') : null;
  if (ventana) { ventana.opener = null; ventana.document.title = 'WhatsApp'; ventana.document.body.textContent = 'Enviando la respuesta. En un momento se abre WhatsApp…'; }
  enviar.disabled = true; enviar.classList.add('cargando');
  try {
    const r = await llamarPanel('responderTicket', { ticket: t.ticket, respuesta });
    t.estado = 'Atendido'; t.respuesta = respuesta; t.respondido = Date.now();
    t.envio = { correo: r.correoEnviado, whatsapp: !!ventana };
    if (ventana) ventana.location.href = enlace;
    avisar(r.correoEnviado ? 'Respuesta enviada por correo' : 'El correo no salió. Revise el ticket.');
    pintarLista(); if (actual === t) pintarDetalle(); pintarResumen();
  } catch (x) {
    if (ventana) ventana.close();
    avisar(x.message);
    if (x.code === 'YA_ATENDIDO') cargar();
    enviar.disabled = false; enviar.classList.remove('cargando');
  }
}

/* ---------- Resumen ---------- */
function contar(clave, max) {
  const m = new Map();
  tickets.forEach((t) => { const k = clave(t); if (k) m.set(k, (m.get(k) || 0) + 1); });
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, max);
}
function barras(titulo, datos) {
  const mayor = Math.max(1, ...datos.map((d) => d[1]));
  return el('section', { className: 'tarjeta' }, el('h2', { textContent: titulo }), ...datos.map(([k, v]) => {
    const b = el('span'); b.style.width = `${(v / mayor) * 100}%`;
    return el('div', { className: 'barra', title: `${k}: ${v} tickets` }, el('span', { textContent: k }), el('div', {}, b), el('b', { textContent: v }));
  }));
}
function meses() {
  const hoy = new Date(), datos = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    datos.push([d, tickets.filter((t) => t.cuando && t.cuando.getFullYear() === d.getFullYear() && t.cuando.getMonth() === d.getMonth()).length]);
  }
  const mayor = Math.max(1, ...datos.map((d) => d[1]));
  return el('section', { className: 'tarjeta' }, el('h2', { textContent: 'Tickets por mes, últimos 12 meses' }), el('div', { className: 'meses' }, ...datos.map(([d, v]) => {
    const b = el('span'); b.style.height = `${(v / mayor) * 140}px`;
    const mes = d.toLocaleDateString('es-PE', { month: 'short' }).replace('.', '');
    return el('div', { title: `${mes} ${d.getFullYear()}: ${v} tickets` }, el('b', { textContent: v }), b, el('small', { textContent: mes }));
  })));
}
function pintarResumen() {
  const total = tickets.length, pend = tickets.filter((t) => t.estado === 'Pendiente'), at = total - pend.length;
  const viejo = pend.reduce((m, t) => (t.cuando && (!m || t.cuando < m) ? t.cuando : m), null);
  const dias = viejo ? Math.floor((Date.now() - viejo) / 864e5) : 0;
  const cifra = (a, b, c) => el('div', { className: 'tarjeta' }, el('span', { className: 'suave', textContent: a }), el('strong', { textContent: b.toLocaleString('es-PE') }), el('span', { className: 'suave', textContent: c }));
  $('cifras').replaceChildren(
    cifra('Pendientes', pend.length, !viejo ? 'Todo al día' : dias === 0 ? 'El más antiguo es de hoy' : `El más antiguo: ${dias} ${dias === 1 ? 'día' : 'días'}`),
    cifra('Atendidos', at, total ? `${Math.round((at / total) * 100)} % del total` : ''), cifra('Total', total, 'Todos los registros'));
  $('graficos').replaceChildren(meses(), barras('Por motivo', contar((t) => MOTIVO[t.motivo] || 'Otro')), barras('Por sistema', contar((t) => t.sistema)),
    barras('Por MicroRed', contar((t) => t.microred)), barras('Diez establecimientos con más tickets', contar((t) => t.establecimiento, 10)), barras('Diez profesiones con más tickets', contar((t) => t.profesion, 10)));
}

/* ---------- Navegación ---------- */
function mostrar() {
  let vista = location.hash.slice(1);
  const delPanel = ['tickets', 'dashboard', 'papelera'];
  if (delPanel.includes(vista) && !sesion) vista = 'entrar';
  else if (vista === 'entrar' && sesion) vista = 'dashboard';
  const panel = delPanel.includes(vista);
  $('vista-formulario').hidden = panel || vista === 'entrar';
  $('vista-entrar').hidden = vista !== 'entrar';
  $('vista-panel').hidden = !panel;
  $('ir-entrar').hidden = panel || vista === 'entrar'; $('ir-formulario').hidden = vista !== 'entrar'; $('salir').hidden = !panel;
  if (vista === 'entrar') prepararGoogle();
  if (!panel) return;
  $('tickets').hidden = vista !== 'tickets'; $('dashboard').hidden = vista !== 'dashboard'; $('papelera').hidden = vista !== 'papelera';
  document.querySelectorAll('[data-seccion]').forEach((a) => { if (a.dataset.seccion === (vista === 'papelera' ? 'tickets' : vista)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (!tickets) cargar();
  if (vista === 'papelera') cargarPapelera();
}
['buscar', 'f-estado', 'f-sistema', 'f-desde', 'f-hasta'].forEach((id) => $(id).addEventListener('input', () => { pagina = 1; pintarLista(); }));
$('ver-pendientes').addEventListener('click', () => { $('f-estado').value = 'Pendiente'; $('f-sistema').value = $('f-desde').value = $('f-hasta').value = $('buscar').value = ''; pagina = 1; pintarLista(); });
$('actualizar').addEventListener('click', () => { revisarVersion(); cargar(); if (!$('papelera').hidden) cargarPapelera(); });
$('salir').addEventListener('click', () => { const s = sesion; cerrar(); llamar('logout', { sesion: s }).catch(() => {}); });
/* ---------- Versión nueva ---------- */
// Si se publicó otra versión, recarga sola la página, salvo que se pierda algo escrito o el número de ticket.
const VERSION = Number(new URL(document.querySelector('script[src^="app.js"]').src).searchParams.get('v'));
function sePuedeRecargar() {
  if (document.querySelector('.cargando') || !$('vista-entrar').hidden) return false; // enviando o iniciando sesión
  if (!$('vista-panel').hidden) return !hayBorrador();
  return $('listo').hidden && [...campo].every((c) => !c.closest('label') || !c.value.trim());
}
async function revisarVersion() {
  try {
    const html = await (await fetch(`index.html?t=${Date.now()}`, { cache: 'no-store' })).text();
    const nueva = Number((/app\.js\?v=(\d+)/.exec(html) || [])[1]);
    const [ultima, hora] = (sessionStorage.getItem('recarga') || '0,0').split(',').map(Number);
    if (!(nueva > VERSION) || !sePuedeRecargar() || (ultima === nueva && Date.now() - hora < 120000)) return;
    sessionStorage.setItem('recarga', `${nueva},${Date.now()}`);
    location.reload();
  } catch (e) { /* sin conexión: se intenta en la próxima revisión */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { revisarVersion(); cargarSiToca(); } });
setInterval(revisarVersion, 300000);
revisarVersion();

window.addEventListener('popstate', verLista);
document.querySelector('[data-seccion=tickets]').addEventListener('click', verLista);
window.addEventListener('hashchange', mostrar);
mostrar();
