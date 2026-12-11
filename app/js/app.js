// Complex_ — arranque, enrutador y armazón de la app.
import { crearDbSupabase, crearDbDemo, cargarSemillaDemo, huellaEnEsteEquipo } from './db.js';
import { E, pref, base, cargarYo, elegirColegio, cambiarRol, refrescarMembresias, cargarPersonas, elegirPersona, personaActiva, viendoHijo, SER_VISIBLE, logoHTML, aplicarMarca, fotos, olvidarFoto, olvidarFotos, miTitulo, esAdministrador } from './estado.js';
import { esc, $, aviso, ventana, leerForm, confirmar, ROL, nombreRol, nombre, iniciales, etiquetarTablas, fecha, fechaHora, vacio } from './ui.js';
import { APP_VERSION } from './config.js';
import { icono, iconoRuta, ICONO_GRUPO, vigilarBotones } from './iconos.js';
import { abrirCapa } from './atras.js';
import { enIngles, preferenciaIdioma, idiomaDispositivo, elegirIdioma, activarTraduccion, t } from './i18n.js';

// ---------------------------------------------------------------- Cargo en vez del rol genérico (1-nov-2026)
// Quien lidera un área con cargo (ej. Gerencia → «Gerente») ve su cargo en lugar de «Profesor»/«Docente». Solo es lo que se
// muestra: los permisos siguen siendo los de su rol y sus áreas. Se pide una vez por colegio y persona.
const ROLES_PERSONAL = ['profesor', 'director_seccion', 'enfermeria', 'personal'];
let cargo = { clave: null, texto: null };
function etiquetaRol() {
  return (ROLES_PERSONAL.includes(E.rol) && cargo.clave === E.colegio?.id + '|' + E.yo?.id && cargo.texto) || nombreRol(E.rol, miTitulo());
}
async function pintarCargo() {
  const clave = E.colegio.id + '|' + E.yo.id;
  if (cargo.clave !== clave) {
    cargo = { clave, texto: null };
    try { cargo.texto = (await E.db.rpc('pqrs_mi_cargo', { p_colegio: E.colegio.id })) || null; } catch { /* sin cargo: queda el rol */ }
  }
  E.cargo = ROLES_PERSONAL.includes(E.rol) ? cargo.texto : null;
  const t = etiquetaRol(), b = $('#btn-rol'), s = $('#menu .menu-cab small');
  if (b) b.textContent = t + (E.roles.length > 1 ? ' ▾' : '');
  if (s) s.textContent = `${t} · ${E.colegio.nombre}`;
}

// ---------------------------------------------------------------- Contraseña con botón de ojo (1-nov-2026)
// Oculta por defecto. El botón es type="button" (nunca envía el formulario), cambia su etiqueta según la acción disponible y deja
// el texto, el foco y el cursor donde estaban. Al enviar, el campo vuelve a ocultarse para que el gestor de contraseñas lo reconozca.
// No se lee ni se guarda el contenido del campo en ningún otro lado.
const OJO = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const OJO_TACHADO = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 20 20 4" stroke="currentColor" stroke-width="2"/></svg>';
let nClave = 0;
export function campoClave(etiqueta, atributos) {
  const id = 'clave-' + ++nClave;
  return `<div class="campo-clave"><label for="${id}">${etiqueta}</label><span class="clave-caja"><input id="${id}" type="password" ${atributos}>` +
    `<button type="button" class="ver-clave" data-ver-clave aria-controls="${id}" aria-pressed="false" aria-label="Mostrar contraseña" title="Mostrar contraseña">${OJO}</button></span></div>`;
}
document.addEventListener('pointerdown', (e) => { if (e.target.closest?.('[data-ver-clave]')) e.preventDefault(); }); // el foco no salta al botón
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-ver-clave]');
  const inp = b && document.getElementById(b.getAttribute('aria-controls'));
  if (!inp) return;
  const enCampo = document.activeElement === inp, ini = inp.selectionStart, fin = inp.selectionEnd, dir = inp.selectionDirection;
  const mostrar = inp.type === 'password', texto = mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña';
  inp.type = mostrar ? 'text' : 'password';
  b.setAttribute('aria-pressed', String(mostrar));
  b.setAttribute('aria-label', texto);
  b.title = texto;
  b.innerHTML = mostrar ? OJO_TACHADO : OJO;
  if (enCampo) { inp.focus(); try { inp.setSelectionRange(ini, fin, dir); } catch { /* algunos tipos no admiten selección */ } }
});
document.addEventListener('submit', (e) => { for (const b of e.target.querySelectorAll?.('[data-ver-clave][aria-pressed="true"]') || []) b.click(); }, true);

// Cada pantalla se baja la primera vez que se abre (antes se bajaban las 25 antes de mostrar nada).
// El service worker las deja guardadas después, así que las siguientes aperturas no esperan.
const pant = {
  admin: () => import('./pantallas/admin.js'),
  profe: () => import('./pantallas/profesor.js'),
  planillaP: () => import('./pantallas/planilla.js'),
  boletinD: () => import('./pantallas/boletin_docente.js'),
  seguimientosP: () => import('./pantallas/seguimientos.js'),
  docencia: () => import('./pantallas/docencia.js'),
  famPerfil: () => import('./pantallas/familia_perfil.js'),
  enfermeria: () => import('./pantallas/enfermeria.js'),
  familia: () => import('./pantallas/familia.js'),
  circulares: () => import('./pantallas/circulares.js'),
  circularInst: () => import('./pantallas/circular_institucional.js'),
  espacios: () => import('./pantallas/espacios.js'),
  pqrs: () => import('./pantallas/pqrs.js'),
  album: () => import('./pantallas/album.js'),
  salas: () => import('./pantallas/salas.js'),
  ser: () => import('./pantallas/ser.js'),
  manual: () => import('./pantallas/manual.js'),
  planeaciones: () => import('./pantallas/planeaciones.js'),
  mensajeria: () => import('./pantallas/mensajeria.js'),
  aula: () => import('./pantallas/aula.js'),
  calendario: () => import('./pantallas/calendario.js'),
  tesoreria: () => import('./pantallas/tesoreria.js'),
  comunidad: () => import('./pantallas/comunidad.js'),
  procesos: () => import('./pantallas/procesos.js'),
  certificados: () => import('./pantallas/certificados.js'),
  horario: () => import('./pantallas/horario.js'),
  reportes: () => import('./pantallas/reportes.js'),
  examenesP: () => import('./pantallas/examenes.js'),
  ayudaP: () => import('./pantallas/ayuda.js'),
  carnetP: () => import('./pantallas/carnet.js'),
  compromisosP: () => import('./pantallas/compromisos.js'),
  docenteP: () => import('./pantallas/docente.js'),
};

const main = () => $('#principal');

// ---------------------------------------------------------------- Instalar (como Relax: Chrome crea la app sola)
let instalador = null;
// Bloqueo con huella: true cuando la persona ya se identificó en esta apertura de la app
// (contraseña, huella o enlace de recuperación de contraseña). Al cerrar y volver a abrir, se pide otra vez.
let desbloqueada = /type=recovery/.test(location.hash);
const MIN_FUERA = 5; // minutos en segundo plano tras los que se vuelve a pedir la huella
const claveBloqueo = () => 'bloqueo_' + E.sesion?.user?.id;
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); instalador = e; });
window.addEventListener('appinstalled', () => { instalador = null; document.querySelectorAll('[data-instalar]').forEach((b) => b.remove()); aviso('nodo quedó instalado en tu equipo.'); });
const botonInstalar = (clase = 'btn btn-ancho') => (instalada() ? '' : `<button class="${clase}" data-instalar>📲 Instalar nodo</button>`);
export async function instalarApp() {
  if (instalada()) return aviso('Ya estás usando nodo instalado.');
  if (instalador) {
    instalador.prompt();
    const r = await instalador.userChoice.catch(() => null);
    if (r?.outcome === 'accepted') instalador = null;
    return;
  }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  await ventana({
    titulo: 'Instalar nodo',
    html: `<p>nodo se instala como una app, sin descargar archivos:</p>
      <ol class="pasos-instalar">${ios
        ? '<li>Abre nodo en <b>Safari</b>.</li><li>Toca el botón <b>Compartir</b> (cuadro con flecha).</li><li>Elige <b>"Agregar a inicio"</b> y luego <b>Agregar</b>.</li>'
        : '<li>Abre nodo en <b>Chrome</b>.</li><li>Toca el menú <b>⋮</b> (arriba a la derecha).</li><li>Elige <b>"Instalar app"</b> o <b>"Agregar a la pantalla principal"</b> y confirma.</li><li>En el computador también sirve: el ícono de instalar aparece en la barra de dirección.</li>'}</ol>
      <p class="ayuda">Queda con su ícono en la pantalla de inicio y abre a pantalla completa, como Relax.</p>`,
    botones: [{ texto: 'Entendido', valor: true }],
  });
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-instalar]')) instalarApp(); });
// Sin zoom con dos dedos en el celular (Fabio, 27-oct: "se convierte en algo molesto"). El viewport y el CSS
// (touch-action) lo frenan en Android; Safari del iPhone los ignora, así que aquí se cancela el gesto en sí.
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
// Con el menú abierto, deslizar fuera de él (o sobre él cuando no tiene más que mostrar) no mueve la página de atrás
// (Fabio, 2-nov). El CSS la bloquea; Safari del iPhone no siempre lo respeta, así que también se cancela el gesto.
document.addEventListener('touchmove', (e) => {
  if (!document.documentElement.classList.contains('menu-bloqueo')) return;
  const m = e.target.closest?.('.menu');
  if (!m || m.scrollHeight <= m.clientHeight) e.preventDefault();
}, { passive: false });
// Barras de pestañas que se desplazan de lado (Fabio, 2-nov: «la barra de selección se debe quedar quieta en donde entre, no debe
// volver a la izquierda»). Al tocar una pestaña la pantalla se dibuja de nuevo: la barra nueva conserva el desplazamiento que
// tenía la misma barra y, si la pestaña elegida no se ve entera, se corre solo lo justo para mostrarla.
const BARRAS = '.pestanas, .segmentos';
const despBarra = new Map();
const firmaBarra = (b) => [...b.children].map((x) => x.getAttribute('href') || x.textContent).join('|');
document.addEventListener('scroll', (e) => { if (e.target instanceof Element && e.target.matches(BARRAS)) despBarra.set(firmaBarra(e.target), e.target.scrollLeft); }, true);
function acomodarBarra(b) {
  if (b.scrollWidth <= b.clientWidth) return;
  const k = firmaBarra(b);
  if (despBarra.has(k)) b.scrollLeft = despBarra.get(k);
  const a = b.querySelector('.activo');
  if (!a) return;
  const r = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
  if (r.left < rb.left + 16) b.scrollLeft -= rb.left + 16 - r.left;
  else if (r.right > rb.right - 16) b.scrollLeft += r.right - (rb.right - 16);
  despBarra.set(k, b.scrollLeft);
}
// (antes de pintar: el observador corre antes de que se vea la barra nueva, así no se nota el salto)
new MutationObserver((cambios) => {
  for (const c of cambios) for (const n of c.addedNodes) if (n.nodeType === 1) (n.matches(BARRAS) ? [n] : n.querySelectorAll(BARRAS)).forEach(acomodarBarra);
}).observe(document.body, { childList: true, subtree: true });
// Botones de imprimir y de reintentar (antes con onclick="…" en el HTML; así la política de seguridad CSP puede prohibir scripts en línea)
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-imprimir]')) window.print();
  else if (e.target.closest('[data-recargar]')) location.reload();
});

// ---------------------------------------------------------------- Tema
export function aplicarTema() {
  const t = pref('tema') || 'auto';
  document.documentElement.dataset.theme = t === 'auto' ? '' : t;
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
}

