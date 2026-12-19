import { test } from 'node:test'
import assert from 'node:assert/strict'
import { limiteIntentos, MAX_GLOBAL } from '../src/middleware/admin.js'
import { hashPin } from '../src/controllers/settingsController.js'
import { idValido } from '../src/lib/validar.js'

const llamar = (ip, grupo = 'entrar') => {
  let estado = 200, siguio = false
  const req = { ip }, res = { status(c) { estado = c; return this }, json() { return this } }
  limiteIntentos(grupo)(req, res, () => { siguio = true })
  return { estado, siguio, req }
}

test('PIN: una ráfaga en paralelo pasa solo 5 intentos (antes pasaban ~220)', () => {
  // Ninguno «falla» todavía: en paralelo, todos entran antes de que se revise el PIN
  const r = Array.from({ length: 60 }, () => llamar('9.9.9.1'))
  assert.equal(r.filter((x) => x.siguio).length, 5)
  assert.equal(r.filter((x) => x.estado === 429).length, 55)
})
test('PIN: el correcto borra la cuenta de esa IP', () => {
  for (let i = 0; i < 4; i++) llamar('9.9.9.2')
  llamar('9.9.9.2').req.limpiarFallos()
  assert.equal(Array.from({ length: 5 }, () => llamar('9.9.9.2')).filter((x) => x.siguio).length, 5)
})
test('hash del PIN: asíncrono, con sal, y no es el PIN', async () => {
  const a = await hashPin('123456'), b = await hashPin('123456')
  assert.notEqual(a, b); assert.ok(!a.includes('123456')); assert.match(a, /^[a-f0-9]{32}:[a-f0-9]{64}$/)
  const [sal] = a.split(':'); assert.equal(await hashPin('123456', sal), a)
})
test('ids fuera del entero de Postgres no llegan a la base (antes 500)', () => {
  assert.equal(idValido('2147483647'), 2147483647); assert.equal(idValido('2147483648'), null); assert.equal(idValido('9999999999'), null)
})
test('PIN: cambiar el PIN no gasta los intentos de entrar', () => {
  for (let i = 0; i < 5; i++) llamar('9.9.9.3', 'cambiar')
  assert.equal(llamar('9.9.9.3', 'cambiar').estado, 429)
  assert.equal(llamar('9.9.9.3').siguio, true)
})
test('PIN: con la IP falseada en cada intento, el tope global frena la ráfaga', () => {
  const r = Array.from({ length: 200 }, (_, i) => llamar(`10.0.${i >> 8}.${i & 255}`, 'otro'))
  assert.equal(r.filter((x) => x.siguio).length, MAX_GLOBAL)
})
test('PIN: dos intentos a la vez y el correcto descuenta el suyo del total', () => {
  const a = llamar('7.7.7.1', 'simul'); llamar('7.7.7.2', 'simul'); a.req.limpiarFallos()
  // quedan 1 en el total: entran MAX_GLOBAL - 1 más
  const r = Array.from({ length: MAX_GLOBAL + 5 }, (_, i) => llamar(`7.8.${i >> 8}.${i & 255}`, 'simul'))
  assert.equal(r.filter((x) => x.siguio).length, MAX_GLOBAL - 1)
})
