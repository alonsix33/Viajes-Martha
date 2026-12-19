import { test } from 'node:test'
import assert from 'node:assert/strict'
import { descValida, fechaValida, idValido, montoValido } from '../src/lib/validar.js'
import { hoyLima, mesLima } from '../src/lib/lima.js'

test('montos: positivos, máximo dos decimales y con tope', () => {
  assert.equal(montoValido(12.5), 12.5); assert.equal(montoValido('17'), 17)
  for (const malo of [0, -5, 0.004, 0.001, 12.345, '12.345', 1e8, 'abc', '0x10', '', ' ', '1e3', true, [5], null, NaN]) assert.equal(montoValido(malo), null, String(malo))
})
test('fechas: el día de Lima a mediodía; nada absurdo', () => {
  assert.equal(fechaValida('2026-12-18'), '2026-12-18T12:00:00-05:00')
  assert.equal(fechaValida('2026-12-18T00:00:00.000Z'), '2026-12-18T12:00:00-05:00')
  assert.equal(fechaValida(undefined), undefined)
  assert.equal(fechaValida('2024-02-29'), '2024-02-29T12:00:00-05:00')
  for (const malo of ['hola', '1800-01-01', '2999-12-31', '2026-13-45', '2026-02-30', '2025-02-29', '2026-04-31', '2026-00-10']) assert.equal(fechaValida(malo), null, malo)
})
test('descripción: solo texto, sin espacios de más, con tope', () => {
  assert.equal(descValida('  Casa   a la clínica '), 'Casa a la clínica'); assert.equal(descValida({ x: 1 }), null); assert.equal(descValida('x'.repeat(500)).length, 120)
})
test('ids: solo enteros', () => { assert.equal(idValido('12'), 12); assert.equal(idValido('abc'), null); assert.equal(idValido('1;drop'), null) })
test('el mes y el día se calculan en Lima, no en hora universal', () => {
  assert.equal(hoyLima(new Date('2026-12-01T03:00:00Z')), '2026-11-30')
  assert.deepEqual(mesLima(new Date('2026-12-01T03:00:00Z')), { year: 2026, month: 11 })
})
