import pool from '../config/database.js'
import { mesLima, mediodiaLima } from '../lib/lima.js'
import { descValida, fechaValida, idValido, montoValido } from '../lib/validar.js'

const emitir = (req, evento, data) => { const io = req.app.get('io'); if (io) io.emit(evento, data) }

export const getAllTransactions = async (req, res) => {
  try {
    const { month, year } = req.query
    const params = []
    let q = 'SELECT * FROM transactions'
    if (month && year) {
      const m = Number(month), y = Number(year)
      if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(y)) return res.status(400).json({ error: 'Mes o año inválido' })
      q += ' WHERE EXTRACT(MONTH FROM date) = $1 AND EXTRACT(YEAR FROM date) = $2'; params.push(m, y)
    }
    q += ' ORDER BY date DESC, created_at DESC, id DESC'
    res.json((await pool.query(q, params)).rows)
  } catch (e) { console.error('Error listando movimientos:', e.message); res.status(500).json({ error: 'Error al obtener transacciones' }) }
}

export const getTransactionById = async (req, res) => {
  const id = idValido(req.params.id)
  if (id === null) return res.status(400).json({ error: 'Id inválido' })
  try {
    const r = await pool.query('SELECT * FROM transactions WHERE id = $1', [id])
    if (r.rowCount === 0) return res.status(404).json({ error: 'Transacción no encontrada' })
    res.json(r.rows[0])
  } catch (e) { console.error(e.message); res.status(500).json({ error: 'Error al obtener transacción' }) }
}

export const createTransaction = async (req, res) => {
  try {
    const { type, amount, description, date } = req.body ?? {}
    // «Deshacer» devuelve un movimiento que ya existía: no se le exigen las reglas de lo nuevo
    // (viajes antiguos con descripción corta o de antes de 2020), y Marta no recibe «Se depositó».
    const restaurado = req.body?.restaurado === true
    if (type !== 'ingreso' && type !== 'gasto') return res.status(400).json({ error: 'Tipo debe ser "ingreso" o "gasto"' })
    const monto = montoValido(amount)
    if (monto === null) return res.status(400).json({ error: 'El monto debe ser mayor a 0 y menor a 100,000' })
    const desc = descValida(description)
    if (desc === null) return res.status(400).json({ error: 'Descripción inválida' })
    if (type === 'gasto' && desc.length < 3 && !restaurado) return res.status(400).json({ error: 'Describe el viaje (mínimo 3 letras)' })
    const fecha = fechaValida(date, restaurado ? '1990-01-01' : undefined)
    if (fecha === null) return res.status(400).json({ error: 'Fecha inválida' })
    const r = await pool.query('INSERT INTO transactions (type, amount, description, date) VALUES ($1, $2, $3, $4) RETURNING *',
      [type, monto, desc || (type === 'ingreso' ? 'Depósito' : desc), fecha ?? mediodiaLima()])
    emitir(req, 'transaction:created', restaurado ? { ...r.rows[0], restaurado: true } : r.rows[0])
    res.status(201).json(r.rows[0])
  } catch (e) { console.error('Error creando movimiento:', e.message); res.status(500).json({ error: 'Error al crear transacción' }) }
}

export const updateTransaction = async (req, res) => {
  const id = idValido(req.params.id)
  if (id === null) return res.status(400).json({ error: 'Id inválido' })
  try {
    const { type, amount, description, date } = req.body ?? {}
    const actual = (await pool.query('SELECT * FROM transactions WHERE id = $1', [id])).rows[0]
    if (!actual) return res.status(404).json({ error: 'Transacción no encontrada' })
    if (type !== undefined && type !== 'ingreso' && type !== 'gasto') return res.status(400).json({ error: 'Tipo debe ser "ingreso" o "gasto"' })
    const monto = amount === undefined ? undefined : montoValido(amount)
    if (monto === null) return res.status(400).json({ error: 'El monto debe ser mayor a 0 y menor a 100,000' })
    // Un movimiento antiguo (o restaurado) anterior a 2020 se puede editar si no se le cambia el día
    const diaActual = actual.date ? String(actual.date).slice(0, 10) : null
    let fecha = fechaValida(date)
    if (fecha === null && fechaValida(date, '1990-01-01')?.slice(0, 10) === diaActual) fecha = fechaValida(date, '1990-01-01')
    if (fecha === null) return res.status(400).json({ error: 'Fecha inválida' })
    const tipoFinal = type ?? actual.type
    const desc = description === undefined ? undefined : descValida(description)
    if (desc === null) return res.status(400).json({ error: 'Descripción inválida' })
    if (tipoFinal === 'gasto' && (desc ?? actual.description ?? '').length < 3) return res.status(400).json({ error: 'Describe el viaje (mínimo 3 letras)' })
    const r = await pool.query(
      `UPDATE transactions SET type = COALESCE($1, type), amount = COALESCE($2, amount), description = COALESCE($3, description), date = COALESCE($4, date) WHERE id = $5 RETURNING *`,
      [type ?? null, monto ?? null, desc === undefined ? null : (desc || (tipoFinal === 'ingreso' ? 'Depósito' : desc)), fecha ?? null, id])
    emitir(req, 'transaction:updated', r.rows[0])
    res.json(r.rows[0])
  } catch (e) { console.error('Error editando movimiento:', e.message); res.status(500).json({ error: 'Error al actualizar transacción' }) }
}

export const deleteTransaction = async (req, res) => {
  const id = idValido(req.params.id)
  if (id === null) return res.status(400).json({ error: 'Id inválido' })
  try {
    const r = await pool.query('DELETE FROM transactions WHERE id = $1 RETURNING *', [id])
    if (r.rowCount === 0) return res.status(404).json({ error: 'Transacción no encontrada' })
    emitir(req, 'transaction:deleted', { id })
    res.json({ message: 'Transacción eliminada', transaction: r.rows[0] })
  } catch (e) { console.error('Error eliminando movimiento:', e.message); res.status(500).json({ error: 'Error al eliminar transacción' }) }
}

export const getBalance = async (req, res) => {
  try {
    const r = await pool.query(`SELECT COALESCE(SUM(CASE WHEN type = 'ingreso' THEN amount ELSE -amount END), 0) AS balance FROM transactions`)
    res.json({ balance: parseFloat(r.rows[0].balance) })
  } catch (e) { console.error(e.message); res.status(500).json({ error: 'Error al calcular saldo' }) }
}

/** El mes en hora de Lima (antes el servidor, en hora universal, cortaba el mes 5 horas antes). */
export const getCurrentMonthStats = async (req, res) => {
  try {
    const { month, year } = mesLima()
    const r = await pool.query(`
      SELECT COALESCE(SUM(CASE WHEN type = 'ingreso' THEN amount ELSE 0 END), 0) AS deposited,
             COALESCE(SUM(CASE WHEN type = 'gasto' THEN amount ELSE 0 END), 0) AS spent,
             COUNT(*) FILTER (WHERE type = 'gasto') AS trips
      FROM transactions WHERE EXTRACT(MONTH FROM date) = $1 AND EXTRACT(YEAR FROM date) = $2`, [month, year])
    res.json({ deposited: parseFloat(r.rows[0].deposited), spent: parseFloat(r.rows[0].spent), trips: parseInt(r.rows[0].trips, 10) })
  } catch (e) { console.error(e.message); res.status(500).json({ error: 'Error al calcular estadísticas' }) }
}
