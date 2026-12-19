/**
 * Fechas en hora de Lima, siempre.
 *
 * Antes la app usaba la hora universal: después de las 7 p. m. proponía la
 * fecha de mañana, y un viaje guardado el 18 aparecía como 17. Ahora:
 * - Un día se maneja como texto «AAAA-MM-DD» (el día de Lima), nunca como Date.
 * - Al guardar se manda ese día a las 12:00 de Lima: lejos de la medianoche, así
 *   ninguna conversión lo cambia de día.
 * - Al leer, el día es la parte «AAAA-MM-DD» de lo que guarda la base. Sirve para
 *   lo guardado antes (medianoche UTC del día elegido) y para lo nuevo (mediodía).
 */
export const ZONA = 'America/Lima'

const partes = (fecha) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false })
      .formatToParts(fecha).map((x) => [x.type, x.value]),
  )
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) % 24 }
}

/** El día de hoy en Lima, «AAAA-MM-DD». */
export const hoyLima = (ahora = new Date()) => partes(ahora).dia

/** La hora (0–23) en Lima. */
export const horaLima = (ahora = new Date()) => partes(ahora).hora

/** Buenos días (5–11), buenas tardes (12–18), buenas noches (19–4). */
export const saludo = (ahora = new Date()) => {
  const h = horaLima(ahora)
  return h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches'
}

/** El día de un movimiento tal como lo eligió quien lo anotó. */
export const diaDe = (valor) => String(valor ?? '').slice(0, 10)

/** Lo que se manda al guardar: ese día a mediodía de Lima. */
export const paraGuardar = (dia) => `${dia}T12:00:00-05:00`

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre']
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const desarmar = (dia) => { const [y, m, d] = dia.split('-').map(Number); return { y, m, d, semana: new Date(Date.UTC(y, m - 1, d)).getUTCDay() } }
const may = (t) => t.charAt(0).toUpperCase() + t.slice(1)

/** «Jueves 18» */
export const diaSemana = (dia) => { const { d, semana } = desarmar(dia); return `${may(DIAS[semana])} ${d}` }
/** «18 de diciembre» */
export const diaMes = (dia) => { const { d, m } = desarmar(dia); return `${d} de ${MESES[m - 1]}` }
/** «Jueves 18 de diciembre» */
export const diaLargo = (dia) => `${diaSemana(dia)} de ${MESES[desarmar(dia).m - 1]}`
/** «Diciembre 2026» */
export const mesAnio = (dia) => { const { y, m } = desarmar(dia); return `${may(MESES[m - 1])} ${y}` }
/** «Hoy, jueves 18 de diciembre» o «Ayer, …» o «Jueves 18 de diciembre» */
export const diaConHoy = (dia, hoy = hoyLima()) => {
  const dif = (Date.UTC(...hoy.split('-').map((n, i) => (i === 1 ? n - 1 : +n))) - Date.UTC(...dia.split('-').map((n, i) => (i === 1 ? n - 1 : +n)))) / 864e5
  const largo = diaLargo(dia)
  return dif === 0 ? `Hoy, ${largo.charAt(0).toLowerCase()}${largo.slice(1)}` : dif === 1 ? `Ayer, ${largo.charAt(0).toLowerCase()}${largo.slice(1)}` : largo
}
/** Hora corta de Lima para «lo que ves es de las 9:40 a. m.» */
export const horaCorta = (fecha) => new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, hour: 'numeric', minute: '2-digit', hour12: true }).format(fecha)

/** «Lo que ves es de las 7:30 p. m.» solo si es de hoy; si no, con el día (antes parecía de hoy). */
export function textoGuardado(en, ahora = new Date()) {
  if (!Number.isFinite(en)) return 'Lo que ves es de la última vez que hubo señal.'
  const d = new Date(en), dia = hoyLima(d), hoy = hoyLima(ahora)
  const h = horaCorta(d).replace(/\.$/, '')
  const hora = (h.startsWith('1:') ? 'la ' : 'las ') + h // «de la 1:05», «de las 2:05»
  const ayer = hoyLima(new Date(ahora.getTime() - 864e5))
  const cuando = dia === hoy ? `de ${hora}` : dia === ayer ? `de ayer a ${hora}` : `del ${diaMes(dia)}`
  return `Lo que ves es ${cuando}.`
}
