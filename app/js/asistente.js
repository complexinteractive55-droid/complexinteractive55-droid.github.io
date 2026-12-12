// Asistente de nodo (Fabio, 10-dic-2026: «una IA que el mismo usuario le ponga el nombre… que te esté notificando constantemente
// los mensajes… tipo duet de ChatGPT donde se pueda llamar y se pueda hablar con ella como también escribir»).
// Decisiones de Fabio (10-dic): voz realista tipo ChatGPT; solo adultos (los estudiantes NO la tienen); solo LEE y AVISA (no envía,
// no cambia, no borra); avisa dentro de la app.
//
// Piezas:
//   · el orbe flotante (abajo a la derecha) con el nombre que la persona le puso; de él salen los avisos («Te escribió…»);
//   · el panel de chat (escribir, o dictar con el micrófono). La LLAMADA se quitó el 11-dic por decisión de Fabio («quitemos esa
//     implementación de llamada, solamente que se quede el audio»): queda el dictado y la voz de muestra.
// Cerebros:
//   · modo demo: uno LOCAL sin IA (reglas) y la voz del navegador, para ver la experiencia sin costo;
//   · modo real: la función `asistente` de Supabase. Texto = Claude Haiku 5.5 con las consultas de asistente_herramientas.js
//     (las corre ESTE equipo con la sesión de la persona). Las llaves de los proveedores nunca llegan al navegador.
import { E } from './estado.js';
import { esc, $ } from './ui.js';
import { enIngles } from './i18n.js';
import { DEFINICIONES, ejecutar, foto, ultimoMensaje } from './asistente_herramientas.js';

const ROLES_SI = ['admin', 'profesor', 'director_seccion', 'enfermeria', 'personal', 'acudiente'];
const VOCES = [['marin', 'Marin (cálida)'], ['cedar', 'Cedar (serena)'], ['coral', 'Coral (alegre)'], ['sage', 'Sage (tranquila)'], ['shimmer', 'Shimmer (suave)'], ['verse', 'Verse (expresiva)'], ['ash', 'Ash (grave)'], ['ballad', 'Ballad (narradora)']];
// La asistente habla español: con la app en inglés no aparece (todavía no tiene versión en inglés)
const disponible = () => !enIngles && !!(E.sesion || E.db?.modo === 'demo') && E.yo && E.colegio && ROLES_SI.includes(E.rol) && $('#menu');
const real = () => E.db?.modo === 'real';

