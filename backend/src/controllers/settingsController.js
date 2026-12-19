import crypto from 'node:crypto'
import { promisify } from 'node:util'
import pool from '../config/database.js'
import { crearSesion } from '../middleware/admin.js'

/** El PIN se guarda como hash (scrypt con sal). Antes estaba en texto plano en la base.
 *  Asíncrono: scryptSync bloqueaba el servidor y una ráfaga de intentos dejaba colgada la app de Marta. */
const scrypt = promisify(crypto.scrypt)
export const hashPin = async (pin, sal = crypto.randomBytes(16).toString('hex')) => `${sal}:${(await scrypt(String(pin), sal, 32)).toString('hex')}`
const coincide = async (pin, guardado) => {
  if (!guardado || !guardado.includes(':')) return false
  const [sal, h] = guardado.split(':')
  const a = Buffer.from((await hashPin(pin, sal)).split(':')[1], 'hex'), b = Buffer.from(h, 'hex')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}
const pinActual = async () => (await pool.query('SELECT pin_hash FROM settings WHERE pin_hash IS NOT NULL ORDER BY id LIMIT 1')).rows[0]?.pin_hash

export const verifyPin = async (req, res) => {
  try {
    const { pin } = req.body ?? {}
    if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) return res.status(401).json({ valid: false, message: 'PIN incorrecto' })
    const guardado = await pinActual()
    if (!guardado) return res.status(500).json({ error: 'No hay PIN configurado' })
    if (!(await coincide(pin, guardado))) return res.status(401).json({ valid: false, message: 'PIN incorrecto' })
    req.limpiarFallos?.()
    res.json({ valid: true, token: await crearSesion() })
  } catch (error) {
    console.error('Error verificando PIN:', error.message)
    res.status(500).json({ error: 'Error al verificar PIN' })
  }
}

export const updatePin = async (req, res) => {
  try {
    const { oldPin, newPin } = req.body ?? {}
    if (typeof newPin !== 'string' || !/^\d{6}$/.test(newPin)) return res.status(400).json({ error: 'El nuevo PIN debe tener 6 dígitos' })
    const guardado = await pinActual()
    // 403, no 401: un 401 en una escritura la app lo lee como «sesión vencida» y saca a Alonso a la entrada
    if (typeof oldPin !== 'string' || !(await coincide(oldPin, guardado))) return res.status(403).json({ error: 'PIN actual incorrecto' })
    await pool.query("UPDATE settings SET pin_hash = $1, pin = '------', updated_at = NOW()", [await hashPin(newPin)])
    // Las demás sesiones abiertas dejan de valer; la de quien lo cambió sigue.
    await pool.query('DELETE FROM admin_sessions WHERE token <> $1', [req.get('X-Admin-Token') ?? ''])
    req.limpiarFallos?.()
    res.json({ message: 'PIN actualizado' })
  } catch (error) {
    console.error('Error cambiando PIN:', error.message)
    res.status(500).json({ error: 'Error al actualizar PIN' })
  }
}