// ---------------------------------------------------------------- Rutas
const RUTAS = [
  ['inicio', (_, m) => inicio(m)],
  ['estructura', async (p, m) => (await pant.admin()).estructura(m, p)],
  ['personas', async (p, m) => (await pant.admin()).personas(m, p)],
  ['curso/:id', async (p, m) => (await pant.admin()).curso(m, p)],
  ['ajustes-colegio', async (_, m) => (await pant.admin()).ajustesColegio(m)],
  ['clases', async (_, m) => (await pant.docencia()).clases(m)],
  ['grupo/:asig', async (p, m) => (await pant.docencia()).grupo(m, p)],
  ['direccion', async (_, m) => (await pant.docencia()).direccion(m)],
  ['consolidado/:asig', async (p, m) => (await pant.docencia()).consolidado(m, p)],
  ['info-personal', async (p, m) => (await pant.famPerfil()).infoPersonal(m, p)],
  ['salidas', async (p, m) => (await pant.enfermeria()).salidas(m, p)],
  ['compromisos', async (p, m) => (await pant.compromisosP()).lista(m, p)],
  ['docentes', async (_, m) => (await pant.docenteP()).lista(m)],
  ['docente/:id', async (p, m) => (await pant.docenteP()).ficha(m, p)],
  ['planeacion', async (_, m) => (await pant.enfermeria()).planeacionFamilia(m)],
  ['edocs', async (_, m) => (await pant.famPerfil()).edocs(m)],
  ['obligaciones', async (_, m) => (await pant.famPerfil()).obligaciones(m)],
  ['bandeja-hijo', async (_, m) => (await pant.famPerfil()).bandejaHijo(m)],
  ['notas/:asig', async (p, m) => (await pant.planillaP()).planilla(m, p)],
  ['observaciones-boletin/:asig', async (p, m) => (await pant.boletinD()).observaciones(m, p)],
  ['remediales/:asig', async (p, m) => (await pant.boletinD()).remediales(m, p)],
  ['seguimientos', async (_, m) => (await pant.seguimientosP()).lista(m)],
  ['seguimiento/:id', async (p, m) => (await pant.seguimientosP()).seguimiento(m, p)],
  ['asistencia/:asig', async (p, m) => (await pant.profe()).asistencia(m, p)],
  ['observador/:est', async (p, m) => (await pant.familia()).observador(m, p)],
  ['estudiante/:est', async (p, m) => (await pant.familia()).estudiante(m, p)],
  ['boletin/:est/:periodo', async (p, m) => (await pant.familia()).boletin(m, p)],
  ['circulares', async (_, m) => (await pant.circulares()).lista(m)],
  ['circular/:id', async (p, m) => (await pant.circulares()).detalle(m, p)],
  // 3-nov-2026 noche (Fabio): sin acceso aparte a los borradores: la dirección vieja abre Circulares, donde ahora están
  ['circulares-institucionales', async (_, m) => (await pant.circulares()).lista(m)],
  ['circulares/ajustes', async (_, m) => (await pant.circularInst()).ajustes(m)],
  ['circular-institucional/:id', async (p, m) => (await pant.circularInst()).editor(m, p)],
  ['planeaciones', async (p, m) => (await pant.planeaciones()).lista(m, p)],
  ['bandeja', async (p, m) => (await pant.mensajeria()).bandeja(m, p)],
  ['enviados', async (_, m) => (await pant.mensajeria()).enviados(m)],
  ['redactar', async (p, m) => (await pant.mensajeria()).redactar(m, p)],
  ['mensaje/:id', async (p, m) => (await pant.mensajeria()).detalle(m, p)],
  ['cartelera', async (_, m) => (await pant.mensajeria()).cartelera(m)],
  ['aula', async (_, m) => (await pant.aula()).aula(m)],
  ['aula/:asig', async (p, m) => (await pant.aula()).materia(m, p)],
  ['tarea/:id', async (p, m) => (await pant.aula()).tarea(m, p)],
  ['calendario', async (p, m) => (await pant.calendario()).calendario(m, p)],
  ['tesoreria', async (p, m) => (await pant.tesoreria()).tesoreria(m, p)],
  ['estado-cuenta/:est', async (p, m) => (await pant.tesoreria()).estadoCuenta(m, p)],
  ['ausencias', async (_, m) => (await pant.comunidad()).ausencias(m)],
  ['archivos', async (p, m) => (await pant.comunidad()).archivos(m, p)],
  ['pasarelas', async (_, m) => (await pant.comunidad()).pasarelas(m)],
  ['procesos', async (p, m) => (await pant.procesos()).lista(m, p)],
  ['proceso/:id', async (p, m) => (await pant.procesos()).responder(m, p)],
  ['proceso/:id/respuestas', async (p, m) => (await pant.procesos()).respuestas(m, p)],
  ['certificado/:tipo/:est', async (p, m) => (await pant.certificados()).certificado(m, p)],
  ['horario', async (p, m) => (await pant.horario()).horario(m, p)],
  ['album', async (p, m) => (await pant.album()).album(m, p)],
  ['album/:curso', async (p, m) => (await pant.album()).album(m, p)],
  ['salas', async (_, m) => (await pant.salas()).salas(m)],
  ['sala/:id', async (p, m) => (await pant.salas()).sala(m, p)],
  ['manual', async (_, m) => (await pant.manual()).manual(m)], // Manual de Convivencia (18-nov-2026): toda la comunidad
  ['ser', async (_, m) => SER_VISIBLE ? (await pant.ser()).ser(m) : (location.hash = '#/inicio')], // SER · conversación privada con Psicología (15-nov-2026)
  ['ser/:id', async (p, m) => SER_VISIBLE ? (await pant.ser()).conversacion(m, p) : (location.hash = '#/inicio')],
  ['aviso/:id', async (p, m) => (await pant.salas()).avisoDetalle(m, p)],
  ['espacios', async (p, m) => (await pant.espacios()).solicitud(m, p)],
  ['espacios-solicitudes', async (p, m) => (await pant.espacios()).solicitudesAdmin(m, p)],
  ['pqrs', async (p, m) => (await pant.pqrs()).inicio(m, p)],
  ['pqrs/:id', async (p, m) => (await pant.pqrs()).detalle(m, p)],
  ['reportes', async (p, m) => (await pant.reportes()).reportes(m, p)],
  ['examen/:id', async (p, m) => (await pant.examenesP()).examen(m, p)],
  ['ayuda', async (_, m) => (await pant.ayudaP()).ayuda(m)],
  ['carnet/:est', async (p, m) => (await pant.carnetP()).carnet(m, p)],
  ['perfil', (_, m) => perfil(m)],
];

// Pantallas del personal que un ESTUDIANTE no abre ni escribiendo la dirección (Fabio, 3-nov-2026: el estudiante tiene sus propios
// permisos, no los del docente). La base de datos ya lo impide (RLS); así tampoco ve los botones de gestión. Las circulares de
// texto que ya recibió siguen abriendo desde sus avisos (#/circular/…), solo para leer.
const SOLO_PERSONAL = new Set(['estructura', 'personas', 'curso/:id', 'ajustes-colegio', 'clases', 'grupo/:asig', 'direccion', 'consolidado/:asig', 'salidas',
  'docentes', 'docente/:id', 'notas/:asig', 'observaciones-boletin/:asig', 'remediales/:asig', 'seguimientos', 'asistencia/:asig', 'circulares-institucionales', 'circulares/ajustes',
  'circular-institucional/:id', 'planeaciones', 'tesoreria', 'ausencias', 'album', 'album/:curso', 'salas', 'sala/:id', 'aviso/:id', 'espacios',
  'espacios-solicitudes', 'reportes', 'certificado/:tipo/:est', 'bandeja-hijo', 'obligaciones']);
export const rutaPermitida = (patron) => !(E.rol === 'estudiante' && SOLO_PERSONAL.has(patron));

function resolver(hash) {
  const [ruta, qs] = hash.replace(/^#\/?/, '').split('?');
  const partes = ruta.split('/');
  for (const [patron, fn] of RUTAS) {
    const pp = patron.split('/');
    if (pp.length !== partes.length) continue;
    const params = {};
    if (pp.every((x, i) => (x.startsWith(':') ? ((params[x.slice(1)] = decodeURIComponent(partes[i])), true) : x === partes[i]))) {
      for (const [k, v] of new URLSearchParams(qs || '')) params[k] = v;
      return { patron, fn, params };
    }
  }
  return null;
}

export const ir = (h) => { if (location.hash === h) navegar(); else location.hash = h; };

let navegando = 0;
async function navegar() {
  const yo = ++navegando;
  abrirMenu(false); // cambiar de pantalla (también cerrar sesión o el botón Atrás) cierra el menú y libera la página
  if (!E.sesion) return pantallaEntrar();
  if (!E.colegio) return pantallaColegios();
  precargarInicio();
  if (E._personasDe !== E.colegio.id + E.rol) { await cargarPersonas(); E._personasDe = E.colegio.id + E.rol; }
  escucharNotas(); // si cambió de colegio, escucha las notas del nuevo
  const r = resolver(location.hash || '#/inicio') || resolver('#/inicio');
  if (!rutaPermitida(r.patron)) r.fn = (_, m) => { m.innerHTML = vacio('Esta sección no es para tu perfil. Si la necesitas, pídesela a Administración.'); };
  pintarArmazon(r.patron);
  // Cada navegación pinta en su PROPIO #principal (uno nuevo en el mismo lugar): si una pantalla anterior termina de cargar
  // después (p. ej. el Tablero, que es lento), escribe en el que ya salió de la página y no tapa la nueva (2-nov-2026: el menú
  // marcaba «Mi cuenta y ajustes» y se veía el Tablero)
  const m = main().cloneNode(false);
  main().replaceWith(m);
  m.innerHTML = '<div class="cargando" aria-label="Cargando"><span></span></div>';
  try {
    await r.fn(r.params, m);
  } catch (err) {
    console.error(err);
    if (yo === navegando) m.innerHTML = `<div class="vacio"><p>No se pudo cargar: ${esc(err.message)}</p><button class="btn" data-recargar>Reintentar</button></div>`;
  }
  if (yo === navegando) { m.scrollTop = 0; window.scrollTo(0, 0); etiquetarTablas(m); const bx = $('#btn-exportar'); if (bx) bx.hidden = !m.querySelector('table'); avisoSinRed(); tarjetaSER(); }
}

// Llegaron datos más nuevos del servidor para la pantalla que se está viendo (db.js los pidió por detrás):
// se vuelve a pintar sin la rueda de carga y sin perder el scroll. No se toca si hay una ventana abierta,
// si la persona está escribiendo o si la app está bloqueada; en ese caso la siguiente navegación ya trae lo nuevo.
// La marca del colegio cambió (se guardó aquí o llegó la versión del servidor más nueva que la copia del equipo):
// se repinta el encabezado, o la lista de colegios si es la que se está viendo.
window.addEventListener('complex:marca', () => {
  if (E.colegio && $('#btn-colegio')) { aplicarMarca(); pintarBarraColegio(); }
  else if (!E.colegio && E.sesion && $('#app .entrada [data-id]')) pantallaColegios();
});

// Si el logo del colegio o una foto no cargan (archivo borrado, enlace vencido, sin internet) no queda una imagen rota:
// el logo pasa a las iniciales del colegio (no al símbolo de Complex_, que es la marca de la plataforma) y la foto a las
// iniciales de la persona; esa foto se vuelve a pedir la próxima vez.
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement)) return;
  if (img.classList.contains('logo-colegio')) {
    const s = document.createElement('span');
    s.className = img.className.replace(/\blogo-(img|colegio)\b/g, '').trim() + ' logo-sin-imagen';
    s.title = 'No se pudo cargar el logo del colegio';
    s.textContent = iniciales({ nombres: img.dataset.nombre || '' }).replace('?', '🏫');
    img.replaceWith(s);
    return;
  }
  const av = img.closest('.avatar');
  if (av) {
    if (av.dataset.fotoDe) olvidarFoto(av.dataset.fotoDe);
    av.textContent = av.dataset.iniciales || '';
    av.title = 'No se pudo cargar la foto';
  }
}, true);

