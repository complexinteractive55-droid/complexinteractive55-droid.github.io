// Patito de fondo de las circulares (Fabio, 10-dic-2026: «en las circulares dejemos de fondo un patico… como la silueta», para no
// usar la marca de agua de ningún colegio). Silueta en coordenadas SVG (y hacia abajo), 220 × 166. El ojo es un hueco (va en sentido
// contrario al cuerpo) y el pico gira igual que el cuerpo para que, donde se tocan, no quede hueco. La misma figura la dibujan la
// vista rápida (img/pato.svg), el PDF del demo y el PDF del servidor (supabase/functions/circular-documentos/pato.mjs, copia EXACTA
// de este archivo, lo vigila una prueba).
export const PATO_SVG = 'M60 92 C46 92 30 84 20 70 C18 86 22 104 34 118 C46 150 84 166 124 164 C170 162 202 138 204 108 C206 88 196 74 180 66 C188 58 192 46 190 34 C186 12 166 0 146 2 C120 4 104 24 106 48 C107 58 111 66 117 72 C100 74 80 84 60 92 Z M166 30 C166 33.3 163.3 36 160 36 C156.7 36 154 33.3 154 30 C154 26.7 156.7 24 160 24 C163.3 24 166 26.7 166 30 Z M186 54 C198 58 210 56 218 50 C212 42 198 38 184 40 Z';
export const PATO_ANCHO = 220, PATO_ALTO = 166, PATO_OPACIDAD = 0.07;
// Dónde va en una hoja: centrado, 60 % del ancho, con su centro al 58 % desde arriba (igual que la maqueta aprobada)
export function patoEnHoja(ancho, alto) {
  const escala = (ancho * 0.6) / PATO_ANCHO;
  return { escala, x: (ancho - PATO_ANCHO * escala) / 2, arriba: alto * 0.58 - (PATO_ALTO * escala) / 2 };
}
// Operadores PDF de la silueta en coordenadas SVG (quien los usa pone antes la matriz que voltea la y)
export function patoOperadoresPdf() {
  const t = PATO_SVG.match(/[MCZ]|-?\d+(?:\.\d+)?/g); const o = []; let i = 0;
  while (i < t.length) {
    const c = t[i++];
    if (c === 'M') { o.push(`${t[i]} ${t[i + 1]} m`); i += 2; }
    else if (c === 'C') { o.push(`${t.slice(i, i + 6).join(' ')} c`); i += 6; }
    else if (c === 'Z') o.push('h');
  }
  return o.join(' ') + ' f';
}
// pdf-lib (servidor): se dibuja sobre el membrete y DEBAJO del texto, muy clarito
export function dibujarPato(lib, page) {
  const { width, height } = page.getSize(); const p = patoEnHoja(width, height);
  page.drawSvgPath(PATO_SVG, { x: p.x, y: height - p.arriba, scale: p.escala, color: lib.rgb(0, 0, 0), opacity: PATO_OPACIDAD, borderWidth: 0 });
}