// ---------------------------------------------------------------- Preferencias (por persona, en este equipo)
const claveP = () => `nodo.ia.${E.yo?.id}`;
function prefs() { try { return JSON.parse(localStorage.getItem(claveP()) || 'null') || {}; } catch { return {}; } }
function guardarPrefs(p) { try { localStorage.setItem(claveP(), JSON.stringify({ ...prefs(), ...p })); } catch {} }
const nombreIA = () => prefs().nombre || '';
// Cómo llama a la persona (Fabio, 10-dic: «tiene que decir el nombre del usuario: hola Fabio, ¿cómo estás?»). Por defecto el primer
// nombre del perfil; si el perfil no tiene un nombre de persona (ej. «#1 Administrador»), la persona lo escribe en los ajustes.
const NO_NOMBRE = /^(#|administrador|admin|rector|rectoria|gerencia|profe|profesor|docente|usuario|prueba|claude)/i;
function nombrePerfil() {
  const n = String(E.yo?.nombres || '').trim().split(/\s+/).find((x) => x && !NO_NOMBRE.test(x)) || '';
  return n && !NO_NOMBRE.test(String(E.yo?.nombres || '').trim()) ? n : '';
}
const miNombre = () => prefs().llamarme || nombrePerfil();
const hola = () => (miNombre() ? `Hola, ${miNombre()}` : 'Hola');
// Saludos VARIADOS (Fabio, 11-dic: «no realmente siempre escribes hola, ¿cómo estás?»): según la hora y al azar, siempre con su nombre.
const alAzar = (xs) => xs[Math.floor(Math.random() * xs.length)];
const horaBogota = () => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', hour: 'numeric', hour12: false }).format(new Date())) % 24;
function saludo() {
  const h = horaBogota(), n = miNombre(), a = n ? `, ${n}` : '';
  const momento = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  return alAzar([`${momento}${a}.`, `¡Hola${a}!`, `${momento}${a}, qué gusto verte.`, `¡Qué más${a}!`, `Hola${a}, aquí estoy.`,
    h < 12 ? `¡Buen día${a}!` : h < 19 ? `${momento}${a}, ¿cómo va la tarde?` : `${momento}${a}, ¿cómo te fue hoy?`]);
}
const ofrecer = () => alAzar(['¿En qué te ayudo?', '¿Qué quieres revisar?', '¿Qué necesitas?', 'Dime qué necesitas.', '¿Por dónde empezamos?']);
const inicial = () => (nombreIA() || '✦').trim().slice(0, 1).toUpperCase();

// ---------------------------------------------------------------- Estilos
function estilos() {
  if ($('#ia-estilos')) return;
  const s = document.createElement('style');
  s.id = 'ia-estilos';
  s.textContent = `
  .ia-orbe { position: fixed; right: max(18px, env(safe-area-inset-right)); bottom: max(18px, env(safe-area-inset-bottom)); z-index: 60; width: 62px; height: 62px;
    border: 0; border-radius: 50%; padding: 0; cursor: pointer; background: transparent; filter: drop-shadow(0 8px 22px rgba(60, 40, 180, .38)); transition: transform .25s; }
  .ia-orbe:hover { transform: scale(1.06); } .ia-orbe:active { transform: scale(.96); }
  .ia-orbe:focus-visible { outline: 3px solid var(--primario); outline-offset: 4px; }
  .ia-esfera { position: absolute; inset: 0; border-radius: 50%; overflow: hidden; isolation: isolate;
    background: radial-gradient(circle at 32% 28%, #fff9 0 8%, transparent 32%), conic-gradient(from var(--ia-g, 0deg), #6d5dfc, #3fb5ff, #48e3c2, #b06bff, #ff7ac6, #6d5dfc);
    animation: ia-gira 9s linear infinite; }
  .ia-esfera::after { content: ''; position: absolute; inset: 14%; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #ffffff55, transparent 60%); filter: blur(6px); }
  .ia-inicial { position: absolute; inset: 0; display: grid; place-items: center; color: #fff; font: 700 24px/1 system-ui, sans-serif; text-shadow: 0 1px 6px #0006; }
  .ia-orbe .ia-punto { position: absolute; top: 2px; right: 2px; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 10px; background: #ff4d6d; color: #fff;
    font: 700 12px/20px system-ui; border: 2px solid var(--superficie); }
  .ia-orbe.con-aviso .ia-esfera { animation: ia-gira 3s linear infinite, ia-late 1.6s ease-in-out infinite; }
  @property --ia-g { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
  @keyframes ia-gira { to { --ia-g: 360deg; } }
  @keyframes ia-late { 50% { transform: scale(1.08); } }
  .ia-burbuja { position: fixed; right: max(18px, env(safe-area-inset-right)); bottom: calc(max(18px, env(safe-area-inset-bottom)) + 76px); z-index: 61; width: min(340px, calc(100vw - 36px));
    background: var(--superficie); color: var(--texto); border: 1px solid var(--borde); border-radius: 18px 18px 6px 18px; box-shadow: 0 14px 40px rgba(20, 20, 60, .25);
    padding: 14px 14px 12px; animation: ia-entra .35s cubic-bezier(.2, .9, .3, 1.2); }
  .ia-burbuja b.ia-quien { display: block; font-size: 13px; color: var(--primario); margin-bottom: 4px; }
  .ia-burbuja p { margin: 0 0 10px; line-height: 1.4; }
  .ia-burbuja .ia-acciones { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }
  @keyframes ia-entra { from { opacity: 0; transform: translateY(12px) scale(.96); } }
  .ia-panel { position: fixed; z-index: 62; right: max(18px, env(safe-area-inset-right)); bottom: max(18px, env(safe-area-inset-bottom)); width: min(420px, calc(100vw - 36px));
    height: min(640px, calc(100dvh - 36px)); display: flex; flex-direction: column; background: var(--superficie); color: var(--texto); border: 1px solid var(--borde);
    border-radius: 22px; box-shadow: 0 24px 70px rgba(15, 15, 50, .35); overflow: hidden; animation: ia-entra .3s ease; }
  @media (max-width: 560px) { .ia-panel { inset: 0; width: auto; height: 100dvh; border-radius: 0; border: 0; } }
  .ia-cab { display: flex; align-items: center; gap: 12px; padding: 12px 12px 12px 16px; border-bottom: 1px solid var(--borde);
    background: linear-gradient(135deg, color-mix(in srgb, #6d5dfc 14%, var(--superficie)), color-mix(in srgb, #48e3c2 10%, var(--superficie))); }
  .ia-cab .ia-mini { position: relative; width: 40px; height: 40px; flex: none; }
  .ia-cab .ia-mini .ia-inicial { font-size: 17px; }
  .ia-cab .crece { flex: 1; min-width: 0; } .ia-cab b { display: block; font-size: 17px; } .ia-cab small { display: block; color: var(--texto-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ia-cab .btn-icono { min-width: 44px; min-height: 44px; }
  .ia-chat { flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 16px; display: flex; flex-direction: column; gap: 10px; scroll-behavior: smooth; }
  .ia-msg { max-width: 86%; padding: 10px 14px; border-radius: 18px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; animation: ia-entra .25s ease; }
  .ia-msg.yo { align-self: flex-end; background: var(--primario); color: var(--primario-texto); border-bottom-right-radius: 6px; }
  .ia-msg.ella { align-self: flex-start; background: var(--superficie-2, #eef1f7); border-bottom-left-radius: 6px; }
  .ia-msg.nota { align-self: center; background: none; color: var(--texto-2); font-size: 13px; padding: 2px 8px; text-align: center; }
  .ia-msg.pensando { display: inline-flex; gap: 5px; align-items: center; }
  .ia-msg.pensando i { width: 7px; height: 7px; border-radius: 50%; background: var(--texto-2); animation: ia-salta 1s infinite; }
  .ia-msg.pensando i:nth-child(2) { animation-delay: .15s; } .ia-msg.pensando i:nth-child(3) { animation-delay: .3s; }
  @keyframes ia-salta { 50% { transform: translateY(-5px); opacity: .5; } }
  .ia-sugeridas { display: flex; gap: 8px; flex-wrap: wrap; padding: 0 16px 10px; }
  .ia-sugeridas button { border: 1px solid var(--borde); background: var(--superficie); color: var(--texto); border-radius: 999px; padding: 8px 12px; min-height: 38px; cursor: pointer; font-size: 14px; }
  .ia-sugeridas button:hover { border-color: var(--primario); }
  .ia-escribir { display: flex; gap: 8px; align-items: flex-end; padding: 10px 12px max(12px, env(safe-area-inset-bottom)); border-top: 1px solid var(--borde); }
  .ia-escribir textarea { flex: 1; resize: none; min-height: 44px; max-height: 140px; border-radius: 22px; padding: 11px 16px; border: 1px solid var(--borde); background: var(--fondo); color: var(--texto); font: inherit; }
  .ia-escribir .btn-icono { min-width: 44px; min-height: 44px; border-radius: 50%; }
  .ia-escribir .ia-enviar { background: var(--primario); color: var(--primario-texto); }
  .ia-escribir .ia-dictar.activo { background: #ff4d6d; color: #fff; animation: ia-late 1.2s infinite; }
  .ia-config { padding: 20px; display: grid; gap: 14px; overflow-y: auto; overscroll-behavior: contain; }
  .ia-escribir textarea { overscroll-behavior: contain; }
  html.ia-bloqueo, html.ia-bloqueo body { overflow: hidden; overscroll-behavior: none; }
  .ia-config h2 { margin: 0; font-size: 21px; } .ia-config .ayuda { margin: 0; }
  .ia-config .ia-grande { position: relative; width: 96px; height: 96px; justify-self: center; filter: drop-shadow(0 10px 26px rgba(80, 60, 200, .4)); }
  .ia-config .ia-grande .ia-inicial { font-size: 40px; }
  .ia-config label { display: grid; gap: 6px; font-weight: 600; } .ia-voz { display: flex; gap: 8px; } .ia-voz select { flex: 1; min-width: 0; } .ia-oir { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; } .ia-oir svg { width: 18px; height: 18px; } .ia-config input[type=text], .ia-config select { min-height: 44px; }
  .ia-config .ia-check { display: flex; gap: 10px; align-items: center; font-weight: 500; }
  .ia-config .ia-check input { width: 22px; height: 22px; }
  .ia-registro summary { cursor: pointer; color: var(--texto-2); font-size: 14px; } .ia-registro pre { margin: 8px 0 0; font-size: 12px; white-space: pre-wrap; max-height: 220px; overflow: auto; color: var(--texto-2); }
  @keyframes ia-aparece { from { opacity: 0; } }
  @keyframes ia-respira { 50% { transform: scale(1.12); opacity: .6; } }
  @media (prefers-reduced-motion: reduce) { .ia-esfera, .ia-halo, .ia-burbuja, .ia-panel, .ia-msg { animation: none !important; } }
  html.menu-bloqueo .ia-orbe, html.menu-bloqueo .ia-burbuja { display: none; }
  html.ia-escribiendo .ia-orbe, html.ia-escribiendo .ia-burbuja { display: none; }
  .ia-burbuja { pointer-events: none; } .ia-burbuja button { pointer-events: auto; } /* deslizar o tocar sobre el globo llega a lo de abajo */
  body:has(#ia-orbe:not([hidden])) #principal { padding-bottom: 96px; }`;
  document.head.appendChild(s);
}
const SVG = {
  altavoz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  enviar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10 14"/><path d="M21 3l-7 18-4-7-7-4z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  tuerca: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
};
const esfera = () => `<span class="ia-esfera" aria-hidden="true"></span><span class="ia-inicial" aria-hidden="true">${esc(inicial())}</span>`;

// ---------------------------------------------------------------- Montaje (lo llama app.js cada vez que pinta el armazón)
let montadoPara = '', vigilante = null, ultimo = null;
export function actualizar() {
  estilos();
  const para = disponible() ? `${E.yo.id}|${E.colegio.id}|${E.rol}` : '';
  if (para === montadoPara) return;
  apagar();
  montadoPara = para;
  if (!para) return;
  const b = document.createElement('button');
  b.className = 'ia-orbe'; b.id = 'ia-orbe'; b.type = 'button';
  document.body.appendChild(b);
  pintarOrbe();
  b.onclick = () => abrirPanel();
  ultimo = null;
  revisar('inicio');
  vigilante = setInterval(() => { if (document.visibilityState === 'visible') revisar('reloj'); }, 60000);
}
export function apagar() {
  clearInterval(vigilante); vigilante = null;
  clearTimeout(avisar.espera);
  $('#ia-panel')?.ajusteTeclado?.(); $('#ia-orbe')?.remove(); $('#ia-burbuja')?.remove(); $('#ia-panel')?.remove(); fijarFondo(false);
  historial = []; conversacion = []; montadoPara = '';
}
function pintarOrbe(n = pendientesAviso) {
  const b = $('#ia-orbe');
  if (!b) return;
  const nom = nombreIA() || 'tu asistente';
  b.innerHTML = esfera() + (n ? `<span class="ia-punto">${n > 9 ? '9+' : n}</span>` : '');
  b.classList.toggle('con-aviso', !!n);
  b.setAttribute('aria-label', `Hablar con ${nom}` + (n ? ` (${n} avisos nuevos)` : ''));
  b.title = `Hablar con ${nom}`;
}
// No estorbar: mientras la persona trabaja (toca, escribe, se desplaza) el globo de aviso espera; si ya está a la vista, se va al
// primer toque fuera de él (el aviso queda en el contador del orbe). Mientras escribe en un campo, el orbe se esconde para no
// tapar botones como «Enviar» (pruebas 11-dic: el orbe y el globo tapaban botones del celular).
let ultimaActividad = 0;
const activo = () => { ultimaActividad = Date.now(); };
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((ev) => document.addEventListener(ev, (e) => {
  activo();
  const g = $('#ia-burbuja');
  if (g && ev !== 'keydown' && !g.contains(e.target) && !e.target.closest?.('#ia-orbe')) g.remove();
}, { capture: true, passive: true }));
const esCampo = (el) => el && !el.closest?.('#ia-panel') && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
document.addEventListener('focusin', (e) => { if (esCampo(e.target)) { document.documentElement.classList.add('ia-escribiendo'); $('#ia-burbuja')?.remove(); } });
document.addEventListener('focusout', () => setTimeout(() => { if (!esCampo(document.activeElement)) document.documentElement.classList.remove('ia-escribiendo'); }, 150));
['complex:mensajes', 'complex:datos-nuevos', 'complex:pqrs'].forEach((ev) => window.addEventListener(ev, () => { if (montadoPara) setTimeout(() => revisar('evento'), 800); }));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && montadoPara) revisar('volver'); });
window.addEventListener('hashchange', () => setTimeout(actualizar, 0)); // salir, cambiar de colegio o de rol

