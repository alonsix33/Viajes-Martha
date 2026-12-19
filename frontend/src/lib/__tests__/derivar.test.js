import { describe, expect, it } from 'vitest'
import { derivar } from '../../context/AppContext'

const mov = (id, type, amount, date, created_at = '2026-12-01T10:00:00') => ({ id, type, amount: String(amount), date, created_at, description: `m${id}` })

describe('Cifras de Inicio (derivar)', () => {
  const movs = [
    mov(1, 'ingreso', '300.00', '2026-12-01T12:00:00'),
    mov(2, 'gasto', '9.00', '2026-11-30T12:00:00'),   // noviembre: no cuenta en el mes
    mov(3, 'gasto', '8.50', '2026-12-01T00:00:00'),   // guardado antiguo a medianoche: es 1 de diciembre
    mov(4, 'gasto', '12.00', '2026-12-18T12:00:00', '2026-12-18T15:00:00'), // anotado después que el 5
    mov(5, 'gasto', '7.00', '2026-12-18T12:00:00', '2026-12-18T09:00:00'),
    mov(6, 'ingreso', '0.10', '2026-12-02T12:00:00'),
    mov(7, 'ingreso', '0.20', '2026-12-02T12:00:00'),
  ]
  const d = derivar(movs, '2026-12-19')
  it('saldo sin errores de coma flotante', () => expect(d.saldo).toBe(263.8))
  it('el mes se toma del día de Lima', () => { expect(d.depositado).toBe(300.3); expect(d.gastado).toBe(27.5); expect(d.viajesMes).toBe(3) })
  it('el último del mismo día lo decide la hora en que se anotó', () => { expect(d.ultimoViaje.id).toBe(4); expect(d.ultimoDeposito.id).toBe(7) })
  it('céntimos: 0.10 + 0.20 da 0.30, no 0.30000000000000004', () => {
    expect(derivar([mov(1, 'ingreso', '0.10', '2026-12-02T12:00:00'), mov(2, 'ingreso', '0.20', '2026-12-02T12:00:00')], '2026-12-19').saldo).toBe(0.3)
  })
  it('un movimiento sin hora de anotación no le gana al anotado ese mismo día', () => {
    const e = derivar([mov(1, 'gasto', '5', '2026-12-18T12:00:00', null), mov(2, 'gasto', '6', '2026-12-18T12:00:00', '2026-12-18T09:00:00')], '2026-12-19')
    expect(e.ultimoViaje.id).toBe(2)
  })
  it('al cambiar de mes, «este mes» empieza en cero', () => { const e = derivar(movs, '2027-01-01'); expect(e.depositado).toBe(0); expect(e.viajesMes).toBe(0); expect(e.saldo).toBe(263.8) })
})
