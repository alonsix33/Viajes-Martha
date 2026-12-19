import { aNumero } from './dinero'
import { diaDe, hoyLima } from './lima'

/**
 * El historial en CSV para abrir en Excel o Numbers.
 * Arregla el error de antes: el monto llegaba como texto y `toFixed` reventaba.
 * Comillas internas escapadas, BOM para que Excel lea las tildes, fecha de Lima.
 */
// Una descripción que empieza con = + - @ se abriría como fórmula en Excel: se le antepone un apóstrofo
const celda = (v) => { let t = String(v ?? ''); if (/^[=+\-@]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"` }
export function historialCsv(movimientos) {
  const filas = movimientos.map((t) => {
    const [y, m, d] = diaDe(t.date).split('-')
    return [`${d}/${m}/${y}`, t.type === 'gasto' ? 'Viaje' : 'Depósito', aNumero(t.amount).toFixed(2), t.description || ''].map(celda).join(',')
  })
  return '\uFEFF' + [['Fecha', 'Tipo', 'Monto (S/)', 'Descripción'].map(celda).join(','), ...filas].join('\r\n')
}
export const nombreCsv = (hoy = hoyLima()) => `taxi-martha-${hoy}.csv`
