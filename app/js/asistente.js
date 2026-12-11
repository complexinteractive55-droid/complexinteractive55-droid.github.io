// Asistente de nodo (Fabio, 10-dic-2026: «una IA que el mismo usuario le ponga el nombre… que te esté notificando constantemente
// los mensajes… tipo duet de ChatGPT donde se pueda llamar y se pueda hablar con ella como también escribir»).
// Decisiones de Fabio (10-dic): voz realista tipo ChatGPT; solo adultos (los estudiantes NO la tienen); solo LEE y AVISA (no envía,
// no cambia, no borra); avisa dentro de la app.
//
// Piezas:
//   · el orbe flotante (abajo a la derecha) con el nombre que la persona le puso; de él salen los avisos («Te escribió…»);
//   · el panel de chat (escribir, o dictar con el micrófono);
//   · la llamada a pantalla completa (hablar con ella; el orbe se mueve con la voz).
// Cerebros:
//   · modo demo: uno LOCAL sin IA (reglas) y la voz del navegador, para ver la experiencia sin costo;
//   · modo real: la función `asistente` de Supabase. Texto = Claude Haiku 5.5 con las consultas de asistente_herramientas.js
//     (las corre ESTE equipo con la sesión de la persona); voz = sesión de voz en tiempo real (WebRTC) cuya llave temporal entrega la
//     función. Las llaves de los proveedores nunca llegan al navegador.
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
  @media (max-width: 420px) { .ia-llamar span { display: none; } .ia-llamar { padding-inline: 14px; } } /* celular: el botón de llamar solo con el teléfono, para que quepa el nombre */
  @media (max-width: 560px) { .ia-panel { inset: 0; width: auto; height: 100dvh; border-radius: 0; border: 0; } }
  .ia-cab { display: flex; align-items: center; gap: 12px; padding: 12px 12px 12px 16px; border-bottom: 1px solid var(--borde);
    background: linear-gradient(135deg, color-mix(in srgb, #6d5dfc 14%, var(--superficie)), color-mix(in srgb, #48e3c2 10%, var(--superficie))); }
  .ia-cab .ia-mini { position: relative; width: 40px; height: 40px; flex: none; }
  .ia-cab .ia-mini .ia-inicial { font-size: 17px; }
  .ia-cab .crece { flex: 1; min-width: 0; } .ia-cab b { display: block; font-size: 17px; } .ia-cab small { display: block; color: var(--texto-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ia-cab .btn-icono { min-width: 44px; min-height: 44px; }
  .ia-llamar { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 14px; border-radius: 999px; border: 0; cursor: pointer; font-weight: 700;
    color: #fff; background: linear-gradient(135deg, #6d5dfc, #3fb5ff); box-shadow: 0 4px 14px rgba(80, 90, 250, .35); }
  .ia-llamar svg { width: 18px; height: 18px; }
  .ia-chat { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; scroll-behavior: smooth; }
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
  .ia-config { padding: 20px; display: grid; gap: 14px; overflow-y: auto; }
  .ia-config h2 { margin: 0; font-size: 21px; } .ia-config .ayuda { margin: 0; }
  .ia-config .ia-grande { position: relative; width: 96px; height: 96px; justify-self: center; filter: drop-shadow(0 10px 26px rgba(80, 60, 200, .4)); }
  .ia-config .ia-grande .ia-inicial { font-size: 40px; }
  .ia-config label { display: grid; gap: 6px; font-weight: 600; } .ia-voz { display: flex; gap: 8px; } .ia-voz select { flex: 1; min-width: 0; } .ia-oir { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; } .ia-oir svg { width: 18px; height: 18px; } .ia-config input[type=text], .ia-config select { min-height: 44px; }
  .ia-config .ia-check { display: flex; gap: 10px; align-items: center; font-weight: 500; }
  .ia-config .ia-check input { width: 22px; height: 22px; }
  .ia-llamada { position: fixed; inset: 0; z-index: 70; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 18px;
    padding: max(28px, env(safe-area-inset-top)) 24px max(28px, env(safe-area-inset-bottom)); color: #fff;
    background: radial-gradient(120% 80% at 50% 30%, #1b1f4a 0%, #0b0d22 60%, #05060f 100%); animation: ia-aparece .35s ease; }
  @keyframes ia-aparece { from { opacity: 0; } }
  .ia-llamada .ia-arriba { text-align: center; } .ia-llamada .ia-arriba b { display: block; font-size: 26px; letter-spacing: .3px; }
  .ia-llamada .ia-arriba small { color: #aab3d6; font-size: 15px; }
  .ia-llamada .ia-centro { position: relative; width: min(62vw, 280px); aspect-ratio: 1; }
  .ia-llamada .ia-centro .ia-inicial { display: none; }
  .ia-llamada .ia-centro .ia-esfera { transform: scale(var(--ia-nivel, 1)); transition: transform .08s linear; box-shadow: 0 0 80px 10px rgba(110, 120, 255, .45); }
  .ia-llamada .ia-halo { position: absolute; inset: -14%; border-radius: 50%; background: radial-gradient(circle, rgba(120, 140, 255, .28), transparent 65%); animation: ia-respira 3.2s ease-in-out infinite; }
  .ia-llamada[data-estado=escuchando] .ia-halo { animation-duration: 1.6s; }
  .ia-llamada[data-estado=pensando] .ia-esfera { animation: ia-gira 1.2s linear infinite; }
  @keyframes ia-respira { 50% { transform: scale(1.12); opacity: .6; } }
  .ia-llamada .ia-sub { min-height: 4.5em; max-width: 560px; text-align: center; font-size: 18px; line-height: 1.45; color: #e6e9ff; }
  .ia-llamada .ia-sub small { display: block; color: #aab3d6; font-size: 14px; margin-bottom: 6px; }
  .ia-llamada .ia-botones { display: flex; gap: 28px; }
  .ia-llamada .ia-redondo { width: 68px; height: 68px; border-radius: 50%; border: 0; cursor: pointer; display: grid; place-items: center; color: #fff; background: #ffffff22; backdrop-filter: blur(6px); }
  .ia-llamada .ia-redondo svg { width: 28px; height: 28px; }
  .ia-llamada .ia-redondo.colgar { background: #ff3b5c; } .ia-llamada .ia-redondo.mudo { background: #fff; color: #111; }
  .ia-llamada .ia-redondo:focus-visible { outline: 3px solid #fff; outline-offset: 4px; }
  .ia-llamada .ia-etiqueta { display: block; text-align: center; font-size: 13px; color: #aab3d6; margin-top: 6px; }
  @media (prefers-reduced-motion: reduce) { .ia-esfera, .ia-halo, .ia-burbuja, .ia-panel, .ia-msg { animation: none !important; } }
  html.menu-bloqueo .ia-orbe, html.menu-bloqueo .ia-burbuja { display: none; }
  html.ia-escribiendo .ia-orbe, html.ia-escribiendo .ia-burbuja { display: none; }
  .ia-burbuja { pointer-events: none; } .ia-burbuja button { pointer-events: auto; } /* deslizar o tocar sobre el globo llega a lo de abajo */
  body:has(#ia-orbe:not([hidden])) #principal { padding-bottom: 96px; }`;
  document.head.appendChild(s);
}
const SVG = {
  altavoz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
  tel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
  colgar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3 15.5c2.6-2.2 5.6-3.3 9-3.3s6.4 1.1 9 3.3l-2.2 2.6-3.6-1.4v-2.6a11 11 0 0 0-6.4 0v2.6l-3.6 1.4z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  micNo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 9.3V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 4.6 2.5M5 11a7 7 0 0 0 11.3 5.5M19 11a7 7 0 0 1-.6 2.8M12 18v3M3 3l18 18"/></svg>',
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
  colgar();
  clearInterval(vigilante); vigilante = null;
  clearTimeout(avisar.espera);
  $('#ia-orbe')?.remove(); $('#ia-burbuja')?.remove(); $('#ia-panel')?.remove();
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
const esCampo = (el) => el && !el.closest?.('#ia-panel, #ia-llamada') && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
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
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', hour: 'numeric', hour12: false }).format(new Date()));
  const momento = h < 12 ? 'buenos días' : h < 19 ? 'buenas tardes' : 'buenas noches';
  const partes = [f.mensajes && `${f.mensajes} ${f.mensajes === 1 ? 'mensaje sin leer' : 'mensajes sin leer'}`, f.pqrs && `${f.pqrs} PQRS pendiente${f.pqrs === 1 ? '' : 's'}`,
    f.circulares && `${f.circulares} circular${f.circulares === 1 ? '' : 'es'} sin leer`].filter(Boolean);
  const quien = nombreIA() ? `Soy ${nombreIA()}. ` : 'Soy tu asistente de nodo. ';
  setTimeout(() => {
    if (!montadoPara) return;
    guardarPrefs({ saludo: hoy });
    avisar(`${hola()}, ${momento}. ¿Cómo estás? ${quien}${partes.length ? 'Tienes ' + partes.join(', ').replace(/, ([^,]*)$/, ' y $1') + '.' : 'No tienes nada pendiente por ahora.'} ¿Te cuento qué hay hoy?`,
      [['Cuéntame', () => preguntar('¿Qué tengo hoy?')], [nombreIA() ? 'Luego' : 'Ponerle nombre', nombreIA() ? null : () => abrirPanel()]], partes.length ? 1 : 0);
  }, 1500);
}
function avisar(texto, acciones = [], cuenta = 1, yaContado = false) {
  $('#ia-burbuja')?.remove();
  if ($('#ia-panel') || $('#ia-llamada')) { if ($('#ia-panel')) nota(texto); return; }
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
  p.innerHTML = `
    <header class="ia-cab"><span class="ia-mini">${esfera()}</span><span class="crece"><b>${esc(nombreIA())}</b><small>${real() ? 'Tu asistente de nodo' : 'Modo demo'}</small></span>
      <button class="ia-llamar" data-llamar title="Llamar a ${esc(nombreIA())}" aria-label="Llamar a ${esc(nombreIA())}">${SVG.tel}<span>Llamar</span></button>
      <button class="btn-icono" data-config aria-label="Ajustes de la asistente" title="Ajustes">${SVG.tuerca}</button>
      <button class="btn-icono" data-cerrar aria-label="Cerrar" title="Cerrar">${SVG.x}</button></header>
    <div class="ia-chat" aria-live="polite"></div>
    <div class="ia-sugeridas">${sugerencias().map((s) => `<button type="button">${esc(s)}</button>`).join('')}</div>
    <form class="ia-escribir"><textarea rows="1" placeholder="Escríbele a ${esc(nombreIA())}…" aria-label="Mensaje para ${esc(nombreIA())}" enterkeyhint="send"></textarea>
      ${dictadoPosible() ? `<button type="button" class="btn-icono ia-dictar" aria-label="Dictar" title="Dictar">${SVG.mic}</button>` : ''}
      <button class="btn-icono ia-enviar" aria-label="Enviar" title="Enviar">${SVG.enviar}</button></form>`;
  const chat = p.querySelector('.ia-chat'), ta = p.querySelector('textarea');
  if (!historial.length) historial.push({ quien: 'ella', texto: `${hola()}, ¿cómo estás? Soy ${nombreIA()}. ¿En qué te puedo ayudar? Puedo leerte tus mensajes, contarte qué tienes hoy, tus PQRS, circulares y eventos. Solo leo y te aviso: no envío ni cambio nada.` });
  chat.innerHTML = historial.map(burbuja).join('');
  chat.scrollTop = chat.scrollHeight;
  p.querySelector('[data-cerrar]').onclick = cerrarPanel;
  p.querySelector('[data-config]').onclick = () => configurar();
  p.querySelector('[data-llamar]').onclick = llamar;
  // Sugerencias: en el celular se responden al SOLTAR el dedo. En iPhone, si el teclado estaba abierto, el primer toque solo cierra el
  // teclado y el «click» nunca llega (11-dic, video de Fabio: tocó «Léeme mis mensajes nuevos» y no pasó nada en 6 minutos).
  const sug = p.querySelector('.ia-sugeridas');
  let porToque = 0;
  sug.addEventListener('pointerup', (e) => { const b = e.target.closest('button'); if (!b || e.pointerType === 'mouse') return; porToque = Date.now(); ta.blur(); preguntar(b.textContent); });
  sug.onclick = (e) => { if (Date.now() - porToque < 1000) return; const b = e.target.closest('button'); if (b) preguntar(b.textContent); };
  p.querySelector('form').onsubmit = (e) => { e.preventDefault(); const t = ta.value.trim(); if (t) { ta.value = ''; ta.style.height = ''; preguntar(t); } };
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); p.querySelector('form').requestSubmit(); } });
  ta.addEventListener('input', () => { ta.style.height = ''; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; });
  p.querySelector('.ia-dictar')?.addEventListener('click', (e) => dictar(e.currentTarget, ta));
  p.onkeydown = (e) => { if (e.key === 'Escape') cerrarPanel(); };
  // iPhone: el teclado NO achica la pantalla, tapa la parte de abajo (la caja de escribir quedaba oculta y el encabezado se iba
  // hacia arriba). En el celular el panel se ajusta al área que de verdad se ve (visualViewport).
  const vv = window.visualViewport;
  if (vv && !p.ajusteTeclado) {
    const ajustar = () => {
      if (!document.body.contains(p)) return;
      if (innerWidth > 560) { p.style.top = p.style.height = p.style.bottom = ''; return; }
      p.style.top = Math.max(0, vv.offsetTop) + 'px'; p.style.bottom = 'auto'; p.style.height = vv.height + 'px';
      const c = p.querySelector('.ia-chat'); if (c) c.scrollTop = c.scrollHeight;
    };
    vv.addEventListener('resize', ajustar); vv.addEventListener('scroll', ajustar);
    p.ajusteTeclado = () => { vv.removeEventListener('resize', ajustar); vv.removeEventListener('scroll', ajustar); };
    ajustar();
  }
  if (conPregunta) preguntar(conPregunta); else if (!matchMedia('(pointer: coarse)').matches) ta.focus(); // en el celular no se abre el teclado solo: tapaba las sugerencias
}
function cerrarPanel() { $('#ia-panel')?.ajusteTeclado?.(); $('#ia-panel')?.remove(); const o = $('#ia-orbe'); if (o) { o.hidden = false; o.focus(); } }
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
  const pr = prefs(), nuevo = !pr.nombre;
  p.setAttribute('aria-label', 'Ajustes de la asistente');
  p.innerHTML = `<header class="ia-cab"><span class="crece"><b>${nuevo ? 'Tu asistente' : 'Ajustes de ' + esc(pr.nombre)}</b><small>Solo tú la ves</small></span>
      <button class="btn-icono" data-cerrar aria-label="Cerrar" title="Cerrar">${SVG.x}</button></header>
    <form class="ia-config">
      <span class="ia-grande">${esfera()}</span>
      <h2>${nuevo ? '¿Cómo quieres llamarla?' : 'Su nombre y su voz'}</h2>
      <p class="ayuda">Te avisa de tus mensajes, circulares y PQRS, te cuenta qué tienes hoy y puedes llamarla para hablar con ella. Solo lee y avisa: nunca envía, cambia ni borra nada.</p>
      <label>Nombre<input type="text" name="nombre" maxlength="20" required autocomplete="off" placeholder="Ej.: Luna, Nova, Sofi…" value="${esc(pr.nombre || '')}"></label>
      <label>¿Cómo te llamo?<input type="text" name="llamarme" maxlength="30" autocomplete="off" placeholder="Tu nombre" value="${esc(pr.llamarme || nombrePerfil())}"></label>
      <label>Voz<span class="ia-voz"><select name="voz">${VOCES.map(([v, t]) => `<option value="${v}" ${(pr.voz || 'marin') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <button type="button" class="btn ia-oir" data-oir title="Escuchar esta voz">${SVG.altavoz}<span>Escuchar</span></button></span></label>
      <label class="ia-check"><input type="checkbox" name="hablarAvisos" ${pr.hablarAvisos ? 'checked' : ''}> Leerme los avisos en voz alta</label>
      <button class="btn btn-primario btn-ancho">${nuevo ? 'Empezar' : 'Guardar'}</button>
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
// La llamada lleva su PROPIA conversación: sus instrucciones son otras (respuestas habladas) y la API no acepta mezclar en una misma
// conversación respuestas pensadas con instrucciones distintas (11-dic: tras una llamada, el chat escrito fallaba con 400).
let conversacion = [], conversacionLlamada = [];
async function cerebroReal(texto, enLlamada = false) {
  const conv = enLlamada ? conversacionLlamada : conversacion;
  const antes = conv.length;
  try { return await cerebroRealVueltas(conv, texto, enLlamada); }
  catch (e) { conv.length = antes; throw e; } // sin respuesta: se quita el turno a medias, para que el siguiente mensaje no herede el error
}
// Las últimas 24 entradas, empezando SIEMPRE en una pregunta escrita (nunca en un resultado de consulta suelto, que la API rechaza)
function ventana(conv) {
  let i = Math.max(0, conv.length - 24);
  while (i < conv.length - 1 && !(conv[i].role === 'user' && typeof conv[i].content === 'string')) i++;
  return conv.slice(i);
}
async function cerebroRealVueltas(conversacion, texto, enLlamada) {
  conversacion.push({ role: 'user', content: texto });
  for (let vuelta = 0; vuelta < 6; vuelta++) {
    const r = await E.db.funcion('asistente', { accion: 'chat', colegio_id: E.colegio.id, nombre: nombreIA(), llamarme: miNombre(), rol: E.rol, mensajes: ventana(conversacion), en_llamada: enLlamada });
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
  if (/hola|buen|hey|que tal/.test(t)) return `¡${hola()}! ¿Cómo estás? ¿Te cuento qué tienes hoy o te leo tus mensajes?`;
  return 'En el modo demo entiendo preguntas como: «¿Qué tengo hoy?», «Léeme mis mensajes nuevos», «¿Qué PQRS tengo?», «¿Qué dice la circular nueva?», «¿Qué eventos vienen?» o «Abre el calendario». Con la IA real podrás preguntarme como quieras.';
}

// ---------------------------------------------------------------- Dictado y voz del navegador (modo demo y respaldo)
const Reconocer = window.SpeechRecognition || window.webkitSpeechRecognition;
const dictadoPosible = () => !!Reconocer;
let dictando = null;
function dictar(boton, ta) {
  if (dictando) { dictando.stop(); return; }
  const r = new Reconocer();
  r.lang = 'es-CO'; r.interimResults = true; r.continuous = false;
  const base = ta.value ? ta.value + ' ' : '';
  r.onresult = (e) => { ta.value = base + [...e.results].map((x) => x[0].transcript).join(''); ta.dispatchEvent(new Event('input')); };
  r.onend = () => { dictando = null; boton.classList.remove('activo'); if (ta.value.trim()) ta.form.requestSubmit(); };
  r.onerror = () => { dictando = null; boton.classList.remove('activo'); };
  dictando = r; boton.classList.add('activo'); r.start();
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
  u.onboundary = () => pulso(1.12);
  speechSynthesis.speak(u);
}

// Muestra de la voz elegida en los ajustes: «Hola, Fabio, esta es mi voz». Con IA real la dice la MISMA voz de las llamadas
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

// ---------------------------------------------------------------- Llamada
let llamada = null; // { cerrar(), mudo, ... }
function pantallaLlamada() {
  const d = document.createElement('div');
  d.className = 'ia-llamada'; d.id = 'ia-llamada'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', `Llamada con ${nombreIA()}`);
  d.innerHTML = `<div class="ia-arriba"><b>${esc(nombreIA())}</b><small data-estado-texto>Conectando…</small></div>
    <div class="ia-centro"><span class="ia-halo"></span>${esfera()}</div>
    <div class="ia-sub" aria-live="polite"></div>
    <div class="ia-botones"><span><button class="ia-redondo" data-mudo aria-label="Silenciar micrófono">${SVG.mic}</button><span class="ia-etiqueta">Silenciar</span></span>
      <span><button class="ia-redondo colgar" data-colgar aria-label="Colgar">${SVG.colgar}</button><span class="ia-etiqueta">Colgar</span></span></div>`;
  document.body.appendChild(d);
  d.querySelector('[data-colgar]').onclick = colgar;
  d.querySelector('[data-mudo]').onclick = (e) => {
    if (!llamada) return;
    llamada.mudo = !llamada.mudo; llamada.alMudo?.(llamada.mudo);
    e.currentTarget.classList.toggle('mudo', llamada.mudo);
    e.currentTarget.innerHTML = llamada.mudo ? SVG.micNo : SVG.mic;
    e.currentTarget.nextElementSibling && (e.currentTarget.parentElement.querySelector('.ia-etiqueta').textContent = llamada.mudo ? 'Activar' : 'Silenciar');
  };
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape') colgar(); });
  setTimeout(() => d.querySelector('[data-colgar]').focus(), 50);
  return d;
}
function estadoLlamada(estado, texto) {
  const d = $('#ia-llamada'); if (!d) return;
  d.dataset.estado = estado;
  d.querySelector('[data-estado-texto]').textContent = texto || { conectando: 'Conectando…', escuchando: 'Te escucho…', pensando: 'Pensando…', hablando: 'Hablando…' }[estado] || '';
}
function subtitulo(quien, texto) { const s = $('#ia-llamada .ia-sub'); if (s) s.innerHTML = `<small>${esc(quien)}</small>${esc(texto)}`; }
function pulso(n) { const e = $('#ia-llamada .ia-centro .ia-esfera'); if (e) { e.style.setProperty('--ia-nivel', n); clearTimeout(pulso.t); pulso.t = setTimeout(() => e.style.setProperty('--ia-nivel', 1), 140); } }

// ¿El servidor no tiene la llave de voz realista? Se recuerda un día: así la llamada y «Escuchar» arrancan al instante con la voz
// del dispositivo, sin una ida al servidor que además le quita al iPhone el permiso de hablar (solo habla si es dentro del toque).
const sinVozReal = () => Date.now() - Number(localStorage.getItem('ia-sin-voz-real') || 0) < 864e5;
const marcarSinVozReal = () => { try { localStorage.setItem('ia-sin-voz-real', String(Date.now())); } catch {} };
// Llamada con Claude y la voz del dispositivo. Mientras saluda, este equipo ya consulta el resumen y la agenda de hoy y se los pasa
// con la primera pregunta: así lo más común se responde en UNA vuelta al servidor y no en dos o tres.
function llamadaConClaude() {
  conversacionLlamada = [];
  const datos = Promise.all([ejecutar('resumen', {}), ejecutar('agenda_de_hoy', {})]).catch(() => null);
  let primera = true;
  return llamadaPorTurnos(async (t) => {
    let pregunta = t;
    if (primera) {
      primera = false;
      const d = await datos;
      if (d) pregunta = `(Datos de nodo de este momento; úsalos sin consultar si alcanzan. Resumen: ${JSON.stringify(d[0]).slice(0, 4000)}. Agenda de hoy: ${JSON.stringify(d[1]).slice(0, 4000)})\n\n${t}`;
    }
    return cerebroReal(pregunta, true);
  });
}
async function llamar() {
  if (llamada) return;
  try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch {} // iPhone: deja la voz habilitada desde este toque
  cerrarPanel();
  $('#ia-orbe') && ($('#ia-orbe').hidden = true);
  pantallaLlamada();
  estadoLlamada('conectando');
  try { llamada = !real() ? llamadaPorTurnos(cerebroDemo) : sinVozReal() ? llamadaConClaude() : await llamadaReal(); }
  catch (e) {
    // Sin la llave de voz realista (solo está la de Claude): la llamada sigue con Claude pensando y la voz del dispositivo
    if (real() && /llave de voz/.test(e.message || '') && llamada === null && $('#ia-llamada')) { marcarSinVozReal(); llamada = llamadaConClaude(); return; }
    estadoLlamada('error', 'No se pudo conectar'); subtitulo(nombreIA(), e.message || String(e)); setTimeout(colgar, 3500);
  }
}
function colgar() {
  const l = llamada; llamada = null;
  try { l?.cerrar(); } catch {}
  try { speechSynthesis.cancel(); } catch {}
  $('#ia-llamada')?.remove();
  const o = $('#ia-orbe'); if (o) o.hidden = false;
}

// Llamada POR TURNOS: dictado del dispositivo → cerebro (demo, o Claude si no hay voz realista) → voz del dispositivo.
function llamadaPorTurnos(cerebro) {
  if (!Reconocer) { subtitulo(nombreIA(), 'Este navegador no deja dictar. Prueba con Chrome.'); estadoLlamada('error', 'Sin micrófono'); return { cerrar() {} }; }
  const l = { mudo: false, vivo: true, r: null };
  const escuchar = () => {
    if (!l.vivo || l.mudo) return;
    const r = new Reconocer(); l.r = r;
    r.lang = 'es-CO'; r.interimResults = true; r.continuous = false;
    let dicho = '';
    r.onresult = (e) => { dicho = [...e.results].map((x) => x[0].transcript).join(''); subtitulo('Tú', dicho); pulso(1.06 + Math.random() * .06); };
    r.onend = async () => {
      if (!l.vivo) return;
      if (!dicho.trim()) return setTimeout(escuchar, 250);
      estadoLlamada('pensando');
      historial.push({ quien: 'yo', texto: dicho });
      const resp = await cerebro(dicho).catch((e) => 'No pude responder: ' + e.message);
      historial.push({ quien: 'ella', texto: resp });
      if (!l.vivo) return;
      estadoLlamada('hablando'); subtitulo(nombreIA(), resp);
      hablarNavegador(resp, () => { if (l.vivo) { estadoLlamada('escuchando'); escuchar(); } });
    };
    r.onerror = (e) => { if (e.error === 'not-allowed') { estadoLlamada('error', 'Sin permiso del micrófono'); subtitulo(nombreIA(), 'Dale permiso al micrófono para hablar conmigo.'); l.vivo = false; } };
    estadoLlamada('escuchando');
    try { r.start(); } catch {}
  };
  const saludo = `${hola()}, ¿cómo estás? ¿En qué te puedo ayudar?`;
  estadoLlamada('hablando'); subtitulo(nombreIA(), saludo);
  hablarNavegador(saludo, escuchar);
  l.alMudo = (m) => { if (m) { try { l.r?.abort(); } catch {} estadoLlamada('escuchando', 'Micrófono silenciado'); } else escuchar(); };
  l.cerrar = () => { l.vivo = false; try { l.r?.abort(); } catch {} };
  return l;
}

// Llamada REAL: voz en tiempo real por WebRTC. La función `asistente` crea una llave TEMPORAL (dura un minuto para conectar) con las
// instrucciones, la voz elegida y las consultas; el audio va directo entre este equipo y el proveedor de voz. Cuando la voz pide una
// consulta, este equipo la corre (con la sesión de la persona) y le devuelve el resultado por el canal de datos.
async function llamadaReal() {
  const s = await E.db.funcion('asistente', { accion: 'voz', colegio_id: E.colegio.id, nombre: nombreIA(), llamarme: miNombre(), rol: E.rol, voz: prefs().voz || 'marin' });
  if (!s?.clave) throw new Error(s?.error || 'El servidor no entregó la sesión de voz.');
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const pc = new RTCPeerConnection();
  const audio = new Audio(); audio.autoplay = true;
  const l = { mudo: false, pc, mic };
  let ctx = null, raf = 0;
  pc.ontrack = (e) => {
    audio.srcObject = e.streams[0];
    try { // el orbe se mueve con la voz de la asistente
      ctx = new AudioContext();
      const an = ctx.createAnalyser(); an.fftSize = 256;
      ctx.createMediaStreamSource(e.streams[0]).connect(an);
      const datos = new Uint8Array(an.frequencyBinCount);
      const mover = () => { an.getByteFrequencyData(datos); const prom = datos.reduce((a, b) => a + b, 0) / datos.length; const e2 = $('#ia-llamada .ia-centro .ia-esfera'); e2?.style.setProperty('--ia-nivel', 1 + Math.min(.35, prom / 260)); raf = requestAnimationFrame(mover); };
      mover();
    } catch {}
  };
  mic.getTracks().forEach((t) => pc.addTrack(t, mic));
  const dc = pc.createDataChannel('oai-events');
  let dichoYo = '', dichoElla = '';
  dc.onmessage = async (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch { return; }
    switch (m.type) {
      case 'input_audio_buffer.speech_started': estadoLlamada('escuchando'); break;
      case 'input_audio_buffer.speech_stopped': estadoLlamada('pensando'); break;
      case 'conversation.item.input_audio_transcription.completed': dichoYo = m.transcript || ''; if (dichoYo) { subtitulo('Tú', dichoYo); historial.push({ quien: 'yo', texto: dichoYo }); } break;
      case 'response.output_audio_transcript.delta': case 'response.audio_transcript.delta': dichoElla += m.delta || ''; estadoLlamada('hablando'); subtitulo(nombreIA(), dichoElla); break;
      case 'response.output_audio_transcript.done': case 'response.audio_transcript.done': if (dichoElla) historial.push({ quien: 'ella', texto: dichoElla }); dichoElla = ''; break;
      case 'response.done': estadoLlamada('escuchando'); break;
      case 'response.function_call_arguments.done': {
        let args = {}; try { args = JSON.parse(m.arguments || '{}'); } catch {}
        estadoLlamada('pensando', 'Consultando…');
        const out = await ejecutar(m.name, args);
        if (dc.readyState !== 'open') return;
        dc.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: m.call_id, output: JSON.stringify(out) } }));
        dc.send(JSON.stringify({ type: 'response.create' }));
        break;
      }
      case 'error': subtitulo(nombreIA(), 'Error de voz: ' + (m.error?.message || '')); break;
    }
  };
  dc.onopen = () => { estadoLlamada('hablando'); dc.send(JSON.stringify({ type: 'response.create', response: { instructions: `Saluda diciendo exactamente: «${hola()}, ¿cómo estás? ¿En qué te puedo ayudar?»` } })); };
  const oferta = await pc.createOffer();
  await pc.setLocalDescription(oferta);
  const r = await fetch(s.url || 'https://api.openai.com/v1/realtime/calls', { method: 'POST', body: oferta.sdp, headers: { Authorization: `Bearer ${s.clave}`, 'Content-Type': 'application/sdp' } });
  if (!r.ok) throw new Error('El servicio de voz no respondió (' + r.status + ').');
  await pc.setRemoteDescription({ type: 'answer', sdp: await r.text() });
  l.alMudo = (m) => mic.getAudioTracks().forEach((t) => (t.enabled = !m));
  const fin = setTimeout(() => { subtitulo(nombreIA(), 'Llevamos 10 minutos; cuelgo para cuidar el consumo. Puedes volver a llamarme.'); setTimeout(colgar, 2500); }, 10 * 60000);
  l.cerrar = () => { clearTimeout(fin); cancelAnimationFrame(raf); try { dc.close(); } catch {} pc.close(); mic.getTracks().forEach((t) => t.stop()); audio.srcObject = null; ctx?.close().catch(() => {}); };
  return l;
}

// Para la función del servidor y las pruebas
export { DEFINICIONES };
