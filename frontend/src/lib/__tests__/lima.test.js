import { describe, expect, it } from 'vitest'
import { diaConHoy, diaDe, diaLargo, diaMes, diaSemana, hoyLima, mesAnio, paraGuardar, saludo } from '../lima'

describe('fechas en hora de Lima', () => {
  it('a las 8:30 p. m. de Lima sigue siendo el mismo día (antes proponía mañana)', () => {
    expect(hoyLima(new Date('2026-12-19T01:30:00Z'))).toBe('2026-12-18')
  })
  it('a la medianoche de Lima cambia de día', () => {
    expect(hoyLima(new Date('2026-12-19T05:00:00Z'))).toBe('2026-12-19')
  })
  it('lo guardado antes (medianoche UTC) se lee con el día que se eligió', () => {
    expect(diaDe('2026-12-18T00:00:00.000Z')).toBe('2026-12-18')
  })
  it('lo nuevo se guarda a mediodía de Lima, lejos de la medianoche', () => {
    expect(paraGuardar('2026-12-18')).toBe('2026-12-18T12:00:00-05:00')
    expect(hoyLima(new Date(paraGuardar('2026-12-18')))).toBe('2026-12-18')
  })
  it('saluda según la hora de Lima', () => {
    expect(saludo(new Date('2026-12-18T14:00:00Z'))).toBe('Buenos días') // 9 a. m.
    expect(saludo(new Date('2026-12-18T20:00:00Z'))).toBe('Buenas tardes') // 3 p. m.
    expect(saludo(new Date('2026-12-19T01:00:00Z'))).toBe('Buenas noches') // 8 p. m.
    expect(saludo(new Date('2026-12-18T08:00:00Z'))).toBe('Buenas noches') // 3 a. m.
  })
  it('escribe los días como se dicen', () => {
    expect(diaSemana('2026-12-18')).toBe('Viernes 18')
    expect(diaMes('2026-12-14')).toBe('14 de diciembre')
    expect(diaLargo('2026-12-18')).toBe('Viernes 18 de diciembre')
    expect(mesAnio('2026-09-03')).toBe('Setiembre 2026')
    expect(diaConHoy('2026-12-18', '2026-12-18')).toBe('Hoy, viernes 18 de diciembre')
    expect(diaConHoy('2026-12-17', '2026-12-18')).toBe('Ayer, jueves 17 de diciembre')
  })
})