// ---------------------------------------------------------------- Avisos (sin IA: los contadores del menú)
let pendientesAviso = 0, revisando = false;
async function revisar(motivo) {
  if (revisando || !montadoPara) return;
  revisando = true;
  const para = montadoPara;
  try {
    const f = await foto();
    if (para !== montadoPara) return;
    const antes = ultimo;
    ultimo = f;
    if (!antes) { saludoDelDia(f); return; }
    const nuevosMsg = f.idsMensajes.filter((id) => !antes.idsMensajes.includes(id));
    const nuevasCirc = f.idsCirculares.filter((id) => !antes.idsCirculares.includes(id));
    const masPqrs = f.pqrs > antes.pqrs ? f.pqrs - antes.pqrs : 0;
    if (nuevosMsg.length) {
      const u = await ultimoMensaje(nuevosMsg);
      avisar(nuevosMsg.length > 1 ? `Te llegaron ${nuevosMsg.length} mensajes nuevos. El último es de ${u?.de || 'alguien'}: «${u?.asunto || ''}».` : `${u?.de || 'Alguien'} te escribió: «${u?.asunto || ''}».`,
        [['Léemelo', () => preguntar(nuevosMsg.length > 1 ? 'Léeme mis mensajes nuevos' : 'Léeme el mensaje nuevo')], ['Luego', null]], nuevosMsg.length);
    } else if (nuevasCirc.length) {
      avisar(nuevasCirc.length > 1 ? `Llegaron ${nuevasCirc.length} circulares nuevas.` : 'Llegó una circular nueva.', [['Cuéntame', () => preguntar('¿Qué dice la circular nueva?')], ['Luego', null]], nuevasCirc.length);
    } else if (masPqrs) {
      avisar(masPqrs > 1 ? `Tienes ${masPqrs} PQRS nuevas por revisar.` : 'Tienes una PQRS nueva por revisar.', [['¿Cuál?', () => preguntar('¿Qué PQRS tengo pendientes?')], ['Luego', null]], masPqrs);
    }
    void motivo;
  } catch { /* sin red: se intenta en el próximo minuto */ }
  finally { revisando = false; }
}
function saludoDelDia(f) {
  const hoy = new Date().toISOString().slice(0, 10);
  const p = prefs();
  if (p.saludo === hoy) return;
      const partes = [f.mensajes && `${f.mensajes} ${f.mensajes === 1 ? 'mensaje sin leer' : 'mensajes sin leer'}`, f.pqrs && `${f.pqrs} PQRS pendiente${f.pqrs === 1 ? '' : 's'}`,
    f.circulares && `${f.circulares} circular${f.circulares === 1 ? '' : 'es'} sin leer`].filter(Boolean);
  const quien = nombreIA() ? '' : 'Soy tu asistente de nodo. ';
  setTimeout(() => {
    if (!montadoPara) return;
    guardarPrefs({ saludo: hoy });
    avisar(`${saludo()} ${quien}${partes.length ? 'Tienes ' + partes.join(', ').replace(/, ([^,]*)$/, ' y $1') + '.' : 'No tienes nada pendiente por ahora.'} ¿Te cuento qué hay hoy?`,
      [['Cuéntame', () => preguntar('¿Qué tengo hoy?')], [nombreIA() ? 'Luego' : 'Ponerle nombre', nombreIA() ? null : () => abrirPanel()]], partes.length ? 1 : 0);
  }, 1500);
}
function avisar(texto, acciones = [], cuenta = 1, yaContado = false) {
  $('#ia-burbuja')?.remove();
  if ($('#ia-panel')) { if ($('#ia-panel')) nota(texto); return; }
  if (!yaContado) { pendientesAviso += cuenta; pintarOrbe(); }
  // El globo sale cuando la persona lleva 4 s sin tocar ni escribir (el contador del orbe ya avisa al instante)
  const quieto = Date.now() - ultimaActividad;
  if (quieto < 4000 || document.documentElement.classList.contains('ia-escribiendo')) {
    clearTimeout(avisar.espera);
    avisar.espera = setTimeout(() => { if (montadoPara && $('#ia-orbe')) avisar(texto, acciones, cuenta, true); }, Math.max(1000, 4000 - quieto));
    return;
  }
  const d = document.createElement('div');
  d.className = 'ia-burbuja'; d.id = 'ia-burbuja'; d.setAttribute('role', 'status');
  d.innerHTML = `<b class="ia-quien">${esc(nombreIA() || 'Asistente de nodo')}</b><p>${esc(texto)}</p><div class="ia-acciones">${acciones.map(([t], i) => `<button class="btn btn-chico ${i === 0 ? 'btn-primario' : ''}" data-i="${i}">${esc(t)}</button>`).join('')}</div>`;
  d.onclick = (e) => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    d.remove(); pendientesAviso = 0; pintarOrbe();
    acciones[Number(b.dataset.i)][1]?.();
  };
  document.body.appendChild(d);
  if (prefs().hablarAvisos) hablarNavegador(texto);
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => d.remove(), 15000);
}

// ---------------------------------------------------------------- Panel de chat
// Con el chat abierto en el celular, la página de atrás queda QUIETA (Fabio, 11-dic: «cuando se hace scroll hacia abajo pareciera que
// se estuviera moviendo la ventana del fondo»). Safari del iPhone no respeta overflow:hidden en el body: se fija el body en su sitio
// (position:fixed con el desplazamiento guardado) y al cerrar vuelve exactamente a donde estaba. Además se cancela cualquier
// deslizamiento que no caiga sobre algo que de verdad se desplaza (encabezado, sugerencias, caja de escribir corta).
let fondoY = null;
function fijarFondo(si) {
  const b = document.body, h = document.documentElement;
  if (si && fondoY === null && innerWidth <= 560) {
    fondoY = scrollY;
    Object.assign(b.style, { position: 'fixed', top: `-${fondoY}px`, left: '0', right: '0', width: '100%' });
    h.classList.add('ia-bloqueo');
  } else if (!si && fondoY !== null) {
    const y = fondoY; fondoY = null;
    Object.assign(b.style, { position: '', top: '', left: '', right: '', width: '' });
    h.classList.remove('ia-bloqueo');
    scrollTo(0, y);
  }
}
const sePuedeMover = (el) => { for (; el && el.id !== 'ia-panel'; el = el.parentElement) if (el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) return true; return false; };
document.addEventListener('touchmove', (e) => {
  if (fondoY === null || e.touches.length > 1) return;
  if (!e.target.closest?.('#ia-panel') || !sePuedeMover(e.target)) e.preventDefault();
}, { passive: false });

