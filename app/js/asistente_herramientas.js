// Asistente de nodo (Fabio, 10-dic-2026): las CONSULTAS que puede hacer la IA. Solo leen: corren en este equipo con la sesión de la
// persona (la RLS de la base decide qué ve), así la IA nunca tiene acceso directo a la base ni a la llave de servicio. Ninguna marca
// nada como leído, envía, cambia ni borra. Las definiciones (nombre, descripción, parámetros) las usan el cerebro de texto y el de voz;
// la función del servidor (supabase/functions/asistente) tiene su propia copia de las MISMAS definiciones.
import { E, base, perfiles, misAsignaciones } from './estado.js';
import { nombre } from './ui.js';
import { construirAgenda, enBogota, fechaLarga } from './agenda_hoy.js';

export const DEFINICIONES = [
  { name: 'resumen', description: 'Resumen de lo que tiene pendiente la persona ahora: mensajes sin leer, PQRS pendientes, circulares sin leer y sus pendientes según su rol. Úsala para «¿qué tengo?», «¿qué hay de nuevo?» o al saludar.', parameters: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'agenda_de_hoy', description: 'Agenda de hoy (hora de Colombia): clases del horario, eventos del colegio y de su agenda personal, y si el calendario dice que no hay clases.', parameters: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'mensajes_sin_leer', description: 'Lista de los mensajes sin leer de la bandeja de entrada (más reciente primero) con remitente, asunto, fecha y el comienzo del texto.', parameters: { type: 'object', properties: { limite: { type: 'integer', minimum: 1, maximum: 10, description: 'Cuántos (máximo 10). Por defecto 5.' } }, additionalProperties: false } },
  { name: 'leer_mensaje', description: 'Texto completo de un mensaje de la bandeja. Sin id lee el más reciente sin leer. No lo marca como leído.', parameters: { type: 'object', properties: { id: { type: 'string', description: 'id del mensaje (de mensajes_sin_leer). Opcional.' } }, additionalProperties: false } },
  { name: 'pqrs_pendientes', description: 'PQRS (peticiones, quejas, reclamos y sugerencias) que tienen algo para la persona: sin revisar, con mensajes nuevos o respuestas que no ha visto.', parameters: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'circulares', description: 'Circulares publicadas que le llegaron a la persona, las más recientes primero, indicando cuáles no ha leído. Con id devuelve el texto de una circular.', parameters: { type: 'object', properties: { id: { type: 'string', description: 'id de una circular para leer su texto. Opcional.' } }, additionalProperties: false } },
  { name: 'eventos', description: 'Eventos del calendario del colegio entre hoy y los próximos días.', parameters: { type: 'object', properties: { dias: { type: 'integer', minimum: 1, maximum: 60, description: 'Cuántos días hacia adelante. Por defecto 7.' } }, additionalProperties: false } },
  { name: 'novedades_estudiantes', description: 'Solo acudientes: notas, tareas, fallas y llegadas tarde recientes de sus estudiantes (últimos 14 días) y tareas por entregar.', parameters: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'abrir_pantalla', description: 'Abre una pantalla de nodo para la persona (solo navega, no cambia nada). Pantallas: inicio, bandeja, cartelera, circulares, pqrs, calendario, horario, tesoreria, planeaciones, seguimientos, compromisos, procesos, salas, personas, manual, o mensaje/<id>, circular/<id>.', parameters: { type: 'object', properties: { pantalla: { type: 'string' } }, required: ['pantalla'], additionalProperties: false } },
];

