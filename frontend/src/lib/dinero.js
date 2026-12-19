/**
 * Montos en soles. La base los devuelve como texto («12.00»): todo pasa por
 * `aNumero` antes de sumar o formatear. Ese era el error del CSV roto.
 */
export const aNumero = (v) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0 }

/** «2,505.00» */
export const formato = (v) => Math.abs(aNumero(v)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Las piezas de un monto para componerlo como tipografía: signo, enteros y céntimos. */
export const piezas = (v) => { const n = aNumero(v); const [entero, cent] = formato(n).split('.'); return { negativo: n < 0, entero, cent } }

/** Texto plano: «S/ 2,505.00» (espacio duro), con «−» si es negativo. */
export const soles = (v) => `${aNumero(v) < 0 ? '−' : ''}S/\u00A0${formato(v)}`

/** Lo que se escribe en el campo de monto: acepta coma o punto, máximo dos decimales. */
export const limpiarMonto = (texto) => {
  let t = String(texto).replace(/S\/\.?/gi, '') // «S/. 25.00»: el punto de «S/.» no es decimal
  // Tres cifras tras el separador nunca son céntimos: «1,200» o «1.200» son mil doscientos
  // (al teclear «1,20» + «0» llega «1.200»; antes se quedaba en 1.20 sin aviso)
  if (/^\s*\d{1,3}[.,]\d{3}\s*$/.test(t)) t = t.replace(/[.,]/, '')
  // «1.200,50» (punto de miles, coma decimal): la coma va al final
  if (/\d\.\d{3},\d{1,2}$/.test(t.trim())) t = t.replace(/\./g, '')
  // Pegado del banco o de Yape: «1,200.00» o «1,200» llevan la coma de miles, no de decimales
  if (/\d,\d{3}(\D|$)/.test(t) && (t.includes('.') || !/,\d{1,2}$/.test(t))) t = t.replace(/,/g, '')
  t = t.replace(',', '.').replace(/[^\d.]/g, '')
  const i = t.indexOf('.')
  if (i !== -1) t = t.slice(0, i + 1) + t.slice(i + 1).replace(/\./g, '').slice(0, 2)
  return t.replace(/^0+(?=\d)/, '')
}