window.addEventListener('complex:datos-nuevos', async () => {
  window.dispatchEvent(new Event('complex:mensajes')); // contadores del menú
  if (!E.sesion || !E.colegio || !desbloqueada || document.querySelector('.ventana')) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  const r = resolver(location.hash || '#/inicio') || resolver('#/inicio');
  const yo = ++navegando;
  const m = main(), y = m.scrollTop, wy = window.scrollY;
  try { await r.fn(r.params, m); } catch (err) { console.warn(err); return; }
  if (yo !== navegando) return;
  m.scrollTop = y; window.scrollTo(0, wy);
  etiquetarTablas(m);
  avisoSinRed();
  tarjetaSER();
});

// Sin internet: una franja discreta arriba del Tablero, no una ventana ni un aviso que tape (Fabio, 15-nov-2026: «si no hay acceso a
// internet debe salir un aviso en tablero de forma no tan invasiva»). Se pone y se quita sola al perder o recuperar la conexión.
const enTablero = () => /^(#\/?(inicio)?)?(\?.*)?$/.test(location.hash);
function avisoSinRed() {
  const m = main();
  if (!m) return;
  const hay = m.querySelector(':scope > [data-sin-red]');
  const toca = !navigator.onLine && !!E.sesion && !!E.colegio && enTablero();
  if (!toca) { hay?.remove(); return; }
  if (hay) return;
  const p = document.createElement('p');
  p.className = 'sin-red'; p.dataset.sinRed = ''; p.setAttribute('role', 'status');
  p.innerHTML = '<span aria-hidden="true">📡</span> <b>Sin conexión a internet.</b> <span>Se pone al día solo al volver.</span>';
  m.prepend(p);
}
window.addEventListener('online', avisoSinRed);
window.addEventListener('offline', avisoSinRed);

// ---------------------------------------------------------------- Armazón (REA Phidias §1.2)
// Menú lateral izquierdo agrupado (Tablero · Comunicación · Comunidad · Academia · Perfil),
// con buscador "Filtrar menú" y, para acudientes, pestañas de persona (yo + cada hijo).
const COMUNICACION = { t: 'Comunicación', ic: '💬', items: [['bandeja', 'Bandeja de entrada', 'noLeidos'], ['redactar', 'Redactar mensaje'], ['enviados', 'Enviados'], ['cartelera', 'Cartelera'], ['circulares', 'Circulares'], ['pqrs', 'PQRS', 'pqrs']] };
// Circulares institucionales de quien el administrador designó (Gerencia, directores de sección…; 2-nov-2026): hasta el 3-nov
// tenían una entrada aparte en su menú. Desde el 3-nov-2026 noche (Fabio: sin recorridos paralelos) «Circulares» muestra
// «Nueva circular» y sus borradores a quien puede prepararlas, así que el menú es el mismo para todos.
const comunicacion = () => COMUNICACION;
// Orden como Phidias: Tablero · Perfil · Comunicación · Comunidad · … · Pasarelas (al final)
function menuDe() {
  const lista = menuBase();
  const i = lista.findIndex((g) => g.t === 'Perfil');
  if (i > 1) lista.splice(1, 0, ...lista.splice(i, 1));
  lista.push({ r: 'pasarelas', ic: '⛓', t: 'Pasarelas' });
  return lista;
}
function menuBase() {
  const est = personaActiva();
  const hist = est ? [[`estudiante/${est}?tab=notas`, 'Historial de notas'], [`estudiante/${est}?tab=asistencia`, 'Asistencia']] : [];
  const tablero = { r: 'inicio', ic: '▦', t: 'Tablero' };
  const perfilG = (extra = []) => ({ t: 'Perfil', ic: '👤', items: [['info-personal', 'Información personal'], ...(E.rol === 'acudiente' || E.rol === 'estudiante' ? [['edocs', 'E-docs']] : []), ['perfil', 'Mi cuenta y ajustes'], ...extra, ['ayuda', 'Ayuda']] });
  const conSalas = (g) => conSer({ ...g, items: [...g.items, ['salas', 'Salas de sección']] }); // chats de sección y avisos (personal)
  // SER (Fabio, 16-nov-2026: «lo deben tener todos los perfiles»): todos, al final de Comunicación; quien lo responde ve ahí su bandeja
  function conSer(g) { if (!SER_VISIBLE) return g; return { ...g, items: [...g.items, ['ser', 'SER', 'ser']] }; }
  if (E.rol === 'admin') return [tablero, conSalas(COMUNICACION),
    { t: 'Comunidad', ic: '👥', items: [['calendario', 'Calendario'], ['manual', 'Manual de convivencia'], ['personas', 'Personas'], ['seguimientos', 'Seguimientos'], ['compromisos', 'Compromisos'], ['ausencias', 'Ausencias reportadas'], ['procesos', 'Procesos en línea'], ['archivos', 'Archivos']] },
    { t: 'Académico', ic: '🎓', items: [['estructura', 'Estructura del colegio'], ['horario', 'Horarios'], ['album', 'Álbum por curso'], ['planeaciones', 'Planeaciones'], ['reportes', 'Reportes'], ['espacios-solicitudes', 'Solicitudes de espacios']] },
    { t: 'Tesorería', ic: '💰', items: [['tesoreria?tab=cartera', 'Cartera'], ['tesoreria?tab=facturar', 'Facturar'], ['tesoreria?tab=pagos', 'Pagos'], ['tesoreria?tab=conceptos', 'Conceptos']] },
    perfilG([['ajustes-colegio', 'Ajustes del colegio']])];
  if (E.rol === 'profesor') return [tablero, conSalas(comunicacion()),
    { t: 'Comunidad', ic: '👥', items: [['calendario', 'Calendario'], ['manual', 'Manual de convivencia'], ['seguimientos', 'Seguimientos'], ['compromisos', 'Compromisos'], ['salidas', 'Permisos de salida'], ['procesos', 'Procesos en línea'], ['archivos', 'Archivos globales']] },
    { t: 'Docencia', ic: '🧑‍🏫', items: [['direccion', 'Dirección de grupo'], ['clases', 'Clases'], ['album', 'Álbum por curso'], ['reportes', 'Reportes']] },
    { t: 'Academia', ic: '🎓', items: [['aula', 'Aula'], ['horario', 'Mi horario'], ['planeaciones', 'Planeaciones'], ['espacios', 'Solicitud de espacios']] },
    perfilG()];
  // Todos en la comunidad presentan PQRS, también los estudiantes (Fabio, 4-nov-2026; antes, desde el 2-nov, la presentaba solo su
  // acudiente). No tienen el módulo de Circulares: la circular les llega a la Bandeja de entrada como PDF (Fabio, 3-nov-2026)
  if (E.rol === 'estudiante') return [tablero, conSer({ ...COMUNICACION, items: COMUNICACION.items.filter(([r]) => r !== 'circulares') }),
    { t: 'Comunidad', ic: '👥', items: [['calendario', 'Calendario'], ['manual', 'Manual de convivencia'], [`estudiante/${E.yo.id}?tab=observador`, 'Seguimientos'], [`estudiante/${E.yo.id}?tab=compromisos`, 'Compromisos'], ['procesos', 'Procesos en línea'], ['archivos', 'Archivos']] },
    { t: 'Academia', ic: '🎓', items: [['aula', 'Aula'], ['planeacion', 'Planeación'], ['horario', 'Horario'], ...hist] },
    perfilG()];
  if (E.rol === 'enfermeria') return [tablero, conSalas(comunicacion()),
    { t: 'Enfermería', ic: '🩺', items: [['salidas', 'Permisos de salida'], ['seguimientos', 'Prerreportes'], ['album', 'Álbum por curso'], ['docentes', 'Docentes']] },
    { t: 'Comunidad', ic: '👥', items: [['calendario', 'Calendario'], ['manual', 'Manual de convivencia'], ['archivos', 'Archivos globales']] },
    perfilG()];
  if (E.rol === 'director_seccion') return [tablero, conSalas(comunicacion()),
    { t: 'Comunidad', ic: '👥', items: [['calendario', 'Calendario'], ['manual', 'Manual de convivencia'], ['seguimientos', 'Seguimientos'], ['compromisos', 'Compromisos'], ['salidas', 'Permisos de salida'], ['archivos', 'Archivos globales']] },
    { t: 'Académico', ic: '🎓', items: [['planeaciones', 'Planeaciones'], ['horario', 'Horarios'], ['album', 'Álbum por curso'], ['reportes', 'Reportes'], ['docentes', 'Docentes']] },
    perfilG()];
  // Personal (Servicios Generales, Transporte, Alimentación escolar…; Fabio, 18-nov-2026: rol «básico»): su Bandeja, la Cartelera,
  // las Circulares que le lleguen, el Calendario y el Manual. Nada de estudiantes, notas, observador ni familias.
  if (E.rol === 'personal') return [tablero, conSer(COMUNICACION),
    { t: 'Comunidad', ic: '👥', items: [['calendario', 'Calendario'], ['manual', 'Manual de convivencia']] },
    perfilG()];
  // acudiente
  if (viendoHijo()) return [tablero,
    { t: 'Perfil', ic: '👤', items: [['info-personal', 'Información personal'], [`estudiante/${est}?tab=ficha`, 'Ficha médica'], ['edocs', 'E-docs']] },
    conSer({ t: 'Comunicación', ic: '💬', items: [['bandeja-hijo', 'Bandeja de entrada del estudiante'], ['circulares', 'Circulares'], ['pqrs', 'PQRS', 'pqrs']] }), // sus PQRS, también desde la pestaña del hijo (4-nov-2026)
    { t: 'Comunidad', ic: '👥', items: [['calendario', 'Calendario'], ['manual', 'Manual de convivencia'], [`estudiante/${est}?tab=observador`, 'Seguimientos'], [`estudiante/${est}?tab=compromisos`, 'Compromisos'], ['salidas', 'Permisos de salida'], ['procesos', 'Procesos en línea'], ['archivos', 'Archivos globales']] },
    { t: 'Academia', ic: '🎓', items: [['aula', 'Aula'], ['planeacion', 'Planeación'], [`estudiante/${est}?tab=notas`, 'Historial'], ['horario', 'Horario'], [`estudiante/${est}?tab=asistencia`, 'Asistencia']] },
    { t: 'Matrícula', ic: '🎒', items: [['obligaciones', 'Obligaciones']] },
    { t: 'Tesorería', ic: '💰', items: [[`estado-cuenta/${est}`, 'Consolidado']] }];
  return [tablero, perfilG(), conSer(COMUNICACION), { t: 'Comunidad', ic: '👥', items: [['calendario', 'Calendario'], ['manual', 'Manual de convivencia'], ['procesos', 'Procesos'], ['archivos', 'Archivos globales']] }, { t: 'Matrícula', ic: '🎒', items: [['obligaciones', 'Obligaciones']] }, { t: 'Tesorería', ic: '💰', items: [['tesoreria', 'Consolidado']] }];
}
const SECCION = { 'curso/:id': 'estructura', 'notas/:asig': 'clases', 'asistencia/:asig': 'clases', 'circular/:id': 'circulares', 'circulares-institucionales': 'circulares', 'circulares/ajustes': 'circulares', 'circular-institucional/:id': 'circulares', 'mensaje/:id': 'bandeja', 'pqrs/:id': 'pqrs', 'aula/:asig': 'aula', 'tarea/:id': 'aula', 'examen/:id': 'aula', 'estado-cuenta/:est': 'tesoreria', 'proceso/:id': 'procesos', 'proceso/:id/respuestas': 'procesos', 'seguimiento/:id': 'seguimientos', 'docente/:id': 'docentes', 'grupo/:asig': 'clases', 'consolidado/:asig': 'clases', 'observaciones-boletin/:asig': 'clases', 'remediales/:asig': 'clases' };

function itemActivo(ruta, patron) {
  const h = (location.hash || '#/inicio').slice(2);
  const [rp, rq] = ruta.split('?');
  const [hp, hq] = h.split('?');
  if (rq) return hp === rp && new URLSearchParams(hq).get('tab') === new URLSearchParams(rq).get('tab');
  return hp === rp || SECCION[patron] === rp;
}

let patronPintado = null;
function pintarArmazon(patron) {
  patronPintado = patron;
  const app = $('#app');
  if (!app.dataset.armado) {
    app.dataset.armado = '1';
    app.innerHTML = `
      <header class="barra">
        <button class="btn-icono btn-menu" id="btn-menu" aria-label="Abrir menú" aria-controls="menu" aria-expanded="false">${icono('menu')}</button>
        <button class="barra-colegio" id="btn-colegio" title="Cambiar de colegio"></button>
        <button class="btn-icono" id="btn-exportar" title="Exportar esta pantalla a Excel (CSV)" aria-label="Exportar a Excel" hidden>${icono('descargar')}</button>
        <button class="chip-rol" id="btn-rol"></button>
      </header>
      <div class="menu-fondo" id="menu-fondo"></div>
      <nav class="menu" id="menu" aria-label="Menú principal"></nav>
      <div class="contenedor-principal">
        <div class="personas" id="personas" role="tablist" aria-label="Persona"></div>
        <main id="principal" tabindex="-1"></main>
      </div>`;
    $('#btn-colegio').onclick = () => {
      if (!esAdministrador()) return; // cambiar de colegio / crear colegios: solo el «Administrador» (16-nov-2026)
      // Al cambiar de colegio: se cierra el canal en vivo del colegio anterior y se olvidan las fotos (cada colegio, sus permisos)
      dejarNotas?.(); dejarNotas = null; notasDe = null; olvidarFotos(); pant.album().then((x) => x.olvidar()).catch(() => {}); pant.salas().then((x) => x.olvidar()).catch(() => {});
      E.colegio = null; navegar();
    };
    $('#btn-rol').onclick = elegirRol;
    $('#btn-exportar').onclick = exportarPantalla;
    $('#btn-menu').onclick = () => abrirMenu(!app.classList.contains('menu-abierto'));
    $('#menu-fondo').onclick = () => abrirMenu(false);
    $('#menu').addEventListener('click', (e) => {
      // Un enlace del menú: se cierra el menú (quitando su entrada del historial) y luego se va a la pantalla, para que Atrás vuelva
      // a la anterior sin pasos «muertos» (atras.js, 16-nov-2026)
      const enlace = e.target.closest('a[href^="#"]');
      if (enlace && app.classList.contains('menu-abierto') && soltarMenu) { e.preventDefault(); const h = enlace.getAttribute('href'); abrirMenu(false, () => { if (location.hash === h) navegar(); else location.hash = h; }); }
      else if (e.target.closest('a')) abrirMenu(false);
      if (e.target.closest('[data-salir]')) salir();
      if (e.target.closest('[data-ver-como]')) { abrirMenu(false); elegirRol(); }
    });
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    $('#menu').addEventListener('input', (e) => {
      if (!e.target.matches('.filtro-menu')) return;
      const q = norm(e.target.value.trim());
      $('#menu').querySelectorAll('[data-texto]').forEach((a) => (a.hidden = !!q && !norm(a.dataset.texto).includes(q)));
      $('#menu').querySelectorAll('details.menu-grupo').forEach((d) => { d.hidden = !!q && ![...d.querySelectorAll('[data-texto]')].some((a) => !a.hidden); if (q) d.open = true; });
    });
    $('#personas').addEventListener('click', (e) => {
      const b = e.target.closest('[data-persona]');
      if (!b) return;
      elegirPersona(b.dataset.persona);
      ir('#/inicio');
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') abrirMenu(false); });
    window.addEventListener('complex:mensajes', pintarContadores);
    // PQRS (17-nov-2026): al ver un caso se descuenta ya; y como a Gerencia y al Administrador los avisos de PQRS no les llegan a la
    // Bandeja (canal «modulo»), mientras la app está a la vista se revisa cada minuto y al volver a ella
    window.addEventListener('complex:pqrs', () => contadorPQRS(true));
    setInterval(() => { if (document.visibilityState === 'visible' && $('#menu')) contadorPQRS(true); }, 60000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && $('#menu')) contadorPQRS(true); });
    window.addEventListener('complex:foto', () => ponerFotos($('#app')));
  }
  aplicarMarca();
  pintarBarraColegio();
  $('#btn-colegio').title = esAdministrador() ? 'Cambiar de colegio' : '';
  $('#btn-colegio').classList.toggle('sin-cambio', !esAdministrador());
  $('#btn-rol').textContent = etiquetaRol() + (E.roles.length > 1 ? ' ▾' : '');
  $('#btn-rol').disabled = E.roles.length < 2;
  pintarCargo();

  // Pestañas de persona (acudiente)
  const pp = $('#personas');
  pp.hidden = !(E.personas?.length > 1);
  if (!pp.hidden) pp.innerHTML = E.personas.map((x) => {
    const pe = E.perfiles.get(x.id) || {};
    const act = x.id === E.persona;
    return `<button role="tab" aria-selected="${act}" class="persona ${act ? 'activa' : ''}" data-persona="${x.id}">
      <span class="avatar" data-foto-de="${x.id}">${esc(iniciales(pe))}</span><span><b>${esc(pe.nombres || nombre(pe))}</b><small>${x.familiar ? 'familiar' : 'estudiante'}</small></span></button>`;
  }).join('');

  $('#menu').innerHTML = `
    <div class="menu-cab">
      <span class="avatar grande" data-foto-de="${E.yo.id}">${esc(iniciales(E.yo))}</span>
      <span><b>${esc(nombre(E.yo))}</b><small>${esc(etiquetaRol())} · ${esc(E.colegio.nombre)}</small></span>
    </div>
    <input class="filtro-menu" type="search" placeholder="${esc(t('Filtrar menú'))}" aria-label="${esc(t('Filtrar menú'))}">
    ${menuDe().map((g) => g.r
      ? `<a href="#/${g.r}" data-texto="${esc(g.t)}" class="${itemActivo(g.r, patron) ? 'activo' : ''}"><span class="ic">${icono(ICONO_GRUPO[g.t]) || iconoRuta(g.r) || g.ic}</span><span>${g.t}</span></a>`
      : `<details class="menu-grupo" open><summary><span class="ic">${icono(ICONO_GRUPO[g.t]) || g.ic}</span><span>${g.t}</span></summary>
          ${g.items.map(([r, t, badge]) => r === 'ser' ? serMenu(patron) : `<a href="#/${r}" data-texto="${esc(g.t + ' ' + t)}" class="sub ${itemActivo(r, patron) ? 'activo' : ''}" ${itemActivo(r, patron) ? 'aria-current="page"' : ''}><span class="ic ic-sub">${iconoRuta(r)}</span><span>${t}</span>${badge ? `<span class="contador" data-contador="${badge}" hidden></span>` : ''}</a>`).join('')}
        </details>`).join('')}
    <div class="menu-pie">
      ${E.roles.length > 1 ? `<button class="menu-boton" data-ver-como><span class="ic">${icono('cambiar')}</span><span>Ver como…</span></button>` : ''}
      <button class="menu-boton" data-salir><span class="ic">${icono('salir')}</span><span>Cerrar sesión</span></button>
    </div>`;
  pintarContadores();
  ponerFotos($('#app'));
  import('./asistente.js').then((m) => m.actualizar()).catch(() => {}); // la asistente de IA (10-dic-2026): solo adultos
}

// SER · Psicología en el menú (Fabio, 16-nov-2026): en su lugar de Comunicación, del mismo
// tamaño que las demás opciones, con la insignia del colegio como ícono y en su rosa; con su contador; no en el Tablero
function serMenu(patron) {
  const act = itemActivo('ser', patron);
  return `<a href="#/ser" data-texto="Comunicación SER Psicología" class="sub ser-menu ${act ? 'activo' : ''}" ${act ? 'aria-current="page"' : ''} aria-label="SER"><span class="ic ic-sub"><img class="ser-insignia" src="img/ser_insignia.png" alt="" width="552" height="438"></span><span>SER</span><span class="contador" data-contador="ser" hidden></span></a>`;
}

// Foto de la persona en el menú, las pestañas de persona y Mi cuenta: primero las iniciales; si tiene foto, la foto.
// Al subir una foto (evento complex:foto) se cambia aquí sin recargar.
function pintarBarraColegio() {
  $('#btn-colegio').innerHTML = `${logoHTML('logo-mini')}<span class="nombre-colegio">${esc(E.colegio.nombre)}</span>${E.db.modo === 'demo' ? '<span class="etiqueta-demo">DEMO</span>' : ''}`;
}

async function ponerFotos(raiz) {
  const els = [...raiz.querySelectorAll('[data-foto-de]')];
  if (!els.length) return;
  for (const el of els) if (!el.dataset.iniciales && !el.querySelector('img')) el.dataset.iniciales = el.textContent;
  const fot = await fotos(els.map((el) => el.dataset.fotoDe)).catch(() => new Map());
  for (const el of els) {
    const url = fot.get(el.dataset.fotoDe);
    if (url && el.querySelector('img')?.getAttribute('src') !== url) el.innerHTML = `<img src="${esc(url)}" alt="" decoding="async">`;
  }
}

async function pintarContadores(e) {
  contadorSER(); // SER · Psicología: en paralelo (no frena el de la Bandeja)
  contadorPQRS(!!e); // PQRS: también en paralelo; al navegar se reusa lo de hace menos de 15 s, con un aviso nuevo se pide ya
  const n = await (await pant.mensajeria()).contarNoLeidos();
  document.querySelectorAll('[data-contador="noLeidos"]').forEach((el) => { el.textContent = n; el.hidden = !n; });
  sinLeerBandeja = n;
  avisoMenu();
}
let sinLeerBandeja = 0;
const avisoMenu = () => $('#btn-menu')?.classList.toggle('con-aviso', sinLeerBandeja > 0 || pqrsCuenta > 0);

// PQRS en el menú (Fabio, 17-nov-2026: «a Gerencia siempre una PQRS debe aparecerle en su ícono de las PQRS, algo así como les aparece
// a los profes en mensajes»; a la pregunta de a quién: «Todos»). El número = las PQRS que le tocan y aún no ha revisado más las que
// tienen mensajes nuevos que no ha visto (lo mismo que marcan sus listas); baja al verlas.
let pqrsCuenta = 0, pqrsEn = 0, pqrsPara = '';
async function contadorPQRS(forzar) {
  if (!E.colegio || !E.yo) return;
  const clave = E.colegio.id + '|' + E.yo.id;
  if (clave !== pqrsPara) { pqrsPara = clave; pqrsCuenta = 0; pqrsEn = 0; } // otro colegio u otra persona: nada del anterior
  if (!forzar && Date.now() - pqrsEn < 15000) return pintarPQRS();
  pqrsEn = Date.now();
  const n = await (await pant.pqrs()).contarPendientes().catch(() => null);
  if (n == null || clave !== pqrsPara) return; // sin red: queda lo último que se supo
  pqrsCuenta = n;
  pintarPQRS();
}
function pintarPQRS() {
  document.querySelectorAll('[data-contador="pqrs"]').forEach((el) => { el.textContent = pqrsCuenta; el.hidden = !pqrsCuenta; });
  avisoMenu();
}

// SER · Psicología: mensajes sin leer en el menú; si la persona designada cambió (la designaron o se la quitaron), se repinta el
// menú con o sin «SER · Psicología», y en su Tablero sale la tarjeta de SER.
async function contadorSER() {
  if (!SER_VISIBLE) return;
  if (!E.colegio || viendoHijo()) return;
  const antes = !!(E.ser?.colegio === E.colegio.id && E.ser.soy_responsable);
  const s = await (await pant.ser()).estadoSER().catch(() => null);
  if (!s) return;
  const n = Number(s.sin_leer) || 0;
  document.querySelectorAll('[data-contador="ser"]').forEach((el) => { el.textContent = n; el.hidden = !n; });
  if (!!s.soy_responsable !== antes && patronPintado && $('#menu')) pintarArmazon(patronPintado);
  tarjetaSER();
}
function tarjetaSER() { // SER ya no va en el Tablero (Fabio, 16-nov-2026): solo quita una tarjeta vieja si quedó
  document.querySelector('#principal > [data-ser-psi]')?.remove();
}

// El menú lateral abierto (celular) es una «capa»: Atrás lo cierra en vez de cambiar de pantalla (atras.js, Fabio 16-nov-2026)
let soltarMenu = null;
function abrirMenu(si, luego) {
  const app = $('#app');
  if (si && !soltarMenu) soltarMenu = abrirCapa(() => { soltarMenu = null; abrirMenu(false); });
  else if (!si && soltarMenu) { const s = soltarMenu; soltarMenu = null; s(luego); luego = null; }
  luego?.();
  app.classList.toggle('menu-abierto', si);
  document.documentElement.classList.toggle('menu-bloqueo', !!si); // la página de atrás no se desplaza
  $('#btn-menu')?.setAttribute('aria-expanded', si);
}

async function elegirRol() {
  if (E.roles.length < 2) return;
  const r = await ventana({
    titulo: 'Ver como',
    html: `<div class="lista">${E.roles.map((r) => `<button class="fila fila-boton" data-r="${r}"><b>${esc(nombreRol(r, miTitulo()))}</b>${r === E.rol ? '<span class="ok">✓</span>' : ''}</button>`).join('')}</div>`,
    alAbrir: (caja, cerrar) => caja.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => cerrar(b.dataset.r))),
  });
  if (r) { cambiarRol(r); E.db.olvidar?.(); ir('#/inicio'); } // otro rol: nada de lo consultado con el anterior
}

