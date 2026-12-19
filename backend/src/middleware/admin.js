import crypto from 'node:crypto'
import pool from '../config/database.js'

/**
 * Sesión de administrador. Antes el PIN solo protegía la pantalla: la API aceptaba
 * escrituras de cualquiera. Ahora verificar el PIN entrega un permiso que se guarda
 * en el teléfono de Alonso y que exigen todas las escrituras.
 */
const VIGENCIA_DIAS = 365

export async function crearSesion() {
  const token = crypto.randomBytes(32).toString('hex')
  await pool.query('INSERT INTO admin_sessions (token) VALUES ($1)', [token])
  return token
}

export async function exigirAdmin(req, res, next) {
  try {
    const token = req.get('X-Admin-Token')
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return res.status(401).json({ error: 'Hace falta ingresar el PIN' })
    const r = await pool.query(`SELECT 1 FROM admin_sessions WHERE token = $1 AND created_at > NOW() - INTERVAL '${VIGENCIA_DIAS} days'`, [token])
    if (r.rowCount === 0) return res.status(401).json({ error: 'La sesión venció; vuelve a ingresar el PIN' })
    next()
  } catch (e) {
    console.error('Error revisando la sesión:', e.message)
    res.status(500).json({ error: 'Error al revisar la sesión' })
  }
}

/**
 * Límite de intentos de PIN por IP: 5 en 15 minutos. En memoria: basta para una app de dos personas.
 * El intento se anota AL ENTRAR (antes se anotaba al fallar, después de revisar el PIN, y una
 * ráfaga en paralelo pasaba entera el chequeo); un PIN correcto borra la cuenta.
 */
const fallos = new Map()
const VENTANA = 15 * 60 * 1000, MAX = 5
// Tope para todas las IPs juntas: si el proxy no entrega la IP real (o alguien la falsea en
// X-Forwarded-For), el límite por IP no sirve. Solo frena entradas nuevas: el permiso de
// Alonso ya guardado en su teléfono sigue valiendo.
export const MAX_GLOBAL = 30
/** `grupo` separa contadores: cambiar el PIN no gasta los intentos de entrar. */
export const limiteIntentos = (grupo = 'entrar') => (req, res, next) => {
  const ip = `${grupo}:${req.ip || 'sin-ip'}`, global = `${grupo}:*`, ahora = Date.now()
  const lista = (fallos.get(ip) || []).filter((t) => ahora - t < VENTANA)
  const todos = (fallos.get(global) || []).filter((t) => ahora - t < VENTANA)
  if (todos.length === MAX_GLOBAL) console.warn(`Tope global de intentos de PIN alcanzado (${grupo}). Se libera solo en 15 min o al reiniciar el servidor.`)
  if (lista.length >= MAX || todos.length >= MAX_GLOBAL) { fallos.set(ip, lista); fallos.set(global, todos); return res.status(429).json({ error: 'Demasiados intentos. Prueba en unos minutos.' }) }
  lista.push(ahora); todos.push(ahora); fallos.set(ip, lista); fallos.set(global, todos)
  // El PIN correcto borra la cuenta de esa IP y su intento en el total
  req.limpiarFallos = () => { fallos.delete(ip); const arr = fallos.get(global); const i = arr ? arr.lastIndexOf(ahora) : -1; if (i !== -1) arr.splice(i, 1) }
  next()
}
// Que el mapa no crezca para siempre con IPs viejas
setInterval(() => { const ahora = Date.now(); for (const [ip, l] of fallos) if (!l.some((t) => ahora - t < VENTANA)) fallos.delete(ip) }, VENTANA).unref()
