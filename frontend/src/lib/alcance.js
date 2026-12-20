/**
 * «Alcanza para N viajes»: variante del modelo de Electra (lo reciente pesa más).
 *
 * 1. Costo base: promedio ponderado de los viajes; cada uno pesa la mitad cada 30 días.
 * 2. Un viaje caro y suelto (el dentista, el aeropuerto) se recorta a 1,6 veces el viaje
 *    típico (mediana ponderada): cuenta, pero no manda. Si es habitual (más del 20 % de los
 *    viajes, p. ej. una ida larga de 25 junto a las cortas de 8), no se recorta: el tope
 *    nunca baja del percentil 80. Antes esa mezcla prometía 10 viajes donde alcanzaban 7.
 * 3. Tendencia por ventanas, no por viajes sueltos: se compara el viaje típico (promedio
 *    de los montos ya recortados, sin el 25 % de cada extremo) de los últimos 21 días con el de los 21 a 90 anteriores.
 *    Solo si las dos ventanas tienen al menos 5 viajes y la diferencia pasa del 10 % (también
 *    entre las medianas), el costo se mueve hacia el precio de ahora (mitad y mitad). Con
 *    menos de ~1 viaje cada 4 días no hay 5 en la ventana y una subida no se detecta.
 * Días de Lima («AAAA-MM-DD»). Se ignoran montos ≤ 0 y fechas futuras.
 * Casos límite en lib/__tests__/alcance.test.js.
 */
const MEDIA_VIDA = 30, TOPE = 1.6, VENTANA = 21, PREVIA = 90, MINIMO = 5, UMBRAL = 0.1
const num = (dia) => { const [y, m, d] = dia.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5) }

function medianaPonderada(xs) {
  const o = [...xs].sort((a, b) => a.v - b.v); const total = o.reduce((s, x) => s + x.w, 0); let acc = 0
  for (const x of o) { acc += x.w; if (acc >= total / 2) return x.v }
  return o[o.length - 1].v
}
function percentilPonderado(xs, p) {
  const o = [...xs].sort((a, b) => a.v - b.v); const total = o.reduce((s, x) => s + x.w, 0); let acc = 0
  for (const x of o) { acc += x.w; if (acc >= total * p) return x.v }
  return o[o.length - 1].v
}
function mediana(xs) { const o = xs.map((x) => x.v).sort((a, b) => a - b), k = o.length >> 1; return o.length % 2 ? o[k] : (o[k - 1] + o[k]) / 2 }
function centro(xs) {
  const o = xs.map((x) => x.v).sort((a, b) => a - b); const k = Math.floor(o.length * 0.25)
  const m = o.slice(k, o.length - k); return m.reduce((s, v) => s + v, 0) / m.length
}

/** Hasta dónde cuenta un viaje caro y suelto: 1,6 veces el típico, nunca menos que el percentil 80. */
const topeDe = (xs) => Math.max(medianaPonderada(xs) * TOPE, percentilPonderado(xs, 0.8))

/** @param {{monto:number, dia:string}[]} viajes */
export function alcance(saldo, viajes, hoy) {
  const h = num(hoy)
  const xs = viajes
    .filter((v) => v.monto > 0 && /^\d{4}-\d{2}-\d{2}$/.test(v.dia) && num(v.dia) <= h)
    .map((v) => ({ v: v.monto, edad: h - num(v.dia), w: Math.pow(0.5, (h - num(v.dia)) / MEDIA_VIDA) }))
  if (xs.length < 3) return { suficiente: false, viajes: null }
  const tope = topeDe(xs)
  const rec = xs.map((x) => ({ ...x, v: Math.min(x.v, tope) }))
  const pesos = rec.reduce((s, x) => s + x.w, 0)
  let costo = rec.reduce((s, x) => s + x.w * x.v, 0) / pesos
  const ahora = rec.filter((x) => x.edad < VENTANA), antes = rec.filter((x) => x.edad >= VENTANA && x.edad < PREVIA)
  let tendencia = 0
  if (ahora.length >= MINIMO && antes.length >= MINIMO) {
    tendencia = centro(ahora) / centro(antes) - 1
    const tm = mediana(ahora) / mediana(antes) - 1 // la mediana confirma (y por más de S/ 1: 8 contra 9 es ruido); con dos tarifas, el promedio solo salta
    if (Math.abs(tendencia) > UMBRAL && Math.abs(tm) > UMBRAL && Math.abs(mediana(ahora) - mediana(antes)) > 1 && Math.sign(tm) === Math.sign(tendencia)) costo = (costo + centro(ahora)) / 2
  }
  return { suficiente: true, costo, tendencia, viajes: Math.floor(Math.max(0, saldo) / costo + 1e-9) }
}

/** Lo que se lee, redondeado siempre hacia abajo. Es un promedio, no una garantía: si los
 *  próximos viajes salen más caros que lo habitual, alcanza para menos. `null` si no se muestra. */
export function textoAlcance(r, saldo) {
  if (!(saldo > 0) || !r.suficiente) return null
  const n = r.viajes
  if (n < 1) return 'menos de 1 viaje'
  if (n === 1) return '1 viaje'
  if (n < 20) return `${n} viajes`
  if (n < 100) return `unos ${Math.floor(n / 5) * 5} viajes`
  if (n < 1000) return `unos ${Math.floor(n / 10) * 10} viajes`
  return `más de ${(Math.floor(n / 1000) * 1000).toLocaleString('en-US')} viajes`
}