// ---------------------------------------------------------------- Inicio por rol
// Mientras se cargan las personas del colegio, se baja ya la pantalla de inicio del perfil y la mensajería
// (el contador del menú la usa siempre); así no se espera una cosa detrás de la otra.
let precargadoPara = '';
function precargarInicio() {
  if (precargadoPara === E.rol) return;
  precargadoPara = E.rol;
  // la pantalla de inicio de cada perfil y lo que ella importa, todo a la vez (si no, llegan en cadena)
  const INICIO = {
    admin: ['admin', 'tablero', 'usuarios', 'tesoreria', 'mensajeria'],
    profesor: ['profesor', 'circulares', 'tablero', 'tesoreria', 'mensajeria'],
    enfermeria: ['enfermeria', 'mensajeria'], director_seccion: ['enfermeria', 'mensajeria'], personal: ['tablero', 'mensajeria'],
  };
  const lista = INICIO[E.rol] || ['familia', 'seguimientos', 'circulares', 'mensajeria', 'compromisos', 'enfermeria', 'tablero', 'tesoreria', 'comunidad'];
  for (const n of lista) import(`./pantallas/${n}.js`).catch(() => {});
}

async function inicio(m = main()) {
  if (E.rol === 'admin') return (await pant.admin()).inicio(m);
  if (E.rol === 'profesor') return (await pant.profe()).inicio(m);
  if (E.rol === 'enfermeria') return (await pant.enfermeria()).inicioEnfermeria(m);
  if (E.rol === 'director_seccion') return (await pant.enfermeria()).inicioSeccion(m);
  if (E.rol === 'personal') return inicioPersonal(m);
  if (viendoHijo()) return (await pant.familia()).estudiante(m, { est: E.persona, inicio: 1 });
  return (await pant.familia()).inicio(m);
}

