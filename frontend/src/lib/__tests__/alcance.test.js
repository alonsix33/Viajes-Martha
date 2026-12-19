import { describe, expect, it } from 'vitest'
import { alcance, textoAlcance } from '../alcance'

const HOY = '2026-12-18'
const d = (dias) => new Date(Date.UTC(2026, 11, 18) - dias * 864e5).toISOString().slice(0, 10)
const serie = (n, cada, monto, desde = 1) => Array.from({ length: n }, (_, i) => ({ monto: typeof monto === 'function' ? monto(i) : monto, dia: d(desde + i * cada) }))
const base = serie(20, 3, (i) => (i % 2 ? 8 : 9))
const ver = (saldo, viajes) => textoAlcance(alcance(saldo, viajes, HOY), saldo)

describe('«Alcanza para»: casos límite', () => {
  it('deposita 60 y los viajes cuestan 8 o 9', () => expect(ver(60, base)).toBe('7 viajes'))
  it('el dentista (17 y 20) cambia un poco, no mucho', () => expect(ver(60, [{ monto: 17, dia: d(1) }, { monto: 20, dia: d(1) }, ...base])).toBe('6 viajes'))
  it('menos que un viaje', () => expect(ver(5, base)).toBe('menos de 1 viaje'))
  it('justo un viaje', () => expect(ver(9, base)).toBe('1 viaje'))
  it('saldo en cero o negativo no se muestra', () => { expect(ver(0, base)).toBeNull(); expect(ver(-30, base)).toBeNull() })
  it('con menos de 3 viajes no inventa', () => expect(ver(100, serie(2, 2, 10))).toBeNull())
  it('todos los viajes iguales: la división exacta no pierde uno', () => expect(ver(100, serie(30, 2, 10))).toBe('10 viajes'))
  it('si los taxis suben, lo detecta', () => {
    const r = alcance(200, [...serie(10, 2, 14, 1), ...serie(30, 3, 8, 25)], HOY)
    expect(r.tendencia).toBeGreaterThan(0.5); expect(r.costo).toBeGreaterThan(12)
  })
  it('un viaje carísimo y suelto apenas mueve la cuenta', () => {
    const sin = alcance(300, base, HOY).viajes, con = alcance(300, [{ monto: 150, dia: d(0) }, ...base], HOY).viajes
    expect(sin - con).toBeLessThanOrEqual(4)
  })
  it('alternar 8 y 9 no es una tendencia', () => expect(Math.abs(alcance(60, base, HOY).tendencia)).toBeLessThan(0.1))
  it('ignora montos en cero, negativos y fechas futuras', () => {
    expect(ver(100, [{ monto: 0, dia: d(1) }, { monto: -5, dia: d(2) }, { monto: 500, dia: '2027-01-15' }, ...base])).toBe(ver(100, base))
  })
  it('números grandes, redondeados hacia abajo y legibles', () => {
    expect(ver(300, base)).toBe('unos 35 viajes'); expect(ver(1000, base)).toBe('unos 110 viajes'); expect(ver(50000, base)).toBe('más de 5,000 viajes')
  })
  it('tendencia: con solo 4 viajes recientes no se declara', () => {
    const r = alcance(200, [...serie(4, 3, 20, 1), ...serie(20, 3, 8, 25)], HOY)
    expect(r.tendencia).toBe(0)
  })
  it('tendencia: con solo 4 viajes en la ventana anterior no se declara', () => {
    const r = alcance(200, [...serie(10, 2, 20, 1), ...serie(4, 5, 8, 25)], HOY)
    expect(r.tendencia).toBe(0)
  })
  it('tendencia: una subida del 5 % no mueve el costo; una del 25 % sí', () => {
    const pesado = (x) => x.reduce((s, v) => s + v.monto * Math.pow(0.5, (Date.UTC(2026, 11, 18) - Date.parse(v.dia)) / 864e5 / 30), 0) / x.reduce((s, v) => s + Math.pow(0.5, (Date.UTC(2026, 11, 18) - Date.parse(v.dia)) / 864e5 / 30), 0)
    const poco = [...serie(10, 2, 10.5, 1), ...serie(20, 3, 10, 25)]
    const r = alcance(200, poco, HOY)
    expect(r.tendencia).toBeCloseTo(0.05, 5); expect(r.costo).toBeCloseTo(pesado(poco), 9)
    const mucho = [...serie(10, 2, 12.5, 1), ...serie(20, 3, 10, 25)]
    expect(alcance(200, mucho, HOY).costo).toBeGreaterThan(pesado(mucho) + 0.1)
  })
  it('un viaje caro suelto (aeropuerto ida y vuelta) no se toma como tendencia', () => {
    const r = alcance(100, [{ monto: 45, dia: d(2) }, { monto: 45, dia: d(3) }, ...base], HOY)
    expect(Math.abs(r.tendencia)).toBeLessThan(0.1); expect(r.viajes).toBe(10)
    expect(Math.abs(alcance(100, [{ monto: 17, dia: d(1) }, { monto: 20, dia: d(1) }, ...base], HOY).tendencia)).toBeLessThan(0.1)
  })
  it('dos tarifas habituales (8 la corta, 25 la larga): no promete de más', () => {
    const mezcla = serie(40, 3, (i) => ((i + 5) % 10 < 3 ? 25 : 8))
    const recientes = mezcla.filter((v) => v.dia >= d(60)), media = recientes.reduce((s, v) => s + v.monto, 0) / recientes.length
    expect(alcance(100, mezcla, HOY).viajes).toBeLessThanOrEqual(Math.floor(100 / media))
  })
  it('con dos tarifas estables, la mezcla no se toma como tendencia (el costo es el promedio ponderado)', () => {
    // los 7 viajes recientes traen tres de 25: el promedio sin extremos salta, la mediana no
    const x = serie(40, 3, (i) => (i % 10 < 3 ? 25 : 8))
    const w = (v) => Math.pow(0.5, (Date.UTC(2026, 11, 18) - Date.parse(v.dia)) / 864e5 / 30)
    const pesado = x.reduce((s, v) => s + v.monto * w(v), 0) / x.reduce((s, v) => s + w(v), 0)
    expect(alcance(100, x, HOY).costo).toBeCloseTo(pesado, 9)
  })
  it('29 viajes se redondea a 25, no a 30', () => expect(textoAlcance({ suficiente: true, viajes: 29 }, 100)).toBe('unos 25 viajes'))
})
