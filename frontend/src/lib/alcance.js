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

/** @param {{monto:number, dia:string}[]} viajes */
export function alcance(saldo, viajes, hoy) {
  const h = num(hoy)
  const xs = viajes
    .filter((v) => v.monto > 0 && /^\d{4}-\d{2}-\d{2}$/.test(v.dia) && num(v.dia) <= h)
    .map((v) => ({ v: v.monto, edad: h - num(v.dia), w: Math.pow(0.5, (h - num(v.dia)) / MEDIA_VIDA) }))
  if (xs.length < 3) return { suficiente: false, viajes: null }
  const tope = Math.max(medianaPonderada(xs) * TOPE, percentilPonderado(xs, 0.8))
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