/* ── «Te alcanza para…»: la frase que lee Martha ─────────────────────────────────────────
 * Con pocos viajes por delante (hasta 9 según el costo típico), se simulan 4,000 secuencias de
 * próximos viajes sacadas de los suyos, con más peso lo reciente (media vida de 30 días) y con los
 * viajes caros y sueltos recortados igual que en alcance(). Se cuenta cuántos entran en el saldo:
 * el número más frecuente es la moda; qué tan seguido sale, su seguridad.
 * Probado con este mismo código contra el historial real de Martha de 2026 (ver el commit).
 * El azar tiene semilla fija y los viajes se ordenan antes de sortear: los mismos datos dan la
 * misma frase en cualquier teléfono, lleguen en el orden que lleguen.
 * Por encima, la frase dice «unos N» y basta el costo típico (y no carga el teléfono). */
export const SIMULAR_HASTA = 7, SIMULAR_SI_BASE_HASTA = 9, SIMULACIONES = 4000, SEGURIDAD_MINIMA = 0.6
const MAX_VIAJES_SIMULADOS = 500

/** Reparto de cuántos viajes entran: [[viajes, probabilidad], …] de menor a mayor, o null. */
export function simularViajes(saldo, viajes, hoy, n = SIMULACIONES) {
  const h = num(hoy)
  const xs = viajes.filter((v) => v.monto > 0 && /^\d{4}-\d{2}-\d{2}$/.test(v.dia) && num(v.dia) <= h)
    .map((v) => ({ v: v.monto, dia: v.dia, w: Math.pow(0.5, (h - num(v.dia)) / MEDIA_VIDA) }))
    .sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : a.v - b.v)) // el orden de llegada no cambia nada
  if (xs.length < 5 || !(saldo > 0)) return null
  const tope = topeDe(xs) // un ajuste o un viaje carísimo no se sortea entero (como en alcance)
  // pesos acumulados: sacar un viaje es una búsqueda binaria (el iPhone 7 lo agradece)
  const acum = []; let tot = 0
  for (const x of xs) { tot += x.w; acum.push(tot) }
  let x = 7 // semilla fija (Park–Miller)
  const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647
  const saca = () => { const r = rnd() * tot; let lo = 0, hi = acum.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (acum[mid] >= r) hi = mid; else lo = mid + 1 } return Math.min(xs[lo].v, tope) }
  const cuenta = new Map()
  for (let i = 0; i < n; i++) { let q = saldo, k = 0; for (;;) { const m = saca(); if (q + 1e-9 < m) break; q -= m; k++; if (k >= MAX_VIAJES_SIMULADOS) break } cuenta.set(k, (cuenta.get(k) || 0) + 1) }
  return [...cuenta.entries()].sort((a, b) => a[0] - b[0]).map(([k, c]) => [k, c / n])
}

/** Lo que va en la tarjeta: el costo típico y, con pocos viajes, la simulación (moda, seguridad, vecino). */
export function alcanceMartha(saldo, viajes, hoy) {
  const base = alcance(saldo, viajes, hoy)
  // El corte lo decide la simulación, no el costo típico: se simula con margen (hasta 9) y la
  // simulación dice si son pocos. Así la frase no cambia de un día a otro sin viajes nuevos.
  if (!base.suficiente || !(saldo > 0) || base.viajes > SIMULAR_SI_BASE_HASTA) return { ...base, moda: base.viajes, seguridad: null, vecino: null }
  const d = simularViajes(saldo, viajes, hoy)
  if (!d) return { ...base, moda: base.viajes, seguridad: null, vecino: null }
  const { moda, seguridad, vecino } = elegir(d)
  return { ...base, viajes: moda, moda, seguridad, vecino }
}

/** Del reparto, el número más probable (en empate, el menor: no promete de más), qué tan seguido sale,
 *  y el segundo número: hacia donde hay más probabilidad (toda la cola, no solo el vecino); en empate, hacia abajo. */
export function elegir(d) {
  const [moda, seguridad] = d.reduce((a, b) => (b[1] > a[1] ? b : a))
  const abajo = d.filter(([k]) => k < moda).reduce((s, [, p]) => s + p, 0)
  const arriba = d.filter(([k]) => k > moda).reduce((s, [, p]) => s + p, 0)
  return { moda, seguridad, vecino: moda > 0 && abajo >= arriba ? moda - 1 : moda + 1 }
}

const viajeS = (n) => (n === 1 ? '1 viaje' : `${n} viajes`)
/** La frase en dos partes, {antes, fuerte} («Te alcanza para» + «2 o 3 viajes»), o null si no se muestra.
 *  Como se lo diría alguien: seguro → un número; con duda → los dos más probables. Nunca promete
 *  un viaje que lo más probable es que no alcance. */
export function fraseAlcance(r, saldo) {
  if (!(saldo > 0) || !r?.suficiente || r.moda == null) return null
  const n = r.moda
  if (n >= 20) return { antes: 'Te alcanza para', fuerte: 'muchos viajes' }
  const seguro = r.seguridad == null || r.seguridad >= SEGURIDAD_MINIMA
  if (n > SIMULAR_HASTA) return { antes: 'Te alcanza para', fuerte: `unos ${seguro ? n : Math.min(n, r.vecino)} viajes` }
  if (n === 0) return seguro ? { antes: 'No te alcanza', fuerte: 'para un viaje' } : { antes: 'Quizás no alcance', fuerte: 'para un viaje' }
  if (seguro) return { antes: 'Te alcanza para', fuerte: viajeS(n) }
  const lo = Math.min(n, r.vecino), hi = Math.max(n, r.vecino)
  if (lo === 0) return { antes: 'Te alcanza', fuerte: 'justito para 1 viaje' } // lo más probable es 1; puede que ninguno
  return { antes: 'Te alcanza para', fuerte: `${lo} o ${hi} viajes` }
}