const PANTALLAS = /^(inicio|bandeja|cartelera|circulares|pqrs|calendario|horario|tesoreria|planeaciones|seguimientos|compromisos|procesos|salas|personas|manual|ausencias|enviados|(mensaje|circular)\/[0-9a-f-]{8,40})$/;
const quien = (id) => { const p = E.perfiles.get(id); return p ? nombre(p) : 'Alguien del colegio'; };
const corto = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
// El cuerpo de los mensajes y circulares puede traer HTML: a la IA solo le llega el texto
function texto(html) {
  const s = String(html || '');
  if (!/[<&]/.test(s)) return s;
  return new DOMParser().parseFromString(s, 'text/html').body.textContent || '';
}
const hora = (iso) => new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
const hhmm = (min) => { const h = Math.floor(min / 60), m = min % 60, p = h >= 12 ? 'p. m.' : 'a. m.'; return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${p}`; };

async function misEstudiantes() {
  if (E.rol !== 'acudiente') return [];
  const ac = await E.db.select('acudientes', { eq: { colegio_id: E.colegio.id, acudiente_id: E.yo.id } }).catch(() => []);
  const ids = [...new Set(ac.map((a) => a.estudiante_id))];
  await perfiles(ids);
  return ids;
}

async function filasNoLeidas() {
  const filas = await E.db.select('mensaje_destinatarios', { eq: { colegio_id: E.colegio.id, perfil_id: E.yo.id } }).catch(() => []);
  return filas.filter((d) => !d.leido_en && !d.eliminado && !d.archivado);
}
async function mensajesNoLeidos(limite) {
  const filas = await filasNoLeidas();
  if (!filas.length) return [];
  const ahora = new Date().toISOString();
  const msgs = (await E.db.select('mensajes', { in: { id: filas.map((d) => d.mensaje_id) }, order: 'creado_en desc' }))
    .filter((x) => !x.expira_en || x.expira_en > ahora).slice(0, limite);
  await perfiles(msgs.map((x) => x.autor_id));
  return msgs;
}

async function contarPQRS() {
  try { return await (await import('./pantallas/pqrs.js')).contarPendientes(); } catch { return null; }
}
async function circularesMias() {
  const b = await base();
  let circ = await E.db.select('circulares', { eq: { colegio_id: E.colegio.id }, order: 'creado_en desc' }).catch(() => []);
  circ = circ.filter((c) => c.publicada_en && new Date(c.publicada_en) <= new Date());
  if (E.rol !== 'admin') circ = await (await import('./pantallas/circulares.js')).visiblesParaMi(b, circ);
  const leidas = new Set((await E.db.select('circular_lecturas', { eq: { perfil_id: E.yo.id } }).catch(() => [])).map((l) => l.circular_id));
  return circ.map((c) => ({ c, leida: E.rol === 'admin' || leidas.has(c.id) }));
}

async function pendientesDelRol() {
  const c = E.colegio.id, p = {};
  if (E.rol === 'admin') {
    const [plan, aus, cobros, pagos] = await Promise.all([
      E.db.select('planeaciones', { eq: { colegio_id: c, estado: 'enviada' } }).catch(() => []),
      E.db.select('reportes_ausencia', { eq: { colegio_id: c, estado: 'recibido' } }).catch(() => []),
      E.db.select('cobros', { eq: { colegio_id: c } }).catch(() => []),
      E.db.select('pagos', { eq: { colegio_id: c } }).catch(() => []),
    ]);
    const { estadoCobro } = await import('./pantallas/tesoreria.js');
    p.planeaciones_por_revisar = plan.length;
    p.ausencias_por_revisar = aus.length;
    p.cartera_vencida_pesos = cobros.filter((x) => !x.anulado).reduce((s, x) => { const e = estadoCobro(x, pagos, E.colegio); return s + (e.vencido ? e.saldo : 0); }, 0);
  } else if (['profesor', 'director_seccion'].includes(E.rol)) {
    const b = await base();
    const mias = misAsignaciones(b).map((a) => a.id);
    const [tareas, plan] = await Promise.all([
      mias.length ? E.db.select('tareas', { in: { asignacion_id: mias } }).catch(() => []) : [],
      E.db.select('planeaciones', { eq: { colegio_id: c, profesor_id: E.yo.id } }).catch(() => []),
    ]);
    const entregas = tareas.length ? await E.db.select('tarea_entregas', { in: { tarea_id: tareas.map((t) => t.id) } }).catch(() => []) : [];
    p.entregas_por_revisar = entregas.filter((e) => !e.revisada_en).length;
    p.planeaciones_devueltas = plan.filter((x) => x.estado === 'devuelta').map((x) => ({ titulo: x.titulo, comentario: x.comentario || '' }));
    p.planeaciones_en_revision = plan.filter((x) => x.estado === 'enviada').length;
  } else if (E.rol === 'acudiente') {
    const ests = await misEstudiantes();
    const [cobros, pagos] = ests.length ? await Promise.all([
      E.db.select('cobros', { eq: { colegio_id: c }, in: { estudiante_id: ests } }).catch(() => []),
      E.db.select('pagos', { eq: { colegio_id: c }, in: { estudiante_id: ests } }).catch(() => []),
    ]) : [[], []];
    const { estadoCobro } = await import('./pantallas/tesoreria.js');
    const venc = cobros.filter((x) => !x.anulado).map((x) => ({ x, e: estadoCobro(x, pagos, E.colegio) })).filter((y) => y.e.vencido);
    p.pagos_vencidos = venc.map((y) => ({ concepto: y.x.descripcion, estudiante: E.perfiles.get(y.x.estudiante_id)?.nombres || '', saldo_pesos: y.e.saldo }));
  }
  return p;
}

// ---------------------------------------------------------------- Las consultas
const H = {
  async resumen() {
    const [msgs, pqrs, circ, rol] = await Promise.all([filasNoLeidas(), contarPQRS(), circularesMias().catch(() => []), pendientesDelRol().catch(() => ({}))]);
    return {
      persona: nombre(E.yo), rol: E.rol, colegio: E.colegio.nombre, hoy: fechaLarga(enBogota(Date.now()).fecha), hora: enBogota(Date.now()).hhmm,
      mensajes_sin_leer: msgs.length, pqrs_pendientes: pqrs, circulares_sin_leer: circ.filter((x) => !x.leida).length, ...rol,
    };
  },
  async agenda_de_hoy() {
    const b = await base();
    const { fuenteDeHoy } = await import('./pantallas/agenda_docente.js');
    const ests = E.rol === 'acudiente' ? await misEstudiantes() : null;
    const f = fuenteDeHoy(b, ests ? { estudiantes: ests } : {});
    await f.cargar();
    const a = construirAgenda({ ahora: f.ahora(), ...f.datos, etiquetar: f.etiquetar });
    return {
      fecha: fechaLarga(a.fecha), ahora: hhmm(enBogota(f.ahora()).min), nota: a.nota || null,
      todo_el_dia: a.todoElDia.map((x) => x.titulo),
      items: a.items.map((x) => ({ desde: hhmm(x.ini), hasta: x.sinFin ? null : hhmm(x.fin), que: x.titulo, detalle: x.sub || '', tipo: x.descanso ? 'descanso' : x.tipo, ...(x.actual ? { ahora: true } : {}), ...(x.siguiente ? { siguiente: true } : {}) })),
    };
  },
  async mensajes_sin_leer({ limite = 5 } = {}) {
    const total = (await filasNoLeidas()).length;
    const msgs = await mensajesNoLeidos(Math.min(10, Math.max(1, Number(limite) || 5)));
    return { total, mensajes: msgs.map((x) => ({ id: x.id, de: quien(x.autor_id), asunto: x.asunto, cuando: hora(x.creado_en), inicio: corto(texto(x.cuerpo), 160) })) };
  },
  async leer_mensaje({ id } = {}) {
    let x;
    if (id) x = (await E.db.select('mensajes', { eq: { id } }).catch(() => []))[0];
    else x = (await mensajesNoLeidos(1))[0];
    if (!x) return { error: id ? 'No encontré ese mensaje en tu bandeja.' : 'No tienes mensajes sin leer.' };
    await perfiles([x.autor_id]);
    return { id: x.id, de: quien(x.autor_id), asunto: x.asunto, cuando: hora(x.creado_en), texto: corto(texto(x.cuerpo), 2500), nota: 'No se marcó como leído.' };
  },
  async pqrs_pendientes() {
    const m = await import('./pantallas/pqrs.js');
    const yo = await E.db.rpc('pqrs_yo', { p_colegio: E.colegio.id });
    const vistas = ['mias', ...(yo.admin ? ['supervision'] : yo.gerencia ? ['gerencia'] : []), ...(yo.areas?.some((a) => a.clave !== 'gerencia') ? ['area'] : [])];
    const listas = await Promise.all(vistas.map((v) => E.db.rpc('pqrs_listar', { p_colegio: E.colegio.id, p_vista: v }).catch(() => [])));
    const vistos = new Set(), casos = [];
    listas.forEach((l, i) => l.forEach((x) => {
      if (!m.pendiente(x, vistas[i]) || vistos.has(x.id)) return;
      vistos.add(x.id);
      casos.push({ consecutivo: x.consecutivo, tipo: x.tipo, asunto: x.asunto, estado: String(x.estado || '').replace(/_/g, ' '), cuando: hora(x.creado_en), bandeja: vistas[i] === 'mias' ? 'mis PQRS' : vistas[i] });
    }));
    return { total: casos.length, casos: casos.slice(0, 10) };
  },
  async circulares({ id } = {}) {
    const todas = await circularesMias();
    if (id) {
      const y = todas.find((z) => z.c.id === id);
      if (!y) return { error: 'No encontré esa circular.' };
      return { id, numero: y.c.numero || null, titulo: y.c.titulo, publicada: hora(y.c.publicada_en), texto: corto(texto(y.c.cuerpo), 2500) };
    }
    return { sin_leer: todas.filter((x) => !x.leida).length, circulares: todas.slice(0, 6).map(({ c, leida }) => ({ id: c.id, numero: c.numero || null, titulo: c.titulo, publicada: hora(c.publicada_en), leida })) };
  },
  async eventos({ dias = 7 } = {}) {
    const n = Math.min(60, Math.max(1, Number(dias) || 7));
    const desde = new Date(); desde.setHours(0, 0, 0, 0);
    const hasta = new Date(desde.getTime() + (n + 1) * 864e5);
    const evs = (await E.db.select('eventos', { eq: { colegio_id: E.colegio.id } }).catch(() => []))
      .filter((e) => new Date(e.inicio) >= desde && new Date(e.inicio) < hasta).sort((a, z) => (a.inicio > z.inicio ? 1 : -1));
    return { dias: n, eventos: evs.slice(0, 15).map((e) => ({ titulo: e.titulo, cuando: e.todo_el_dia ? fechaLarga(enBogota(e.inicio).fecha) + ' (todo el día)' : hora(e.inicio), lugar: e.lugar || null, tipo: e.tipo || null })) };
  },
  async novedades_estudiantes() {
    if (E.rol !== 'acudiente') return { error: 'Esta consulta es solo para acudientes.' };
    const ests = await misEstudiantes();
    if (!ests.length) return { estudiantes: [] };
    const b = await base();
    const desde = new Date(Date.now() - 14 * 864e5).toISOString();
    const mats = (await E.db.select('matriculas', { in: { estudiante_id: ests } })).filter((x) => x.estado === 'activa');
    const asigDe = (e) => b.asignaciones.filter((a) => mats.some((mt) => mt.estudiante_id === e && mt.curso_id === a.curso_id)).map((a) => a.id);
    const todas = [...new Set(ests.flatMap(asigDe))];
    const [cal, tareas, asis] = await Promise.all([
      E.db.select('calificaciones', { in: { estudiante_id: ests } }).catch(() => []),
      todas.length ? E.db.select('tareas', { in: { asignacion_id: todas } }).catch(() => []) : [],
      E.db.select('asistencia', { in: { estudiante_id: ests } }).catch(() => []),
    ]);
    const recientes = cal.filter((x) => x.actualizado_en >= desde);
    const acts = recientes.length ? await E.db.select('actividades', { in: { id: [...new Set(recientes.map((c) => c.actividad_id))] } }).catch(() => []) : [];
    const materia = (asig) => b.materiaPorId.get(b.asignacionPorId.get(asig)?.materia_id)?.nombre || '';
    const ahora = new Date().toISOString();
    return {
      estudiantes: ests.map((e) => ({
        nombre: nombre(E.perfiles.get(e)),
        notas_recientes: recientes.filter((c) => c.estudiante_id === e).map((c) => { const a = acts.find((z) => z.id === c.actividad_id); return a ? { materia: materia(a.asignacion_id), actividad: a.nombre, nota: c.valor } : null; }).filter(Boolean).slice(0, 8),
        tareas_por_entregar: tareas.filter((t) => asigDe(e).includes(t.asignacion_id) && t.entrega_en && t.entrega_en >= ahora && (!t.publicada_en || t.publicada_en <= ahora))
          .sort((a, z) => (a.entrega_en > z.entrega_en ? 1 : -1)).slice(0, 6).map((t) => ({ materia: materia(t.asignacion_id), tarea: t.titulo, entregar: hora(t.entrega_en) })),
        fallas_y_tardes: asis.filter((x) => x.estudiante_id === e && x.fecha >= desde.slice(0, 10) && ['ausente', 'tarde'].includes(x.estado)).map((x) => ({ fecha: x.fecha, estado: x.estado, materia: materia(x.asignacion_id) })).slice(0, 8),
      })),
    };
  },
  async abrir_pantalla({ pantalla } = {}) {
    const p = String(pantalla || '').replace(/^#?\/?/, '').trim();
    if (!PANTALLAS.test(p)) return { error: 'Esa pantalla no existe o no la puedo abrir.' };
    location.hash = '#/' + p;
    return { abierta: p };
  },
};

// Corre una consulta pedida por la IA. Los errores vuelven como texto (la IA los explica); nunca rompen la conversación.
export async function ejecutar(nombreH, args) {
  const f = H[nombreH];
  if (!f) return { error: 'Consulta desconocida: ' + nombreH };
  if (E.rol === 'estudiante') return { error: 'El asistente no está disponible para estudiantes.' };
  try { return await f(args && typeof args === 'object' ? args : {}); }
  catch (e) { return { error: 'No se pudo consultar: ' + (e.message || e) }; }
}

// Lo que la asistente vigila para avisar (sin IA: son los mismos contadores del menú)
export async function foto() {
  const [filas, pqrs, circ] = await Promise.all([filasNoLeidas(), contarPQRS(), circularesMias().catch(() => [])]);
  return { mensajes: filas.length, idsMensajes: filas.map((d) => d.mensaje_id), pqrs: pqrs ?? 0, circulares: circ.filter((x) => !x.leida).length, idsCirculares: circ.filter((x) => !x.leida).map((x) => x.c.id) };
}
export async function ultimoMensaje(ids) {
  const msgs = ids?.length ? await E.db.select('mensajes', { in: { id: ids }, order: 'creado_en desc' }).catch(() => []) : [];
  const x = msgs[0];
  if (!x) return null;
  await perfiles([x.autor_id]);
  return { id: x.id, de: quien(x.autor_id), asunto: x.asunto };
}