let historial = []; // [{ quien: 'yo'|'ella', texto }]
function abrirPanel(conPregunta) {
  $('#ia-burbuja')?.remove(); pendientesAviso = 0; pintarOrbe();
  if (!nombreIA()) return configurar(conPregunta);
  let p = $('#ia-panel');
  if (!p) {
    p = document.createElement('section');
    p.className = 'ia-panel'; p.id = 'ia-panel'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', `Chat con ${nombreIA()}`);
    document.body.appendChild(p);
    $('#ia-orbe').hidden = true;
  }
  fijarFondo(true);
  p.innerHTML = `
    <header class="ia-cab"><span class="ia-mini">${esfera()}</span><span class="crece"><b>${esc(nombreIA())}</b><small>${real() ? 'Tu asistente de nodo' : 'Modo demo'}</small></span>
      <button class="btn-icono" data-config aria-label="Ajustes de la asistente" title="Ajustes">${SVG.tuerca}</button>
      <button class="btn-icono" data-cerrar aria-label="Cerrar" title="Cerrar">${SVG.x}</button></header>
    <div class="ia-chat" aria-live="polite"></div>
    <div class="ia-sugeridas">${sugerencias().map((s) => `<button type="button">${esc(s)}</button>`).join('')}</div>
    <form class="ia-escribir"><textarea rows="1" placeholder="Escríbele a ${esc(nombreIA())}…" aria-label="Mensaje para ${esc(nombreIA())}" enterkeyhint="send"></textarea>
      ${dictadoPosible() ? `<button type="button" class="btn-icono ia-dictar" aria-label="Dictar" title="Dictar">${SVG.mic}</button>` : ''}
      <button class="btn-icono ia-enviar" aria-label="Enviar" title="Enviar">${SVG.enviar}</button></form>`;
  const chat = p.querySelector('.ia-chat'), ta = p.querySelector('textarea');
  if (!historial.length) {
    const yaSeConocen = prefs().presentada; // la presentación larga (qué sabe hacer) solo la primera vez
    historial.push({ quien: 'ella', texto: yaSeConocen ? `${saludo()} ${ofrecer()}` : `${saludo()} Soy ${nombreIA()}. Puedo leerte tus mensajes, contarte qué tienes hoy, tus PQRS, circulares y eventos. Solo leo y te aviso: no envío ni cambio nada. ${ofrecer()}` });
    if (!yaSeConocen) guardarPrefs({ presentada: 1 });
  }
  chat.innerHTML = historial.map(burbuja).join('');
  chat.scrollTop = chat.scrollHeight;
  p.querySelector('[data-cerrar]').onclick = cerrarPanel;
  p.querySelector('[data-config]').onclick = () => configurar();
  // Sugerencias: en el celular se responden al SOLTAR el dedo. En iPhone, si el teclado estaba abierto, el primer toque solo cierra el
  // teclado y el «click» nunca llega (11-dic, video de Fabio: tocó «Léeme mis mensajes nuevos» y no pasó nada en 6 minutos).
  const sug = p.querySelector('.ia-sugeridas');
  let porToque = 0;
  sug.addEventListener('pointerup', (e) => { const b = e.target.closest('button'); if (!b || e.pointerType === 'mouse') return; porToque = Date.now(); ta.blur(); preguntar(b.textContent); });
  sug.onclick = (e) => { if (Date.now() - porToque < 1000) return; const b = e.target.closest('button'); if (b) preguntar(b.textContent); };
  let enviando = false;
  p.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    if (enviando) return; enviando = true;
    try {
      if (dictando) await terminarDictado(); // primero el texto completo del dictado
      else if (matchMedia('(pointer: coarse)').matches && document.activeElement === ta) { ta.blur(); await textoQuieto(ta); }
      const t = ta.value.trim(); if (t) { ta.value = ''; ta.style.height = ''; preguntar(t); }
    } finally { enviando = false; }
  };
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); p.querySelector('form').requestSubmit(); } });
  ta.addEventListener('input', () => { ta.style.height = ''; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; });
  const mic = p.querySelector('.ia-dictar');
  if (mic) { mic.addEventListener('touchstart', () => anotarDictado('dedo en el micrófono'), { passive: true }); alSoltar(mic, () => dictar(mic, ta)); }
  p.onkeydown = (e) => { if (e.key === 'Escape') cerrarPanel(); };
  // iPhone: el teclado NO achica la pantalla, tapa la parte de abajo (la caja de escribir quedaba oculta y el encabezado se iba
  // hacia arriba). En el celular el panel se ajusta al área que de verdad se ve (visualViewport).
  const vv = window.visualViewport;
  if (vv && !p.ajusteTeclado) {
    // Solo cuando cambia el alto (se abre o se cierra el teclado) se baja el chat, y solo si la persona ya estaba abajo: antes se
    // bajaba también en cada «scroll» del visor y el chat saltaba al final mientras la persona leía hacia arriba (11-dic).
    let altoAntes = 0;
    const ajustar = () => {
      if (!document.body.contains(p)) return;
      if (innerWidth > 560) { p.style.top = p.style.height = p.style.bottom = ''; return; }
      const c = p.querySelector('.ia-chat');
      const abajo = c && c.scrollHeight - c.scrollTop - c.clientHeight < 60;
      p.style.top = Math.max(0, vv.offsetTop) + 'px'; p.style.bottom = 'auto'; p.style.height = vv.height + 'px';
      if (Math.abs(vv.height - altoAntes) > 1) { if (abajo && c) c.scrollTop = c.scrollHeight; altoAntes = vv.height; }
    };
    vv.addEventListener('resize', ajustar); vv.addEventListener('scroll', ajustar);
    p.ajusteTeclado = () => { vv.removeEventListener('resize', ajustar); vv.removeEventListener('scroll', ajustar); };
    ajustar();
  }
  if (conPregunta) preguntar(conPregunta); else if (!matchMedia('(pointer: coarse)').matches) ta.focus(); // en el celular no se abre el teclado solo: tapaba las sugerencias
}
// iPhone: a veces el botón se marca bajo el dedo pero el «click» nunca llega (video de Fabio, 12-dic: el segundo toque al micrófono
// no hizo nada, ni rojo ni aviso). El botón responde al SOLTAR el dedo encima (touchend, que Safari sí cuenta como toque de la
// persona para abrir el micrófono); el click queda para mouse y teclado, y no repite si el dedo ya respondió.
function alSoltar(el, accion) {
  let ini = null, porDedo = 0;
  el.addEventListener('touchstart', (e) => { const t = e.touches[0]; ini = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
  el.addEventListener('touchcancel', () => { ini = null; }, { passive: true });
  el.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0], i = ini; ini = null;
    if (!i || !t || e.touches.length) return;
    const encima = el.contains(document.elementFromPoint(t.clientX, t.clientY)) || Math.hypot(t.clientX - i.x, t.clientY - i.y) < 12;
    if (!encima) return; // deslizó el dedo fuera del botón: no cuenta (como un botón normal)
    e.preventDefault(); porDedo = Date.now(); accion();
  });
  el.addEventListener('click', (e) => { // el click que el mismo dedo produce después no repite; el de mouse o teclado sí cuenta
    if (Date.now() - porDedo < 800 && e.pointerType !== 'mouse' && e.detail !== 0) { e.preventDefault(); return; }
    accion();
  });
}
function cerrarPanel() { dictando?.abortar(); $('#ia-panel')?.ajusteTeclado?.(); $('#ia-panel')?.remove(); fijarFondo(false); const o = $('#ia-orbe'); if (o) { o.hidden = false; o.focus(); } }
// La IA a veces responde con **negrita**: se muestra como negrita (el texto ya va escapado, así que no entra HTML ajeno)
const conFormato = (t) => esc(t).replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>').replace(/(^|\n)#{1,4} +/g, '$1');
const burbuja = (m) => `<div class="ia-msg ${m.quien}">${m.quien === 'ella' ? conFormato(m.texto) : esc(m.texto)}</div>`;
function nota(texto) { historial.push({ quien: 'nota', texto }); const c = $('#ia-panel .ia-chat'); if (c) { c.insertAdjacentHTML('beforeend', burbuja({ quien: 'nota', texto })); c.scrollTop = c.scrollHeight; } }
function sugerencias() {
  const s = ['¿Qué tengo hoy?', 'Léeme mis mensajes nuevos', '¿Hay PQRS pendientes?', '¿Qué eventos vienen?'];
  if (E.rol === 'acudiente') s.splice(2, 1, '¿Cómo van mis hijos?');
  return s;
}

