// Validación de lo que llega del teléfono. Respuestas en el idioma de la app.
import { hoyLima } from './lima.js'
const manana = () => hoyLima(new Date(Date.now() + 864e5))
export const MAX_MONTO = 99999.99
export const MAX_DESC = 120

export function montoValido(v) {
  const n = typeof v === 'number' ? v : Number(v)
  if (typeof v === 'boolean' || Array.isArray(v) || !Number.isFinite(n) || n < 0.01 || n > MAX_MONTO) return null
  // Más de dos decimales se rechaza (antes 0.004 se guardaba como un viaje de S/ 0.00)
  if (Math.abs(Math.round(n * 100) - n * 100) > 1e-6) return null
  return Math.round(n * 100) / 100
}
/** Acepta «AAAA-MM-DD» o una fecha ISO; la guarda como el día de Lima a mediodía. */
export function fechaValida(v) {
  if (v === undefined || v === null || v === '') return undefined
  const s = String(v)
  const dia = /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null
  if (!dia) return null
  const d = new Date(`${dia}T12:00:00-05:00`)
  if (Number.isNaN(d.getTime()) || dia < '2020-01-01' || dia > manana()) return null
  return `${dia}T12:00:00-05:00`
}
export function descValida(v) {
  if (v === undefined || v === null) return ''
  if (typeof v !== 'string') return null
  return String(v).replace(/\s+/g, ' ').trim().slice(0, MAX_DESC)
}
export const idValido = (v) => (/^\d{1,10}$/.test(String(v)) ? Number(v) : null)
