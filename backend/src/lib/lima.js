// Hora de Lima en el servidor (Railway corre en hora universal).
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' })
export const hoyLima = (ahora = new Date()) => fmt.format(ahora)
export const mesLima = (ahora = new Date()) => { const [y, m] = hoyLima(ahora).split('-').map(Number); return { year: y, month: m } }
/** Un día guardado a mediodía de Lima: lejos de la medianoche, ninguna conversión lo cambia de día. */
export const mediodiaLima = (dia = hoyLima()) => `${dia}T12:00:00-05:00`
