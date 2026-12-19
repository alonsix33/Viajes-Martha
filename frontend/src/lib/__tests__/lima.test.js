import { describe, expect, it } from 'vitest'
import { diaConHoy, diaDe, diaLargo, diaMes, diaSemana, hoyLima, mesAnio, paraGuardar, saludo, textoGuardado } from '../lima'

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
  it('los cambios de saludo caen a las 5, 12 y 19 h de Lima', () => {
    expect(saludo(new Date('2026-12-18T09:59:00Z'))).toBe('Buenas noches') // 4:59 a. m.
    expect(saludo(new Date('2026-12-18T10:00:00Z'))).toBe('Buenos días') // 5:00 a. m.
    expect(saludo(new Date('2026-12-18T16:59:00Z'))).toBe('Buenos días') // 11:59 a. m.
    expect(saludo(new Date('2026-12-18T17:00:00Z'))).toBe('Buenas tardes') // 12:00 m.
    expect(saludo(new Date('2026-12-18T23:59:00Z'))).toBe('Buenas tardes') // 6:59 p. m.
    expect(saludo(new Date('2026-12-19T00:00:00Z'))).toBe('Buenas noches') // 7:00 p. m.
  })
  it('escribe los días como se dicen', () => {
    expect(diaSemana('2026-12-18')).toBe('Viernes 18')
    expect(diaMes('2026-12-14')).toBe('14 de diciembre')
    expect(diaLargo('2026-12-18')).toBe('Viernes 18 de diciembre')
    expect(mesAnio('2026-09-03')).toBe('Setiembre 2026')
    expect(diaConHoy('2026-12-18', '2026-12-18')).toBe('Hoy, viernes 18 de diciembre')
    expect(diaConHoy('2026-12-17', '2026-12-18')).toBe('Ayer, jueves 17 de diciembre')
    expect(diaConHoy('2026-12-16', '2026-12-18')).toBe('Miércoles 16 de diciembre') // anteayer ya no es «ayer»
    expect(diaConHoy('2026-12-31', '2027-01-01')).toBe('Ayer, jueves 31 de diciembre') // cruza el año
  })
  it('«Sin conexión» dice de qué día son los datos, sin doble punto', () => {
    const ahora = new Date('2026-12-19T15:00:00Z') // 10 a. m. en Lima
    expect(textoGuardado(new Date('2026-12-19T14:30:00Z').getTime(), ahora)).toBe('Lo que ves es de las 9:30 a. m.')
    expect(textoGuardado(new Date('2026-12-19T00:30:00Z').getTime(), ahora)).toBe('Lo que ves es de ayer a las 7:30 p. m.')
    expect(textoGuardado(new Date('2026-12-15T15:00:00Z').getTime(), ahora)).toBe('Lo que ves es del 15 de diciembre.')
    expect(textoGuardado(new Date('2026-12-19T06:05:00Z').getTime(), ahora)).toBe('Lo que ves es de la 1:05 a. m.')
    expect(textoGuardado(null, ahora)).toBe('Lo que ves es de la última vez que hubo señal.')
    expect(textoGuardado(undefined, ahora)).toBe('Lo que ves es de la última vez que hubo señal.')
  })
})