// Tablero del rol «Personal» (18-nov-2026): accesos a lo suyo y la columna del día (agenda y eventos del colegio)
async function inicioPersonal(m) {
  const { cabecera } = await import('./pantallas/comun.js');
  const [{ montarColumnaDia }, { columnaCaja }] = await Promise.all([import('./pantallas/tablero.js'), import('./dia_columna.js')]);
  m.innerHTML = cabecera('Tablero') + `
    <div class="tablero-con-dia"><div class="cifras">
      <a class="cifra" href="#/bandeja"><b>✉</b><span>Bandeja de entrada</span></a>
      <a class="cifra" href="#/cartelera"><b>📌</b><span>Cartelera</span></a>
      <a class="cifra" href="#/circulares"><b>📣</b><span>Circulares</span></a>
      <a class="cifra" href="#/calendario"><b>📅</b><span>Calendario</span></a>
    </div>${columnaCaja()}</div>`;
  montarColumnaDia(m.querySelector('[data-dia-col]'), await base());
}

// ---------------------------------------------------------------- Entrar
// 10-dic-2026 (Fabio): «sería genial que vuelvan las cuentas demo para que las personas miren cómo se ve la app» → el botón
// vuelve para TODOS (datos ficticios que viven solo en el navegador; nada del colegio real). false = como el 30-nov (solo localhost).
const DEMO_PUBLICO = true;
function demoPermitido() {
  if (DEMO_PUBLICO) return true;
  try {
    return ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || localStorage.getItem('nodo_demo') === '1';
  } catch { return false; }
}

function pantallaEntrar(modo = 'entrar') {
  const app = $('#app');
  delete app.dataset.armado;
  const registro = modo === 'registro';
  // 30-nov-2026 (Fabio): el botón «Probar el modo demo» ya no se muestra a nadie. Solo aparece en este equipo de desarrollo
  // (localhost) o si el navegador tiene la marca nodo_demo=1 (la ponen las pruebas automáticas). El modo demo sigue en el código.
  const demoVisible = demoPermitido();
  const instalar = botonInstalar('btn btn-ancho btn-instalar');
  app.innerHTML = `
    <div class="entrada">
      <div class="entrada-caja">
        <div class="marca"><img class="logo-grande" src="img/logo-complex.svg" alt="nodo"><p>Tu colegio, en un solo lugar.</p></div>
        <form id="f-entrar" class="form" novalidate>
          ${registro ? `
            <label>Nombres<input name="nombres" autocomplete="given-name" required></label>
            <label>Apellidos<input name="apellidos" autocomplete="family-name" required></label>` : ''}
          <label>${registro ? 'Correo' : 'Correo o número de documento'}<input name="correo" type="${registro ? 'email' : 'text'}" autocomplete="username" ${registro ? 'inputmode="email"' : ''} autocapitalize="off" required></label>
          ${campoClave('Contraseña', `name="clave" autocomplete="${registro ? 'new-password' : 'current-password'}" minlength="6" required`)}
          <button class="btn btn-primario btn-ancho" type="submit">${registro ? 'Crear cuenta' : 'Entrar'}</button>
          <p class="error" id="err-entrar" role="alert"></p>
        </form>
        ${registro ? '' : '<button class="btn btn-ancho" id="btn-huella" hidden>👆 Entrar con huella</button>'}
        <div class="entrada-pie">
          ${registro ? '<button class="btn-link" data-ir="entrar">Ya tengo cuenta</button>' : '<button class="btn-link" data-ir="registro">Crear cuenta</button> · <button class="btn-link" data-ir="olvido">Olvidé mi contraseña</button>'}
        </div>
        ${demoVisible || instalar ? '<div class="separador"><span>o</span></div>' : ''}
        ${demoVisible ? '<button class="btn btn-ancho" id="btn-demo">Probar el modo demo</button>' : ''}
        ${instalar}
        <p class="nota-pie">v${esc(APP_VERSION)}</p>
      </div>
    </div>`;
  app.querySelectorAll('[data-ir]').forEach((b) => (b.onclick = () => (b.dataset.ir === 'olvido' ? olvido() : pantallaEntrar(b.dataset.ir))));
  const bDemo = $('#btn-demo');
  if (bDemo) bDemo.onclick = entrarDemo;
  // Entrar con huella (llave de acceso): solo si el equipo la tiene
  const bHuella = $('#btn-huella');
  if (bHuella) huellaEnEsteEquipo().then((si) => { bHuella.hidden = !si; });
  bHuella?.addEventListener('click', async () => {
    const err = $('#err-entrar');
    err.textContent = '';
    bHuella.disabled = true;
    try {
      if (E.db.modo !== 'real') E.db = await crearDbSupabase();
      await E.db.auth.entrarConHuella();
      pref('modo', 'real');
      desbloqueada = true;
      await arrancarSesion();
    } catch (er) { err.textContent = er.message; } finally { bHuella.disabled = false; }
  });
  $('#f-entrar').onsubmit = async (e) => {
    e.preventDefault();
    const d = leerForm(e.target);
    const err = $('#err-entrar');
    err.textContent = '';
    if (!d.correo || !d.clave) return (err.textContent = 'Escribe tu correo y tu contraseña.');
    if (registro && (!d.nombres || !d.apellidos)) return (err.textContent = 'Escribe tus nombres y apellidos.');
    const b = e.target.querySelector('[type=submit]');
    b.disabled = true;
    try {
      if (E.db.modo !== 'real') E.db = await crearDbSupabase();
      if (registro) {
        const r = await E.db.auth.signUp(d.correo, d.clave, { nombres: d.nombres, apellidos: d.apellidos });
        if (r.necesitaConfirmar) {
          await ventana({ titulo: 'Revisa tu correo', html: `<p>Te enviamos un enlace a <b>${esc(d.correo)}</b> para confirmar tu cuenta. Después vuelve y entra.</p>`, botones: [{ texto: 'Entendido' }] });
          return pantallaEntrar('entrar');
        }
      } else {
        // Las personas creadas por el colegio entran con su número de documento
        const usuario = d.correo.includes('@') ? d.correo : d.correo.replace(/[^\dA-Za-z]/g, '').toLowerCase() + '@usuarios.complex';
        await E.db.auth.signIn(usuario, d.clave);
      }
      pref('modo', 'real');
      desbloqueada = true;
      await arrancarSesion();
      if (!registro) ofrecerHuella();
    } catch (er) {
      err.textContent = er.message;
    } finally { b.disabled = false; }
  };
}

// ¿Esta persona pidió la huella al abrir Complex_ EN ESTE dispositivo? Solo si la activó aquí
// (una llave creada en otro celular no basta: este podría no tenerla y quedaría bloqueado).
async function pideHuella() {
  return E.db.modo === 'real' && !!window.PublicKeyCredential && pref(claveBloqueo()) === true;
}

function pantallaBloqueo() {
  const app = $('#app');
  delete app.dataset.armado;
  app.innerHTML = `
    <div class="entrada">
      <div class="entrada-caja">
        <div class="marca"><img class="logo-grande" src="img/logo-complex.svg" alt="nodo"><p>🔒 nodo está bloqueado</p></div>
        <button class="btn btn-primario btn-ancho" id="btn-desbloquear">👆 Desbloquear con huella</button>
        <p class="error" id="err-bloqueo" role="alert"></p>
        <div class="entrada-pie"><button class="btn-link" id="btn-otra-cuenta">Entrar con contraseña u otra cuenta</button></div>
      </div>
    </div>`;
  const b = $('#btn-desbloquear');
  const intentar = async (silencioso) => {
    b.disabled = true;
    $('#err-bloqueo').textContent = '';
    try {
      await E.db.auth.entrarConHuella(); // verificación real en el servidor (renueva la sesión)
      desbloqueada = true;
      await arrancarSesion();
    } catch (e) { if (!silencioso) $('#err-bloqueo').textContent = e.message; }
    finally { b.disabled = false; }
  };
  b.onclick = () => intentar(false);
  $('#btn-otra-cuenta').onclick = salir;
  intentar(true); // la pide de una vez; si el navegador exige un toque, queda el botón
}

// Al volver a la app después de MIN_FUERA minutos en segundo plano, se bloquea otra vez
let fueraDesde = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'hidden') { fueraDesde = Date.now(); return; }
  if (!fueraDesde || !E.sesion || !desbloqueada || Date.now() - fueraDesde < MIN_FUERA * 60000) return;
  fueraDesde = 0;
  if (await pideHuella()) { desbloqueada = false; pantallaBloqueo(); }
});

// Después de entrar con contraseña: ofrecer la huella una sola vez por persona y dispositivo (como las apps de bancos)
async function ofrecerHuella() {
  const clave = 'huella_ofrecida_' + E.sesion?.user?.id;
  if (E.db.modo !== 'real' || !E.sesion || pref(clave)) return;
  if (pref(claveBloqueo()) === true || !(await E.db.auth.huellaDisponible())) return;
  try { await E.db.auth.huellas(); } catch { return; } // sin huella activada en el servidor: no molestar
  pref(clave, 1);
  const si = await ventana({
    titulo: 'Entrar con tu huella',
    html: '<p>¿Quieres que nodo te pida la huella cada vez que lo abras en este dispositivo, en vez de la contraseña?</p><p class="ayuda">Tu huella no sale del celular: nodo solo guarda una llave de acceso. Puedes quitarla cuando quieras en "Más".</p>',
    botones: [{ texto: 'Ahora no' }, { texto: '👆 Activar', valor: true }],
  });
  if (si) await activarHuella();
}

