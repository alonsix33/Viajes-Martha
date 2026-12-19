import { describe, expect, it } from 'vitest'
import { aNumero, formato, limpiarMonto, piezas, soles } from '../dinero'
import { historialCsv, nombreCsv } from '../csv'

describe('montos', () => {
  it('la base manda texto; se suma como número', () => { expect(aNumero('12.00') + aNumero('0.50')).toBe(12.5) })
  it('separador de miles y dos decimales', () => { expect(formato(2505)).toBe('2,505.00'); expect(soles(-42.5)).toBe('−S/\u00A042.50') })
  it('piezas para la tipografía del saldo', () => { expect(piezas('2505.5')).toEqual({ negativo: false, entero: '2,505', cent: '50' }) })
  it('el campo de monto acepta coma y corta a dos decimales', () => {
    expect(limpiarMonto('12,50')).toBe('12.50'); expect(limpiarMonto('12,5')).toBe('12.5'); expect(limpiarMonto('1.234')).toBe('1234'); expect(limpiarMonto('1.200')).toBe('1200'); expect(limpiarMonto('S/. 25.00')).toBe('25.00'); expect(limpiarMonto('15.000')).toBe('15000'); expect(limpiarMonto('0017')).toBe('17'); expect(limpiarMonto('1.2.3')).toBe('1.23');
    // tecleado carácter por carácter en el campo controlado: cada paso pasa por limpiarMonto
    const teclear = (txt) => [...txt].reduce((v, c) => limpiarMonto(v + c), '')
    expect(teclear('1,200')).toBe('1200'); expect(teclear('1.200')).toBe('1200'); expect(teclear('12,50')).toBe('12.50'); expect(teclear('8,5')).toBe('8.5'); expect(teclear('100')).toBe('100'); expect(teclear('1,250.50')).toBe('1250.50'); expect(limpiarMonto('S/ 9')).toBe('9')
    // pegado del banco: la coma es de miles
    expect(limpiarMonto('S/ 1,200.00')).toBe('1200.00'); expect(limpiarMonto('1,234.50')).toBe('1234.50'); expect(limpiarMonto('1,200')).toBe('1200'); expect(limpiarMonto('12,345,678')).toBe('12345678'); expect(limpiarMonto('1.200,50')).toBe('1200.50')
    // una coma decimal con 1 o 2 cifras, o un monto ya con punto, no se toma como miles
    expect(limpiarMonto('1,25')).toBe('1.25'); expect(limpiarMonto('12,3')).toBe('12.3')
  })
})
describe('historial en CSV (antes estaba roto)', () => {
  const t = [{ date: '2026-12-18T00:00:00.000Z', type: 'gasto', amount: '12.00', description: 'Casa "de Carmen"' }, { date: '2026-12-14T12:00:00Z', type: 'ingreso', amount: '300.00', description: null }]
  it('no revienta con montos como texto, escapa comillas y lleva BOM', () => {
    const csv = historialCsv(t)
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('"18/12/2026","Viaje","12.00","Casa ""de Carmen"""')
    expect(csv).toContain('"14/12/2026","Depósito","300.00",""')
  })
  it('una descripción que parece fórmula no se ejecuta en Excel', () => {
    expect(historialCsv([{ date: '2026-12-18', type: 'gasto', amount: 5, description: '=HYPERLINK("x")' }])).toContain('"\'=HYPERLINK(""x"")"')
    for (const f of ['+1', '-2', '@x']) {
      expect(historialCsv([{ date: '2026-12-18', type: 'gasto', amount: 5, description: f }])).toContain(`"'${f}"`)
    }
  })
  it('el nombre lleva el día de Lima', () => { expect(nombreCsv('2026-12-19')).toBe('taxi-martha-2026-12-19.csv') })
})
