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
export function limiteIntentos(req, res, next) {
  const ip = req.ip || 'sin-ip', ahora = Date.now()
  const lista = (fallos.get(ip) || []).filter((t) => ahora - t < VENTANA)
  if (lista.length >= MAX) { fallos.set(ip, lista); return res.status(429).json({ error: 'Demasiados intentos. Prueba en unos minutos.' }) }
  lista.push(ahora); fallos.set(ip, lista)
  req.limpiarFallos = () => fallos.delete(ip)
  next()
}
// Que el mapa no crezca para siempre con IPs viejas
setInterval(() => { const ahora = Date.now(); for (const [ip, l] of fallos) if (!l.some((t) => ahora - t < VENTANA)) fallos.delete(ip) }, VENTANA).unref()