function configurar(luego) {
  let p = $('#ia-panel');
  if (!p) { p = document.createElement('section'); p.className = 'ia-panel'; p.id = 'ia-panel'; p.setAttribute('role', 'dialog'); document.body.appendChild(p); $('#ia-orbe').hidden = true; }
  fijarFondo(true);
  const pr = prefs(), nuevo = !pr.nombre;
  p.setAttribute('aria-label', 'Ajustes de la asistente');
  p.innerHTML = `<header class="ia-cab"><span class="crece"><b>${nuevo ? 'Tu asistente' : 'Ajustes de ' + esc(pr.nombre)}</b><small>Solo tú la ves</small></span>
      <button class="btn-icono" data-cerrar aria-label="Cerrar" title="Cerrar">${SVG.x}</button></header>
    <form class="ia-config">
      <span class="ia-grande">${esfera()}</span>
      <h2>${nuevo ? '¿Cómo quieres llamarla?' : 'Su nombre y su voz'}</h2>
      <p class="ayuda">Te avisa de tus mensajes, circulares y PQRS, te cuenta qué tienes hoy y puedes dictarle con el micrófono. Solo lee y avisa: nunca envía, cambia ni borra nada.</p>
      <label>Nombre<input type="text" name="nombre" maxlength="20" required autocomplete="off" placeholder="Ej.: Luna, Nova, Sofi…" value="${esc(pr.nombre || '')}"></label>
      <label>¿Cómo te llamo?<input type="text" name="llamarme" maxlength="30" autocomplete="off" placeholder="Tu nombre" value="${esc(pr.llamarme || nombrePerfil())}"></label>
      <label>Voz<span class="ia-voz"><select name="voz">${VOCES.map(([v, t]) => `<option value="${v}" ${(pr.voz || 'marin') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <button type="button" class="btn ia-oir" data-oir title="Escuchar esta voz">${SVG.altavoz}<span>Escuchar</span></button></span></label>
      <label class="ia-check"><input type="checkbox" name="hablarAvisos" ${pr.hablarAvisos ? 'checked' : ''}> Leerme los avisos en voz alta</label>
      <button class="btn btn-primario btn-ancho">${nuevo ? 'Empezar' : 'Guardar'}</button>
      ${dictadoPosible() && registroDictado().length ? `<details class="ia-registro"><summary>Registro del dictado</summary><pre>${esc(registroDictado().slice(-40).join('\n'))}</pre></details>` : ''}
    </form>`;
  const sel = p.querySelector('select[name=voz]'), oir = p.querySelector('[data-oir]');
  sel.addEventListener('change', () => oirVoz(sel.value, oir)); // al elegir una voz, la saluda: «Hola, …, esta es mi voz»
  oir.onclick = () => oirVoz(sel.value, oir);
  const inp = p.querySelector('input[name=nombre]');
  inp.addEventListener('input', () => { p.querySelector('.ia-grande .ia-inicial').textContent = (inp.value.trim() || '✦').slice(0, 1).toUpperCase(); });
  p.querySelector('[data-cerrar]').onclick = () => (nombreIA() ? abrirPanel() : cerrarPanel());
  p.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const nom = String(f.get('nombre') || '').trim().replace(/\s+/g, ' ').slice(0, 20);
    if (!nom) return;
    const cambio = nom !== pr.nombre;
    guardarPrefs({ nombre: nom, llamarme: String(f.get('llamarme') || '').trim().replace(/\s+/g, ' ').slice(0, 30), voz: String(f.get('voz') || 'marin'), hablarAvisos: f.get('hablarAvisos') === 'on' });
    if (cambio) { historial = []; conversacion = []; }
    pintarOrbe();
    abrirPanel(luego);
  };
  setTimeout(() => inp.focus(), 50);
}

// ---------------------------------------------------------------- Preguntar (texto)
let ocupado = false;
async function preguntar(texto) {
  if (!$('#ia-panel') || !nombreIA()) return abrirPanel(texto);
  if (ocupado) return;
  ocupado = true;
  const chat = $('#ia-panel .ia-chat');
  historial.push({ quien: 'yo', texto });
  chat.insertAdjacentHTML('beforeend', burbuja({ quien: 'yo', texto }) + '<div class="ia-msg ella pensando" aria-label="Pensando"><i></i><i></i><i></i></div>');
  chat.scrollTop = chat.scrollHeight;
  let resp;
  try { resp = await Promise.race([real() ? cerebroReal(texto) : cerebroDemo(texto), new Promise((_, no) => setTimeout(() => no(new Error('tardé demasiado. Pregúntame otra vez.')), 60000))]); } // nunca queda «ocupada» para siempre
  catch (e) { resp = 'Uy, no pude responder: ' + (e.message || e); }
  ocupado = false;
  const c = $('#ia-panel .ia-chat');
  historial.push({ quien: 'ella', texto: resp });
  if (!c) return;
  c.querySelector('.pensando')?.remove();
  c.insertAdjacentHTML('beforeend', burbuja({ quien: 'ella', texto: resp }));
  c.scrollTop = c.scrollHeight;
}

// Cerebro REAL de texto: la función del servidor llama a la IA; cuando la IA pide consultas, las corre este equipo y se las devuelve.
// `conversacion` va en el formato de la API de mensajes (la arma y la guarda solo este equipo, mientras la app está abierta).
let conversacion = [];
async function cerebroReal(texto) {
  const antes = conversacion.length;
  try { return await cerebroRealVueltas(conversacion, texto); }
  catch (e) { conversacion.length = antes; throw e; } // sin respuesta: se quita el turno a medias, para que el siguiente mensaje no herede el error
}
// Las últimas 24 entradas, empezando SIEMPRE en una pregunta escrita (nunca en un resultado de consulta suelto, que la API rechaza)
function ventana(conv) {
  let i = Math.max(0, conv.length - 24);
  while (i < conv.length - 1 && !(conv[i].role === 'user' && typeof conv[i].content === 'string')) i++;
  return conv.slice(i);
}
async function cerebroRealVueltas(conversacion, texto) {
  conversacion.push({ role: 'user', content: texto });
  for (let vuelta = 0; vuelta < 6; vuelta++) {
    const r = await E.db.funcion('asistente', { accion: 'chat', colegio_id: E.colegio.id, nombre: nombreIA(), llamarme: miNombre(), rol: E.rol, mensajes: ventana(conversacion) });
    if (r?.error) throw new Error(r.error);
    conversacion.push({ role: 'assistant', content: r.contenido });
    const pedidas = (r.contenido || []).filter((b) => b.type === 'tool_use');
    if (!pedidas.length) return (r.contenido || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim() || '…';
    const resultados = [];
    for (const [t, res] of await Promise.all(pedidas.map(async (t) => [t, await ejecutar(t.name, t.input)]))) resultados.push({ type: 'tool_result', tool_use_id: t.id, content: JSON.stringify(res) }); // consultas a la vez, no una tras otra
    conversacion.push({ role: 'user', content: resultados });
  }
  return 'Me enredé consultando. ¿Me lo preguntas de otra forma?';
}

// Cerebro del MODO DEMO: sin IA, con reglas. Usa las MISMAS consultas que la IA real, así se ve qué datos le llegarían.
const n2 = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
async function cerebroDemo(texto) {
  const t = texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  await new Promise((r) => setTimeout(r, 500));
  if (/\b(envia|manda|responde|contesta|borra|elimina|cambia|modifica|crea|aprueba|cierra|marca)\b/.test(t))
    return 'Eso no lo puedo hacer: solo leo y te aviso. Si quieres, te abro la pantalla para que lo hagas tú.';
  if (/\b(abre|abreme|llevame|ir a|muestrame la pantalla)\b/.test(t)) {
    const p = ['bandeja', 'cartelera', 'circulares', 'pqrs', 'calendario', 'horario', 'tesoreria', 'planeaciones', 'seguimientos', 'compromisos', 'procesos', 'salas', 'personas', 'manual'].find((x) => t.includes(x.replace('tesoreria', 'tesorer'))) || (t.includes('mensaje') ? 'bandeja' : null);
    if (!p) return '¿Qué pantalla te abro? Por ejemplo: bandeja, PQRS, calendario o circulares.';
    await ejecutar('abrir_pantalla', { pantalla: p });
    return `Listo, te abrí ${p === 'bandeja' ? 'la bandeja de entrada' : p}.`;
  }
  if (/(lee|leeme|que dice|de que se trata|el nuevo|el ultimo|nuevos)/.test(t) && /mensaj/.test(t)) {
    const l = await ejecutar('mensajes_sin_leer', { limite: 3 });
    if (!l.total) return 'No tienes mensajes sin leer.';
    if (/nuevos|mis mensajes/.test(t) && l.total > 1) return `Tienes ${n2(l.total, 'mensaje sin leer', 'mensajes sin leer')}. Los más recientes:\n\n` + l.mensajes.map((m, i) => `${i + 1}. ${m.de} — «${m.asunto}» (${m.cuando})\n${m.inicio}`).join('\n\n');
    const m = await ejecutar('leer_mensaje', {});
    return `Mensaje de ${m.de}, ${m.cuando}.\nAsunto: «${m.asunto}».\n\n${m.texto}`;
  }
  if (/mensaj|bandeja|correo/.test(t)) {
    const l = await ejecutar('mensajes_sin_leer', { limite: 5 });
    return l.total ? `Tienes ${n2(l.total, 'mensaje sin leer', 'mensajes sin leer')}:\n` + l.mensajes.map((m) => `• ${m.de}: «${m.asunto}»`).join('\n') + '\n\n¿Te leo alguno?' : 'No tienes mensajes sin leer.';
  }
  if (/pqrs|queja|reclamo|peticion|sugerencia/.test(t)) {
    const q = await ejecutar('pqrs_pendientes');
    if (q.error) return q.error;
    return q.total ? `Tienes ${n2(q.total, 'PQRS pendiente', 'PQRS pendientes')}:\n` + q.casos.map((c) => `• ${c.consecutivo} · ${c.tipo}: «${c.asunto}» (${c.estado})`).join('\n') : 'No tienes PQRS pendientes.';
  }
  if (/circular/.test(t)) {
    const c = await ejecutar('circulares');
    const nueva = c.circulares.find((x) => !x.leida);
    if (/nueva|dice|lee/.test(t) && (nueva || c.circulares[0])) {
      const x = await ejecutar('circulares', { id: (nueva || c.circulares[0]).id });
      return `Circular ${x.numero ? 'N.º ' + x.numero + ' ' : ''}«${x.titulo}» (${x.publicada}).\n\n${x.texto}`;
    }
    return c.circulares.length ? `${c.sin_leer ? `Tienes ${n2(c.sin_leer, 'circular sin leer', 'circulares sin leer')}. ` : ''}Las más recientes:\n` + c.circulares.map((x) => `• ${x.numero ? 'N.º ' + x.numero + ' ' : ''}${x.titulo}${x.leida ? '' : ' (sin leer)'}`).join('\n') : 'No tienes circulares.';
  }
  if (/evento|calendario|semana|proxim|viene/.test(t)) {
    const e = await ejecutar('eventos', { dias: 14 });
    return e.eventos.length ? 'Esto viene en las próximas dos semanas:\n' + e.eventos.map((x) => `• ${x.cuando}: ${x.titulo}${x.lugar ? ' (' + x.lugar + ')' : ''}`).join('\n') : 'No hay eventos en las próximas dos semanas.';
  }
  if (/hijo|hija|nota|tarea|como va|falla/.test(t) && E.rol === 'acudiente') {
    const r = await ejecutar('novedades_estudiantes');
    if (r.error) return r.error;
    return r.estudiantes.map((s) => `${s.nombre}:\n` + [s.notas_recientes.length ? '  Notas recientes: ' + s.notas_recientes.map((x) => `${x.materia} ${x.nota}`).join(', ') : '  Sin notas nuevas.',
      s.tareas_por_entregar.length ? '  Tareas: ' + s.tareas_por_entregar.map((x) => `${x.tarea} (${x.materia}, ${x.entregar})`).join('; ') : '  Sin tareas pendientes.',
      s.fallas_y_tardes.length ? `  ${n2(s.fallas_y_tardes.length, 'falla o llegada tarde', 'fallas o llegadas tarde')} en dos semanas.` : '  Sin fallas.'].join('\n')).join('\n\n') || 'No encontré estudiantes a tu cargo.';
  }
  if (/hoy|agenda|clase|horario|que tengo|pendiente|resumen|novedad|que hay/.test(t)) {
    const [a, r] = await Promise.all([ejecutar('agenda_de_hoy'), ejecutar('resumen')]);
    const partes = [`Hoy es ${r.hoy || a.fecha}.`];
    if (a.nota) partes.push(a.nota);
    if (a.todo_el_dia?.length) partes.push('Todo el día: ' + a.todo_el_dia.join(', ') + '.');
    if (a.items?.length) partes.push('Tu día:\n' + a.items.filter((x) => x.tipo !== 'descanso').map((x) => `• ${x.desde}: ${x.que}${x.detalle ? ' — ' + x.detalle : ''}${x.ahora ? ' (ahora)' : x.siguiente ? ' (sigue)' : ''}`).join('\n'));
    else partes.push('No tienes clases ni eventos a una hora fija hoy.');
    const p = [r.mensajes_sin_leer && n2(r.mensajes_sin_leer, 'mensaje sin leer', 'mensajes sin leer'), r.pqrs_pendientes && n2(r.pqrs_pendientes, 'PQRS pendiente', 'PQRS pendientes'),
      r.circulares_sin_leer && n2(r.circulares_sin_leer, 'circular sin leer', 'circulares sin leer'), r.planeaciones_por_revisar && n2(r.planeaciones_por_revisar, 'planeación por revisar', 'planeaciones por revisar'), r.cartera_vencida_pesos && `cartera vencida de $ ${Number(r.cartera_vencida_pesos).toLocaleString('es-CO')}`,
      r.ausencias_por_revisar && n2(r.ausencias_por_revisar, 'ausencia reportada por revisar', 'ausencias reportadas por revisar'), r.entregas_por_revisar && n2(r.entregas_por_revisar, 'entrega por revisar', 'entregas por revisar'),
      r.planeaciones_devueltas?.length && n2(r.planeaciones_devueltas.length, 'planeación devuelta', 'planeaciones devueltas'), r.pagos_vencidos?.length && n2(r.pagos_vencidos.length, 'pago vencido', 'pagos vencidos')].filter(Boolean);
    if (p.length) partes.push('Pendientes: ' + p.join(', ') + '.');
    return partes.join('\n\n');
  }
  if (/hola|buen|hey|que tal/.test(t)) return `${saludo()} ¿Te cuento qué tienes hoy o te leo tus mensajes?`;
  return 'En el modo demo entiendo preguntas como: «¿Qué tengo hoy?», «Léeme mis mensajes nuevos», «¿Qué PQRS tengo?», «¿Qué dice la circular nueva?», «¿Qué eventos vienen?» o «Abre el calendario». Con la IA real podrás preguntarme como quieras.';
}

// ---------------------------------------------------------------- Dictado y voz del navegador (modo demo y respaldo)
const Reconocer = window.SpeechRecognition || window.webkitSpeechRecognition;
const dictadoPosible = () => !!Reconocer;
let dictando = null;
// Dictado (Fabio, 11-dic: «cuando yo termino de hablar y enviar, tiene que terminar de hacer el completado del texto para ahí sí
// enviarlo»). Ya NO se envía solo en una pausa (cortaba la frase): escucha hasta que la persona toca Enviar (o el micrófono otra vez),
// y al Enviar se espera a que el dictado entregue el texto FINAL antes de mandarlo.
// 11-dic tarde (Fabio: «no sirve a veces el reconocimiento de voz»): en el iPhone el modo continuo falla a ratos (se corta sin
// texto o repite frases). Ahora escucha por TRAMOS cortos y vuelve a arrancar solo mientras el micrófono siga rojo, sumando el texto
// de cada tramo; y si algo falla lo DICE (permiso, dictado apagado, sin internet, no te escuché) en vez de apagarse en silencio.
const FALLAS_DICTADO = {
  'not-allowed': 'No tengo permiso para el micrófono. Permítelo para esta página (en el iPhone: Ajustes → Safari → Micrófono).',
  'service-not-allowed': 'El dictado está apagado en este equipo. En el iPhone: Ajustes → General → Teclado → Activar Dictado.',
  'audio-capture': 'No encontré el micrófono. Revisa que ninguna otra app lo esté usando.',
  network: 'El dictado necesita internet. Inténtalo otra vez.',
  'no-speech': 'No te escuché. Toca el micrófono y habla cerca del teléfono.',
  'language-not-supported': 'Este equipo no dicta en español. Prueba con el micrófono del teclado.',
};
// 11-dic noche (Fabio: «el dictado se carga por partes; la primera vez sale bien, pero cuando lo vuelves a intentar ya no funciona»).
// Causas en Safari del iPhone: (1) volver a arrancar el reconocimiento SIN un toque (en cada pausa) puede quedarse «colgado»: no oye
// nada pero sigue con el micrófono tomado, así que lo dicho después de la pausa se pierde («por partes») y el siguiente intento ya no
// consigue el micrófono («la segunda vez no funciona»); (2) a veces stop() nunca avisa el final. Ahora:
//  • escucha en modo CONTINUO, arrancado dentro del toque: las pausas normales ya no cortan nada;
//  • antes de arrancar se SUELTA cualquier reconocedor anterior que haya quedado vivo (solo uno puede tener el micrófono);
//  • vigías de tiempo: si no arranca, o si al parar no avisa el final, se aborta y se libera el micrófono;
//  • Safari (y algunos Android) repiten en la lista de resultados lo ya dicho, acumulado: se une sin repetir;
//  • si el equipo corta solo tras un silencio largo, NO se vuelve a arrancar sin toque: se apaga SIN perder el texto y lo dice
//    (tocar el micrófono otra vez sigue sumando al mismo texto).
// Un registro corto (solo eventos y tiempos, nunca lo dictado) queda en el equipo para revisar fallas: Ajustes → «Registro del dictado».
FALLAS_DICTADO['no-arranca'] = 'El micrófono no respondió. Tócalo otra vez; si sigue igual, usa el micrófono del teclado.';
FALLAS_DICTADO['se-corto'] = 'El micrófono se apagó en una pausa larga. Lo que dijiste quedó escrito: toca el micrófono para seguir.';
const REG_DICTADO = 'nodo_ia_dictado_reg';
function anotarDictado(ev) {
  try { const l = JSON.parse(localStorage.getItem(REG_DICTADO) || '[]'); l.push(`${new Date().toLocaleTimeString('es-CO', { hour12: false })} ${ev}`); localStorage.setItem(REG_DICTADO, JSON.stringify(l.slice(-80))); } catch {}
}
const registroDictado = () => { try { return JSON.parse(localStorage.getItem(REG_DICTADO) || '[]'); } catch { return []; } };
// Une la lista de resultados sin repetir: si un resultado ya trae todo lo anterior (Safari lo acumula), lo reemplaza
const normal = (t) => t.toLowerCase().replace(/[.,;:¿?¡!]/g, '').replace(/\s+/g, ' ').trim();
function unirResultados(lista) {
  let acc = '';
  for (const r of lista) {
    const t = String(r?.[0]?.transcript || '').trim(); if (!t) continue;
    const a = normal(acc), n = normal(t);
    if (!a || n.startsWith(a)) acc = t; // el nuevo ya incluye lo anterior
    else if (a.endsWith(n)) continue; // repetición de lo último
    else acc += ' ' + t;
  }
  return acc.trim();
}
let recVivo = null; // el último reconocedor que pudo quedar con el micrófono
function soltarMicrofono() {
  const r = recVivo; recVivo = null; if (!r) return;
  r.onresult = r.onerror = r.onend = r.onstart = r.onaudiostart = null;
  try { r.abort(); } catch {}
}
function dictar(boton, ta) {
  if (ES_IPHONE) return dictarIPhone(boton, ta);
  if (dictando && !dictando.parando) { dictando.parar(); return; }
  if (dictando) { anotarDictado('tocado otra vez mientras paraba'); dictando.abortar(); } // no se queda «sordo» esperando un final que no llega
  if (recVivo) { anotarDictado('suelta un micrófono que había quedado tomado'); soltarMicrofono(); }
  let fijo = ta.value.trim() ? ta.value.trim() + ' ' : ''; // lo ya escrito y lo dictado en arranques anteriores
  let vivo = true, rec = null, listo, oyo = false, vigia = 0;
  const sesion = { escribe: true, terminado: new Promise((ok) => (listo = ok)) };
  const placeholder = ta.placeholder;
  const terminar = (falla) => {
    if (sesion.cerrada) return; sesion.cerrada = true;
    vivo = false; clearTimeout(vigia); if (dictando === sesion) dictando = null;
    if (rec && recVivo === rec) soltarMicrofono();
    boton.classList.remove('activo'); ta.placeholder = placeholder; listo();
    anotarDictado('apagado' + (falla ? ' (' + falla + ')' : ''));
    if (falla && sesion.escribe) nota(FALLAS_DICTADO[falla] || 'El dictado se detuvo. Toca el micrófono otra vez o usa el micrófono del teclado.');
  };
  const arrancar = (espera) => {
    const r = new Reconocer(); rec = r; recVivo = r;
    r.lang = 'es-CO'; r.interimResults = true; r.continuous = true;
    const base = fijo; let arranco = false, falla = '', texto = '';
    r.onstart = r.onaudiostart = () => { if (arranco) return; arranco = true; clearTimeout(vigia); anotarDictado('escuchando'); };
    r.onresult = (e) => {
      if (!arranco) { arranco = true; clearTimeout(vigia); }
      if (!sesion.escribe) return;
      texto = unirResultados(e.results);
      if (texto) oyo = true;
      ta.value = (base + texto).trim(); ta.dispatchEvent(new Event('input'));
    };
    r.onerror = (e) => { falla = e.error || 'desconocido'; anotarDictado('error ' + falla); };
    r.onend = () => {
      if (rec !== r) return;
      clearTimeout(vigia); if (recVivo === r) recVivo = null;
      if (texto) fijo = (base + texto).trim() + ' ';
      anotarDictado(`fin del tramo (${texto.length} letras${falla ? ', ' + falla : ''})`);
      if (!vivo) return terminar();
      const grave = falla && !['no-speech', 'aborted'].includes(falla);
      if (grave) return terminar(oyo ? '' : falla); // si ya hay texto, se queda sin aviso
      if (!oyo) return terminar(falla || 'no-speech');
      terminar('se-corto'); // NO se vuelve a arrancar sin un toque: en el iPhone eso deja el micrófono colgado
    };
    // Vigía: si el equipo no empieza a escuchar a tiempo (Safari sin toque se queda colgado), se libera el micrófono
    clearTimeout(vigia);
    vigia = setTimeout(() => { if (rec === r && !arranco && vivo) { anotarDictado('no arrancó'); terminar(oyo ? 'se-corto' : 'no-arranca'); } }, espera);
    r.start();
  };
  sesion.parar = () => {
    if (!vivo) return; vivo = false; sesion.parando = true; clearTimeout(vigia);
    try { rec?.stop(); } catch { return terminar(); }
    vigia = setTimeout(() => { if (dictando === sesion) { anotarDictado('al parar no avisó el final'); sesion.abortar(); } }, 1500);
  };
  sesion.abortar = () => { vivo = false; sesion.escribe = false; terminar(); };
  dictando = sesion; boton.classList.add('activo'); ta.placeholder = 'Te escucho… toca Enviar cuando termines';
  anotarDictado('micrófono tocado');
  try { arrancar(8000); } catch (e) { anotarDictado('no se pudo arrancar: ' + (e?.name || e)); terminar('no-arranca'); } // 8 s: la primera vez el iPhone pide permiso
}
// 12-dic (video de Fabio): en el iPhone el SEGUNDO dictado enciende el micrófono (se ve en la barra) pero Safari no entrega ni una
// palabra. Es una falla de Safari (WebKit 321436, iOS 26–27): si una escucha se CORTA (stop/abort, p. ej. al tocar Enviar mientras
// escucha), las siguientes quedan «sordas» hasta cerrar Safari o esperar un par de minutos; recargar no sirve. Lo que sí funciona según
// esos reportes: (1) una frase corta con la voz del teléfono JUSTO antes de cada escucha, (2) una frase por escucha (no continuo) y
// (3) NUNCA cortarla: termina sola cuando la persona deja de hablar. Así se hace en el iPhone (Android y computador siguen igual):
// toque → Gloria dice «Te escucho» → la persona habla → al callarse el texto queda en la caja. Tocar el micrófono mientras escucha
// no corta nada; Enviar espera a que termine sola.
const ES_IPHONE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
FALLAS_DICTADO.sordo = 'No me llegó lo que dijiste. Toca el micrófono, espera a que diga «Te escucho» y habla. Si sigue sin escribir, usa el micrófono del teclado.';
function dictarIPhone(boton, ta) {
  if (dictando) { // ya escucha (o se prepara): NO se corta, se deja terminar sola
    anotarDictado('tocado mientras escuchaba: se deja terminar sola');
    ta.placeholder = 'Termino cuando dejes de hablar…'; return;
  }
  const fijo = ta.value.trim() ? ta.value.trim() + ' ' : '';
  let listo, rec = null, texto = '', falla = '', vigia = 0, oyo = false, empezo = false;
  const sesion = { iphone: true, escribe: true, terminado: new Promise((ok) => (listo = ok)) };
  const placeholder = ta.placeholder;
  const terminar = (aviso) => {
    if (sesion.cerrada) return; sesion.cerrada = true; clearTimeout(vigia);
    if (dictando === sesion) dictando = null;
    if (rec) rec.onresult = rec.onerror = rec.onend = rec.onstart = null; // sin abort(): cortar deja sordo al iPhone
    boton.classList.remove('activo'); ta.placeholder = placeholder; listo();
    anotarDictado('apagado' + (aviso ? ' (' + aviso + ')' : ''));
    if (aviso && sesion.escribe) nota(FALLAS_DICTADO[aviso] || FALLAS_DICTADO.sordo);
  };
  // Vigía: si el iPhone no avisa nada en 12 s, se suelta la pantalla (sin cortar el micrófono: termina solo)
  const reloj = () => { clearTimeout(vigia); vigia = setTimeout(() => { anotarDictado('sin noticias del iPhone'); terminar(oyo ? '' : 'sordo'); }, 12000); };
  sesion.parar = () => {}; // en el iPhone nunca se corta
  sesion.abortar = () => { sesion.escribe = false; terminar(); };
  const escuchar = () => {
    if (sesion.cerrada || empezo) return; empezo = true;
    const r = new Reconocer(); rec = r;
    r.lang = 'es-CO'; r.interimResults = true; r.continuous = false;
    const t0 = performance.now();
    r.onstart = () => { anotarDictado(`escuchando (${Math.round(performance.now() - t0)} ms)`); if (sesion.escribe) ta.placeholder = 'Te escucho… habla y espera un momento'; };
    r.onresult = (e) => {
      if (!sesion.escribe) return;
      texto = unirResultados(e.results); if (texto) oyo = true;
      ta.value = (fijo + texto).trim(); ta.dispatchEvent(new Event('input')); reloj();
    };
    r.onerror = (e) => { falla = e.error || 'desconocido'; anotarDictado('error ' + falla); };
    r.onend = () => {
      anotarDictado(`fin (${texto.length} letras${falla ? ', ' + falla : ''})`);
      if (oyo) return terminar();
      terminar(['not-allowed', 'service-not-allowed', 'language-not-supported', 'network', 'audio-capture'].includes(falla) ? falla : 'sordo');
    };
    try { r.start(); } catch (e) { anotarDictado('no se pudo arrancar: ' + (e?.name || e)); return terminar('no-arranca'); }
    reloj();
  };
  dictando = sesion; boton.classList.add('activo'); ta.placeholder = 'Un momento…';
  anotarDictado('micrófono tocado (iPhone)');
  try { // primero «Te escucho» con la voz del teléfono (dentro del toque); al terminar de hablar empieza a escuchar
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance('Te escucho');
    const v = vozNavegador(); if (v) u.voice = v;
    u.lang = v?.lang || 'es-CO'; u.rate = 1.05;
    u.onend = u.onerror = () => setTimeout(escuchar, 150);
    speechSynthesis.speak(u);
    setTimeout(escuchar, 3000); // si el iPhone no avisa que terminó de hablar
  } catch { escuchar(); }
  reloj();
}
async function terminarDictado() {
  const s = dictando; if (!s) return;
  if (s.iphone) { // no se corta: se espera a que termine sola (al callarse la persona)
    await Promise.race([s.terminado, new Promise((ok) => setTimeout(ok, 7000))]);
    s.escribe = false; if (dictando === s) s.abortar(); return;
  }
  s.parar();
  await Promise.race([s.terminado, new Promise((ok) => setTimeout(ok, 2500))]);
  s.escribe = false; if (dictando === s) s.abortar();
}
// Dictado del TECLADO del celular (el micrófono del teclado): al soltar el campo termina de escribir; se espera a que el texto se quede quieto
async function textoQuieto(ta) {
  let antes = ta.value, quieto = 0;
  for (let t = 0; t < 1500 && quieto < 300; t += 100) { await new Promise((ok) => setTimeout(ok, 100)); quieto = ta.value === antes ? quieto + 100 : 0; antes = ta.value; }
}
function vozNavegador() {
  const vs = speechSynthesis.getVoices().filter((v) => /^es/i.test(v.lang));
  return vs.find((v) => /es-(CO|419|MX|US)/i.test(v.lang) && /natural|online|google/i.test(v.name)) || vs.find((v) => /es-(CO|419|MX|US)/i.test(v.lang)) || vs[0] || null;
}
function hablarNavegador(texto, alTerminar) {
  if (!window.speechSynthesis) { alTerminar?.(); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texto.replace(/[•«»*#]/g, '').replace(/\n+/g, '. '));
  const v = vozNavegador(); if (v) u.voice = v;
  u.lang = v?.lang || 'es-CO'; u.rate = 1.03;
  u.onend = () => alTerminar?.(); u.onerror = () => alTerminar?.();
  speechSynthesis.speak(u);
}

// Muestra de la voz elegida en los ajustes: «Hola, Fabio, esta es mi voz». Con IA real la genera el servidor si tiene voz realista; si no, la voz del dispositivo
// (la función la genera; el texto lo arma el servidor, no se puede pedir otro). En demo, la voz del navegador.
const muestras = {}; let sonando = null;
async function oirVoz(voz, boton) {
  sonando?.pause(); window.speechSynthesis?.cancel();
  const texto = `${hola()}, esta es mi voz.`;
  if (!real() || sinVozReal()) return hablarNavegador(texto); // sin esperar a la red: el iPhone solo deja hablar si es dentro del toque
  const t = boton?.querySelector('span'); if (t) t.textContent = 'Cargando…';
  try {
    if (!muestras[voz]) {
      const r = await E.db.funcion('asistente', { accion: 'muestra', colegio_id: E.colegio.id, rol: E.rol, nombre: nombreIA() || 'tu asistente', llamarme: miNombre(), voz });
      if (!r?.audio && /llave de voz/.test(r?.error || '')) { marcarSinVozReal(); if (t) t.textContent = 'Escuchar'; return hablarNavegador(texto); } // solo Claude: voz del dispositivo
      if (!r?.audio) throw new Error(r?.error || 'sin audio');
      const bin = Uint8Array.from(atob(r.audio), (c) => c.charCodeAt(0));
      muestras[voz] = URL.createObjectURL(new Blob([bin], { type: 'audio/mpeg' }));
    }
    sonando = new Audio(muestras[voz]);
    if (t) t.textContent = 'Sonando…';
    sonando.onended = () => { if (t) t.textContent = 'Escuchar'; };
    await sonando.play();
  } catch (e) {
    if (t) t.textContent = 'Escuchar';
    if (/llave de voz/.test(e.message || '')) { marcarSinVozReal(); return hablarNavegador(texto); } // solo Claude: la voz del dispositivo
    const c = boton?.closest('form')?.querySelector('.ayuda'); if (c) c.textContent = 'No se pudo reproducir la voz ahora: ' + (e.message || e);
  }
}

// ¿El servidor no tiene la llave de voz realista? Se recuerda un día: así «Escuchar» arranca al instante con la voz
// del dispositivo, sin una ida al servidor que además le quita al iPhone el permiso de hablar (solo habla si es dentro del toque).
const sinVozReal = () => Date.now() - Number(localStorage.getItem('ia-sin-voz-real') || 0) < 864e5;
const marcarSinVozReal = () => { try { localStorage.setItem('ia-sin-voz-real', String(Date.now())); } catch {} };

// Para la función del servidor y las pruebas
export { DEFINICIONES };