async function activarHuella() {
  try { await E.db.auth.registrarHuella(); }
  catch (e) { if (!/ya tiene tu huella registrada/.test(e.message)) { aviso(e.message, 'error'); return false; } }
  pref(claveBloqueo(), true);
  aviso('Listo: nodo te pedirá la huella cada vez que lo abras en este dispositivo');
  return true;
}

async function olvido() {
  await ventana({
    titulo: 'Recuperar contraseña',
    html: `<div class="form"><label>Correo<input name="correo" type="email" inputmode="email"></label><p class="ayuda">Te enviaremos un enlace para crear una contraseña nueva.</p></div>`,
    botones: [{ texto: 'Cancelar' }, { texto: 'Enviar enlace', antes: async (c) => {
      const { correo } = leerForm(c);
      if (!correo) throw new Error('Escribe tu correo.');
      if (E.db.modo !== 'real') E.db = await crearDbSupabase();
      await E.db.auth.resetPassword(correo);
      aviso('Listo. Revisa tu correo.');
    } }],
  });
}

async function entrarDemo() {
  await cargarSemillaDemo();
  const db = crearDbDemo();
  const usuarios = db.usuariosDemo();
  const grupos = ['admin', 'director_seccion', 'profesor', 'enfermeria', 'personal', 'acudiente', 'estudiante'].map((r) => [r, usuarios.filter((u) => u.roles[0] === r)]).filter(([, l]) => l.length);
  const id = await ventana({
    titulo: 'Modo demo: ¿quién eres?',
    html: `<p class="ayuda">Es un colegio inventado para probar nodo. Lo que cambies se guarda solo en este equipo.</p>
      ${grupos.map(([r, l]) => `<h3 class="sub">${ROL[r]}</h3><div class="lista">${l.map((u) => `
        <button class="fila fila-boton" data-id="${u.id}"><span class="avatar">${esc(iniciales(u))}</span><span><b>${esc(nombre(u))}</b>${u.eliminado ? '<small>🚫 Cuenta eliminada por el colegio</small>' : u.roles.length > 1 ? `<small>${u.roles.map((x) => ROL[x]).join(' · ')}</small>` : ''}</span></button>`).join('')}</div>`).join('')}
      <button class="btn-link" id="btn-reiniciar-demo">Reiniciar los datos del demo</button>`,
    alAbrir: (caja, cerrar) => {
      caja.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => cerrar(b.dataset.id)));
      caja.querySelector('#btn-reiniciar-demo').onclick = () => { db.reiniciarDemo(); aviso('Demo reiniciado'); cerrar(null); entrarDemo(); };
    },
  });
  if (!id) return;
  try { await db.auth.signIn(id); } catch (e) { aviso(e.message, 'error'); return entrarDemo(); } // cuenta eliminada: no entra
  E.db = db;
  pref('modo', 'demo');
  await arrancarSesion();
}

// ---------------------------------------------------------------- Colegios
async function pantallaColegios() {
  aplicarMarca();
  const app = $('#app');
  delete app.dataset.armado;
  app.innerHTML = `
    <div class="entrada">
      <div class="entrada-caja ancha">
        <div class="marca"><img class="logo logo-img logo-complex" src="img/simbolo.svg" alt="nodo"><h1>Hola, ${esc(E.yo.nombres || E.sesion.user.email)}</h1></div>
        ${E.colegios.length ? `<p class="ayuda">Elige el colegio:</p><div class="lista">${E.colegios.map((c) => `
          <button class="fila fila-boton" data-id="${c.id}">${c.logo_ruta ? logoHTML('logo-mini', c) : '<span class="avatar">🏫</span>'}<span><b>${esc(c.nombre)}</b><small>${esc([...new Set(E.membresias.filter((m) => m.colegio_id === c.id).map((m) => ROL[m.rol]))].join(' · '))}</small></span></button>`).join('')}</div>`
        : `<div class="aviso-caja"><p><b>Todavía no perteneces a ningún colegio.</b></p><p>Pídele al colegio que te agregue con tu correo <b>${esc(E.sesion.user.email || '')}</b>.</p></div>`}
        ${esAdministrador() ? '<button class="btn btn-ancho" id="btn-nuevo-colegio">＋ Crear un colegio</button>' : ''}
        <button class="btn-link" id="btn-salir">Cerrar sesión</button>
      </div>
    </div>`;
  app.querySelectorAll('[data-id]').forEach((b) => (b.onclick = async () => { await elegirColegio(b.dataset.id); location.hash = '#/inicio'; navegar(); }));
  $('#btn-salir').onclick = salir;
  // Crear un colegio: solo el «Administrador» (Fabio, 16-nov-2026); el servidor también lo exige
  if ($('#btn-nuevo-colegio')) $('#btn-nuevo-colegio').onclick = async () => {
    const id = await ventana({
      titulo: 'Crear colegio',
      html: `<div class="form"><label>Nombre del colegio<input name="nombre" required></label><label>Ciudad<input name="ciudad"></label><p class="ayuda">Quedarás como administrador. Luego podrás agregar sedes, cursos, profesores y familias.</p></div>`,
      botones: [{ texto: 'Cancelar' }, { texto: 'Crear', antes: async (c) => {
        const d = leerForm(c);
        if (!d.nombre) throw new Error('Escribe el nombre del colegio.');
        return await E.db.rpc('crear_colegio', { p_nombre: d.nombre, p_ciudad: d.ciudad || null });
      } }],
    });
    if (!id) return;
    await cargarYo();
    await elegirColegio(id);
    aviso('Colegio creado');
    location.hash = '#/estructura';
    navegar();
  };
}

// ---------------------------------------------------------------- Perfil / Más
async function perfil(m = main()) {
  const tema = pref('tema') || 'auto';
  const tieneFoto = !!(await fotos([E.yo.id]).catch(() => new Map())).get(E.yo.id);
  m.innerHTML = `
    <h1 class="titulo">Más</h1>
    <section class="tarjeta">
      <div class="fila"><span class="avatar grande" data-foto-de="${E.yo.id}">${esc(iniciales(E.yo))}</span><span><b>${esc(nombre(E.yo))}</b><small>${esc(E.sesion.user.email || '')}</small></span></div>
      <div class="acciones-grupo"><button class="btn" id="btn-foto">📷 ${tieneFoto ? 'Cambiar foto' : 'Poner foto'}</button></div>
      <div class="form" id="f-perfil">
        <label>Nombres<input name="nombres" value="${esc(E.yo.nombres)}"></label>
        <label>Apellidos<input name="apellidos" value="${esc(E.yo.apellidos)}"></label>
        <label>Teléfono<input name="telefono" inputmode="tel" value="${esc(E.yo.telefono || '')}"></label>
        <button class="btn" id="btn-guardar-perfil">Guardar mis datos</button>
      </div>
    </section>
    ${'avisos_correo' in E.yo || E.db.modo === 'demo' ? `<section class="tarjeta"><h2>Avisos por correo</h2>
      <label class="fila"><input type="checkbox" id="chk-avisos" ${E.yo.avisos_correo !== false ? 'checked' : ''}><span><b>Avisarme por correo</b><small>Te escribimos a ${esc(E.sesion?.user?.email?.endsWith('@usuarios.complex') ? 'tu correo (aún no tienes uno registrado)' : E.sesion?.user?.email || E.yo.correo || 'tu correo')} cuando te llegue un mensaje o una circular.</small></span></label>
    </section>` : ''}
    <section class="tarjeta" id="sec-firma" hidden></section>
    <section class="tarjeta" id="sec-huella" hidden>
      <h2>Entrar con huella</h2>
      <p class="ayuda">Entra a nodo con la huella o el rostro de tu celular, sin escribir la contraseña. Tu huella no sale del celular: nodo solo guarda una llave de acceso.</p>
      <div class="lista" data-huellas></div>
      <label class="fila" data-bloqueo-fila hidden><input type="checkbox" data-bloqueo><span><b>Pedir la huella al abrir nodo</b><small>Solo en este dispositivo: cada vez que abras la app, o vuelvas después de ${MIN_FUERA} minutos.</small></span></label>
      <button class="btn" data-activar-huella>👆 Activar en este dispositivo</button>
    </section>
    ${E.rol === 'admin' ? `<section class="tarjeta"><h2>Colegio</h2><a class="fila fila-boton" href="#/ajustes-colegio"><span>⚙️</span><span><b>Ajustes del colegio</b><small>Nombre, escala de notas</small></span></a></section>` : ''}
    <section class="tarjeta">
      <h2>Apariencia</h2>
      <div class="segmentos" role="radiogroup" aria-label="Modo oscuro">
        ${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([v, t]) => `<button role="radio" aria-checked="${tema === v}" class="${tema === v ? 'activo' : ''}" data-tema="${v}">${t}</button>`).join('')}
      </div>
    </section>
    <section class="tarjeta">
      <h2>Idioma</h2>
      <div class="segmentos" role="radiogroup" aria-label="Idioma" translate="no">
        ${[['auto', enIngles ? 'Automatic' : 'Automático'], ['es', 'Español'], ['en', 'English (beta)']].map(([v, t]) => `<button role="radio" aria-checked="${preferenciaIdioma === v}" class="${preferenciaIdioma === v ? 'activo' : ''}" data-idioma="${v}">${t}</button>`).join('')}
      </div>
      <p class="ayuda" translate="no" data-idioma-ayuda>${enIngles
        ? `Automatic follows this device's language (now: <b>${idiomaDispositivo() === 'en' ? 'English' : 'Spanish'}</b>).`
        : `Automático usa el idioma de este dispositivo (ahora: <b>${idiomaDispositivo() === 'en' ? 'inglés' : 'español'}</b>).`}</p>
      <p class="ayuda">Inglés (en prueba): menús, botones y pantallas. Los mensajes y las anotaciones quedan como los escribieron.</p>
    </section>
    <section class="tarjeta">
      ${E.roles.length > 1 ? `<button class="fila fila-boton" id="btn-cambiar-rol"><span>🔁</span><span><b>Ver como…</b><small>Ahora: ${esc(nombreRol(E.rol, miTitulo()))}</small></span></button>` : ''}
      <button class="fila fila-boton" id="btn-cambiar-clave"><span>🔑</span><span><b>Cambiar contraseña</b></span></button>
      ${esAdministrador() ? '<button class="fila fila-boton" id="btn-cambiar-colegio"><span>🏫</span><span><b>Cambiar de colegio</b></span></button>' : ''}
      ${instalada() ? '' : '<button class="fila fila-boton" data-instalar><span>📲</span><span><b>Instalar la app</b><small>Android, iPhone y computador</small></span></button>'}
      <button class="fila fila-boton peligro" id="btn-salir"><span>🚪</span><span><b>Cerrar sesión</b></span></button>
    </section>
    <p class="nota-pie">nodo v${esc(APP_VERSION)}${E.db.modo === 'demo' ? ' · modo demo' : ''}</p>`;
  m.querySelectorAll('[data-tema]').forEach((b) => (b.onclick = () => { pref('tema', b.dataset.tema); aplicarTema(); perfil(); }));
  m.querySelectorAll('[data-idioma]').forEach((b) => (b.onclick = () => { if (b.dataset.idioma !== preferenciaIdioma && !elegirIdioma(b.dataset.idioma)) perfil(); }));
  $('#btn-cambiar-clave')?.addEventListener('click', () => cambiarClave(false));
  // Mi firma (circulares institucionales): solo para quien las prepara (Administración o designado)
  if (ROLES_PERSONAL.includes(E.rol) || E.rol === 'admin') import('./firma_circular.js').then((f) => f.pintarMiFirma(m.querySelector('#sec-firma'))).catch(() => {});
  $('#btn-guardar-perfil').onclick = async () => {
    const d = leerForm($('#f-perfil'));
    try {
      const [p] = await E.db.update('perfiles', { nombres: d.nombres, apellidos: d.apellidos, telefono: d.telefono || null }, { id: E.yo.id });
      Object.assign(E.yo, p || d);
      aviso('Datos guardados');
    } catch (e) { aviso(e.message, 'error'); }
  };
  $('#chk-avisos')?.addEventListener('change', async (e) => {
    try { await E.db.update('perfiles', { avisos_correo: e.target.checked }, { id: E.yo.id }); E.yo.avisos_correo = e.target.checked; aviso(e.target.checked ? 'Te avisaremos por correo' : 'Ya no te avisaremos por correo'); }
    catch (err) { e.target.checked = !e.target.checked; aviso(err.message, 'error'); }
  });
  $('#btn-cambiar-rol')?.addEventListener('click', elegirRol);
  $('#btn-cambiar-colegio')?.addEventListener('click', () => { E.colegio = null; navegar(); });
  $('#btn-salir').onclick = salir;
  // El módulo de la foto se carga ANTES del toque: si se esperaba a descargarlo después, en una red lenta el navegador
  // dejaba de considerar el toque como de la persona y no abría el selector (el botón «no respondía»).
  let famPerfil = null;
  pant.famPerfil().then((mod) => { famPerfil = mod; }).catch(() => {});
  $('#btn-foto').onclick = async (ev) => {
    const b = ev.currentTarget, texto = b.textContent;
    b.disabled = true;
    try {
      const mod = famPerfil || (await pant.famPerfil());
      if (await mod.cambiarFoto(E.yo.id, { alElegir: () => { b.textContent = 'Subiendo la foto…'; } })) { aviso('Foto guardada'); perfil(); }
    } catch (e) { aviso(e.message, 'error'); }
    finally { b.disabled = false; b.textContent = texto; }
  };
  ponerFotos(m);
  if (E.db.modo === 'real' && window.PublicKeyCredential) pintarHuellas(m);
}

// Llaves de acceso de la persona (una por celular o administrador de contraseñas)
async function pintarHuellas(m) {
  const s = m.querySelector('#sec-huella');
  let l;
  try { l = await E.db.auth.huellas(); } catch { return; } // sin huella activada en el servidor: la sección no se muestra
  s.hidden = false;
  s.querySelector('[data-huellas]').innerHTML = l.length ? l.map((h) => `
    <div class="fila"><span class="avatar">🔑</span><span class="crece"><b>${esc(h.friendly_name || 'Llave de acceso')}</b><small>Activada el ${fecha(h.created_at)}${h.last_used_at ? ' · usada ' + fechaHora(h.last_used_at) : ''}</small></span>
      <button class="btn btn-chico btn-peligro" data-quitar-huella="${esc(h.id)}">Quitar</button></div>`).join('') : '<p class="ayuda">Aún no la has activado.</p>';
  s.querySelector('[data-activar-huella]').hidden = !(await E.db.auth.huellaDisponible());
  const chk = s.querySelector('[data-bloqueo]');
  s.querySelector('[data-bloqueo-fila]').hidden = !l.length;
  if (!l.length) pref(claveBloqueo(), false);
  chk.checked = !!l.length && pref(claveBloqueo()) === true;
  chk.onchange = async () => {
    if (chk.checked) { chk.checked = await activarHuella(); return pintarHuellas(m); } // comprueba que este dispositivo pueda usar la llave
    pref(claveBloqueo(), false);
    aviso('nodo ya no te pedirá la huella al abrir en este dispositivo');
  };
  s.querySelector('[data-activar-huella]').onclick = async () => { if (await activarHuella()) pintarHuellas(m); };
  s.querySelectorAll('[data-quitar-huella]').forEach((b) => (b.onclick = async () => {
    if (!(await confirmar('¿Quitar esta llave?', 'Con ella ya no podrás entrar con huella en ese dispositivo. Podrás activarla de nuevo.', 'Quitar'))) return;
    try { await E.db.auth.borrarHuella(b.dataset.quitarHuella); aviso('Llave quitada'); pintarHuellas(m); } catch (e) { aviso(e.message, 'error'); }
  }));
}

// Borradores y mensajes sin enviar que ESTA persona dejó en el equipo (PQRS y circulares institucionales); los vacíos no cuentan
function borradoresDe(uid) {
  const ks = [];
  const conAlgo = (v) => (Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? Object.values(v).some((x) => (typeof x === 'string' ? x.trim().length > 0 : conAlgo(x))) : false);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!uid || !(k.startsWith('complex_pqrs_') && k.endsWith('_' + uid)) && !(k.startsWith('complex_circular_') && k.includes('_' + uid + '_'))) continue;
      let v = null; try { v = JSON.parse(localStorage.getItem(k)); } catch {}
      ks.push({ k, algo: conAlgo(v) });
    }
  } catch {}
  return ks;
}
async function salir() {
  // Lo que esta persona dejó sin enviar en el equipo: se avisa antes; si sale, se borra (no queda para quien entre después; 3-nov-2026)
  const propios = borradoresDe(E.yo?.id);
  const n = propios.filter((x) => x.algo).length;
  if (n && !(await confirmar('¿Cerrar sesión?', `Tienes ${n === 1 ? 'un borrador o mensaje sin enviar' : n + ' borradores o mensajes sin enviar'} guardado en este equipo. Si cierras sesión se borra de aquí y no se envía.`, 'Cerrar sesión'))) return;
  for (const x of propios) try { localStorage.removeItem(x.k); } catch {}
  (await pant.mensajeria().catch(() => null))?.olvidarEnvios?.();
  (await pant.pqrs().catch(() => null))?.olvidarTodo?.();
  (await pant.album().catch(() => null))?.olvidar?.();
  (await pant.salas().catch(() => null))?.olvidar?.();
  (await pant.ser().catch(() => null))?.olvidar?.(); E.ser = null;
  (await import('./asistente.js').catch(() => null))?.apagar?.(); // la asistente se va con la sesión (su conversación no queda)
  dejarDeEscuchar?.();
  dejarDeEscuchar = null;
  dejarNotas?.(); dejarNotas = null; notasDe = null;
  await E.db.auth.signOut();
  E.sesion = null; E.colegio = null; E.yo = null;
  // que el siguiente usuario de este equipo no herede pestañas, hijos ni datos del anterior
  E._personasDe = null; E.personas = []; E.persona = null; E.base = null; E.perfiles = new Map(); E.colegios = []; E.membresias = [];
  olvidarFotos();
  pref('modo', null);
  location.hash = '';
  navegar();
}

// ---------------------------------------------------------------- Arranque
// Abrir la app sin internet en un equipo que todavía no tiene nada guardado (o le falta algo para armar la entrada): en vez de
// quedarse en la rueda de carga, lo dice y se abre sola cuando vuelva la conexión (Fabio, 15-nov-2026). Con lo guardado en el
// equipo esto no aparece: la app abre normal con la franja «Sin conexión a internet» en el Tablero.
async function arrancarSesionOSinRed() {
  try { await arrancarSesion(); }
  catch (e) {
    console.warn(e);
    if (navigator.onLine && !/conexión|fetch|network/i.test(e?.message || '')) throw e;
    const app = $('#app');
    delete app.dataset.armado;
    app.innerHTML = `
      <div class="entrada"><div class="entrada-caja">
        <div class="marca"><img class="logo-grande" src="img/logo-complex.svg" alt="nodo"></div>
        <p class="sin-red" role="status"><span aria-hidden="true">📡</span> <b>Sin conexión a internet.</b> <span>nodo se abre solo cuando vuelva la conexión.</span></p>
        <button class="btn btn-ancho" id="btn-reintentar-red">Reintentar</button>
      </div></div>`;
    const otraVez = () => { window.removeEventListener('online', otraVez); arrancarSesionOSinRed(); };
    window.addEventListener('online', otraVez);
    $('#btn-reintentar-red').onclick = otraVez;
  }
}

async function arrancarSesion() {
  E.sesion = await E.db.auth.session();
  if (!E.sesion) return navegar();
  if (!desbloqueada && (await pideHuella())) return pantallaBloqueo();
  desbloqueada = true;
  await cargarYo();
  const guardado = pref('colegio');
  if (E.colegios.some((c) => c.id === guardado)) await elegirColegio(guardado);
  else if (E.colegios.length === 1) await elegirColegio(E.colegios[0].id);
  else E.colegio = null;
  if (E.colegio) base().catch(() => {}); // los datos del colegio se piden ya, mientras se arma la pantalla
  escucharMensajes();
  navegar();
}

// Mensajes al instante: cuando le llega un mensaje a la persona, la bandeja y el contador se actualizan solos
let dejarDeEscuchar = null, dejarNotas = null, notasDe = null, notasT = null;
function escucharMensajes() {
  dejarDeEscuchar?.();
  dejarDeEscuchar = null;
  if (!E.sesion || !E.yo || E.db.modo !== 'real') return;
  // Llegadas (INSERT) y cambios de estado (leído o archivado en otro equipo, UPDATE). Un aviso repetido (reconexión) no se cuenta
  // dos veces; muchos seguidos se juntan en un solo repintado y un solo aviso (3-nov-2026, A07).
  const vistos = new Set();
  let nuevos = 0, juntar = null;
  dejarDeEscuchar = E.db.escuchar('mensaje_destinatarios', `perfil_id=eq.${E.yo.id}`, (p) => {
    const id = p.new?.mensaje_id;
    if (p.eventType === 'INSERT') {
      if (id && vistos.has(id)) return;
      if (id) { vistos.add(id); if (vistos.size > 500) vistos.delete(vistos.values().next().value); }
      nuevos++;
      medirLlegada(id);
    }
    clearTimeout(juntar);
    juntar = setTimeout(() => {
      E.db.olvidar();
      refrescarVista();
      if (nuevos) aviso(nuevos > 1 ? `📩 Te llegaron ${nuevos} mensajes nuevos` : '📩 Te llegó un mensaje nuevo');
      nuevos = 0;
    }, 400);
  });
  escucharNotas();
}
// Repinta solo las pantallas de lectura (bandeja, tablero, cartelera, enviados, un mensaje); en las demás solo los contadores,
// para no tocar lo que la persona está escribiendo (un borrador nunca se pierde por una actualización).
function refrescarVista() {
  if (/^#\/(bandeja|inicio|cartelera|enviados|mensaje\/[^?]+)?(\?|$)/.test(location.hash || '#/')) window.dispatchEvent(new Event('complex:datos-nuevos'));
  else window.dispatchEvent(new Event('complex:mensajes'));
}
// Medición (input 3-nov-2026 §6.4): instante en que llega cada entrega a este equipo (lo lee la prueba de latencia; no sale del equipo)
function medirLlegada(id) {
  if (!id) return;
  const l = (window.__complexLlegadas ||= []);
  l.push({ id, en: Date.now() });
  if (l.length > 200) l.shift();
}
// Al volver a la app o reconectarse: lo que pudo cambiar mientras tanto (mensajes que llegaron sin conexión, leídos en otro equipo,
// permisos quitados) se pide de nuevo, como máximo una vez cada 8 s (sin tormenta de consultas) y cada 5 min si sigue abierta.
let recuperadoEn = 0;
async function recuperar() {
  if (!E.sesion || !E.colegio || !desbloqueada || Date.now() - recuperadoEn < 8000) return;
  // Sin internet NO se borra lo guardado: es lo único que se puede mostrar (al volver la conexión, el evento «online» llama otra vez)
  if (!navigator.onLine) return;
  recuperadoEn = Date.now();
  E.db.olvidar?.();
  // primero los permisos (si cambiaron, no se repinta nada con los de antes); después lo que haya llegado
  let c = null;
  try { c = await refrescarMembresias(); } catch { /* sin conexión: se intenta en la próxima */ }
  if (!c) return refrescarVista();
  E.db.olvidar?.(); E.base = null; E._personasDe = null;
  if (c.sinColegio) { aviso('Ya no tienes acceso a ese colegio.', 'error'); return navegar(); }
  if (c.rolCambio) aviso('Tus permisos en el colegio cambiaron.');
  ir(c.rolCambio ? '#/inicio' : location.hash || '#/inicio');
}
window.addEventListener('online', recuperar);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') recuperar(); });
setInterval(() => { if (document.visibilityState === 'visible') recuperar(); }, 5 * 60000);

// Notas en tiempo real: cuando un docente pone o cambia una nota del colegio, la pantalla se actualiza sola
// (la RLS decide qué notas le llegan a cada quien: la familia solo las de sus hijos)
function escucharNotas() {
  const col = E.sesion && E.colegio && E.db.modo === 'real' ? E.colegio.id : null;
  if (col === notasDe) return;
  dejarNotas?.();
  dejarNotas = null;
  notasDe = col;
  if (!col) return;
  dejarNotas = E.db.escuchar('calificaciones', `colegio_id=eq.${col}`, () => {
    clearTimeout(notasT);
    // varias notas seguidas = un solo repintado
    notasT = setTimeout(() => { E.db.refrescar('calificaciones'); window.dispatchEvent(new Event('complex:datos-nuevos')); }, 600);
  });
}

async function arrancar() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  aplicarTema();
  activarTraduccion();
  vigilarBotones(); // iconos de los botones de toda la app, según su verbo (3-nov-2026, §17)
  // Si hay una versión nueva pendiente, el cambio de pantalla la toma (la pantalla de destino abre ya en la versión nueva)
  window.addEventListener('hashchange', () => { if (!actualizarAlNavegar()) navegar(); });
  try {
    // Quien quedó en el demo en un equipo donde el demo ya no se ofrece vuelve a la app real (30-nov-2026)
    if (pref('modo') === 'demo' && !demoPermitido()) pref('modo', 'real');
    E.db = pref('modo') === 'demo' ? (await cargarSemillaDemo(), crearDbDemo()) : await crearDbSupabase();
  } catch (e) {
    // Sin internet al abrir: se puede seguir con el demo
    console.warn(e);
    await cargarSemillaDemo();
    E.db = crearDbDemo();
  }
  E.db.auth.onChange(async (evento) => {
    const s = await E.db.auth.session();
    if (!!s !== !!E.sesion) await arrancarSesion();
    // Llegó desde el enlace de "Olvidé mi contraseña": pedir la contraseña nueva
    if (evento === 'PASSWORD_RECOVERY') cambiarClave(true);
  });
  await arrancarSesionOSinRed();
  if (new URLSearchParams(location.search).has('instalar') && !instalada()) {
    history.replaceState(null, '', location.pathname + location.hash);
    // El aviso de Chrome necesita un toque de la persona: se muestra un botón grande
    setTimeout(() => {
      const b = document.createElement('button');
      b.className = 'aviso ver aviso-version';
      b.textContent = '📲 Toca aquí para instalar nodo';
      b.onclick = () => { b.remove(); instalarApp(); };
      document.body.appendChild(b);
    }, 800);
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const habiaControlador = !!navigator.serviceWorker.controller;
    // updateViaCache 'none': el navegador nunca usa una copia vieja de sw.js
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!habiaControlador || sessionStorage.getItem('complex_version_objetivo') === APP_VERSION) return; // esta página ya es la nueva
      if (Date.now() - cargadaEn < 20000) return location.reload(); // recién abierta: aún no hay nada que perder
      actualizacionPendiente = true;
      avisoVersion();
    });
  }
  buscarVersion(true);
}

// ---------------------------------------------------------------- Versiones nuevas
// Al abrir la app, cada vez que vuelve al frente y, con la app abierta y a la vista, cada CADA_MIN minutos (la app instalada en el
// PC queda abierta todo el día: Fabio, 4-nov-2026, «siempre la app debe actualizarse automáticamente») se compara con version.txt
// del servidor. Si hay una nueva:
//  - recién abierta (primeros 20 s): se recarga sola, una vez por versión;
//  - en uso: se aplica SOLA, sin botón ni aviso (Fabio, 15-nov-2026: «no debería pedir dar click en el botón de actualizar»), en el
//    primer momento seguro, sin borrar lo que se está escribiendo: al cambiar de pantalla (lo de la pantalla anterior se descarta
//    igual que en cualquier navegación), tras INACTIVA_MIN minutos sin tocarla si no hay nada escrito, ni una ventana abierta, ni un
//    archivo subiendo, o al volver a la app (desde otra app o el inicio del celular) si en ese momento no hay nada a medias.
const cargadaEn = Date.now();
const CADA_MIN = 5, INACTIVA_MIN = 0.5;
let actualizacionPendiente = false;
let ocultaDesde = 0;
let versionNueva = '', ultimaActividad = Date.now(), revisadaEn = 0;
for (const ev of ['pointerdown', 'keydown', 'wheel', 'input', 'touchstart']) document.addEventListener(ev, () => { ultimaActividad = Date.now(); }, { capture: true, passive: true });
// ¿Se puede recargar sin perder nada? Sin ventana abierta, sin archivos subiendo, sin el cursor en un campo y sin texto escrito
// en un área de texto o en un editor (ahí puede haber algo sin enviar)
function seguroParaActualizar() {
  if (document.querySelector('.ventana, progress')) return false;
  const a = document.activeElement;
  if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return false;
  if ([...document.querySelectorAll('textarea')].some((t) => t.value.trim() && t.offsetParent !== null)) return false;
  return ![...document.querySelectorAll('[contenteditable="true"]')].some((e) => e.textContent.trim() && e.offsetParent !== null);
}
// Recarga a la versión nueva una sola vez por versión (si el navegador aún sirviera la vieja, no queda recargando sin fin)
function aplicarVersion() {
  const k = 'complex_recarga_' + (versionNueva || 'controlador');
  if (sessionStorage.getItem(k)) return false;
  sessionStorage.setItem(k, '1');
  if (versionNueva) sessionStorage.setItem('complex_version_objetivo', versionNueva);
  location.reload();
  return true;
}
// Al cambiar de pantalla (la persona tocó un enlace, el menú o Atrás): el momento natural para tomar la versión nueva. No si hay un
// archivo subiendo o un aviso a la vista (p. ej. «Circular enviada»: se deja leer y la toma después, cuando la app quede quieta)
function actualizarAlNavegar() { return actualizacionPendiente && !document.querySelector('progress, body > .avisos .aviso') && aplicarVersion(); }
setInterval(() => {
  if (document.visibilityState !== 'visible') return;
  if (Date.now() - revisadaEn >= CADA_MIN * 60000) buscarVersion(false);
  if (actualizacionPendiente && Date.now() - ultimaActividad >= INACTIVA_MIN * 60000 && seguroParaActualizar()) aplicarVersion();
}, 30000);
window.addEventListener('online', () => buscarVersion(false));
window.addEventListener('focus', () => { if (Date.now() - revisadaEn >= 60000) buscarVersion(false); }); // volver a la ventana del PC (sin minimizarla)

// Antes mostraba «Hay una versión nueva de nodo. Toca para actualizar.»; desde el 15-nov-2026 no se pide nada: la versión nueva
// queda pendiente y se aplica sola (arriba). (La clase .aviso-version la sigue usando el botón «Toca aquí para instalar nodo».)
function avisoVersion() {}

async function buscarVersion(puedeRecargar) {
  if (!/^\d{14}$/.test(APP_VERSION) || !navigator.onLine) return; // en desarrollo (dev) o sin internet, nada
  revisadaEn = Date.now();
  let v;
  try { v = (await (await fetch('version.txt', { cache: 'no-store' })).text()).trim(); } catch { return; }
  if (!/^\d{14}$/.test(v) || v <= APP_VERSION) return;
  versionNueva = v;
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => null);
  await reg?.update().catch(() => {});
  const k = 'complex_recarga_' + v;
  if (puedeRecargar && (Date.now() - cargadaEn < 20000 || seguroParaActualizar()) && !sessionStorage.getItem(k)) {
    sessionStorage.setItem(k, '1');
    sessionStorage.setItem('complex_version_objetivo', v);
    setTimeout(() => location.reload(), 1500); // un momento para que el service worker nuevo tome los archivos
    return;
  }
  actualizacionPendiente = true;
  avisoVersion();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { ocultaDesde = Date.now(); return; }
  const largo = !!ocultaDesde && Date.now() - ocultaDesde >= MIN_FUERA * 60000;
  ocultaDesde = 0;
  if (largo && actualizacionPendiente) return location.reload();
  // Volver a la app es el momento natural (como una app nativa): si hay versión nueva y nada a medias, se toma ya
  if (actualizacionPendiente && seguroParaActualizar() && aplicarVersion()) return;
  buscarVersion(largo || seguroParaActualizar());
});

// Exportar a Excel (CSV) las tablas de la pantalla actual, como "Exportar xls / csv" de Phidias.
// Los campos de edición se exportan con su valor; separador ";" y coma decimal (Excel en español).
function exportarPantalla() {
  const tablas = [...main().querySelectorAll('table')].filter((t) => t.offsetParent !== null && !t.closest('.fechas-importantes, details:not([open])'));
  if (!tablas.length) return aviso('Esta pantalla no tiene tablas para exportar.', 'error');
  const valor = (celda) => {
    const campo = celda.querySelector('input, select, textarea');
    let t = campo ? (campo.tagName === 'SELECT' ? campo.selectedOptions[0]?.text || '' : campo.value) : celda.innerText;
    t = t.replace(/\s+/g, ' ').trim();
    if (/^-?\d+\.\d+$/.test(t)) t = t.replace('.', ',');
    if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+([.,]\d+)?$/.test(t)) t = "'" + t; // que Excel no lo tome como fórmula
    return '"' + t.replace(/"/g, '""') + '"';
  };
  const lineas = [];
  for (const [i, t] of tablas.entries()) {
    if (i) lineas.push('');
    // Celdas combinadas (un criterio sobre varias actividades): ocupan sus columnas para que todo quede alineado en Excel
    const grilla = [];
    [...t.rows].forEach((tr, r) => {
      grilla[r] ??= [];
      let c = 0;
      for (const td of tr.cells) {
        while (grilla[r][c] !== undefined) c++;
        const cs = Math.max(1, td.colSpan || 1), rs = Math.max(1, td.rowSpan || 1), v = valor(td);
        for (let y = 0; y < rs; y++) for (let x = 0; x < cs; x++) (grilla[r + y] ??= [])[c + x] = y || x ? '""' : v;
        c += cs;
      }
    });
    for (const f of grilla) lineas.push(Array.from(f, (x) => x ?? '""').join(';'));
  }
  const titulo = (main().querySelector('h1')?.innerText || 'complex').replace(/[^\w\sáéíóúñÁÉÍÓÚÑ-]/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'complex';
  const url = URL.createObjectURL(new Blob(['\ufeff' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = `${titulo}.csv`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  aviso('Exportado a Excel (CSV)');
}

// Cambiar contraseña (Perfil) o crear una nueva al llegar desde el enlace de recuperación
export async function cambiarClave(desdeEnlace) {
  await ventana({
    titulo: desdeEnlace ? 'Crea tu contraseña nueva' : 'Cambiar contraseña',
    html: `<div class="form">
      ${desdeEnlace ? '<p class="ayuda">Entraste con el enlace de recuperación. Escribe tu contraseña nueva.</p>' : ''}
      ${campoClave('Contraseña nueva', 'name="clave1" autocomplete="new-password" minlength="8"')}
      ${campoClave('Repítela', 'name="clave2" autocomplete="new-password" minlength="8"')}
      <p class="ayuda">Mínimo 8 caracteres. Usa letras y números.</p></div>`,
    botones: [{ texto: 'Cancelar' }, { texto: 'Guardar', antes: async (caja) => {
      const a = caja.querySelector('[name=clave1]').value, b2 = caja.querySelector('[name=clave2]').value;
      if (a.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
      if (!/[A-Za-zÀ-ÿ]/.test(a) || !/\d/.test(a)) throw new Error('Usa letras y números.');
      if (a !== b2) throw new Error('Las dos contraseñas no coinciden.');
      await E.db.auth.updatePassword(a);
      aviso('Contraseña cambiada');
      return true;
    } }],
  });
}

window.complex = { E, ir }; // para depurar desde la consola
arrancar();
