import { describe, expect, it } from 'vitest'
import { alcanceMartha, elegir, fraseAlcance, simularViajes, SEGURIDAD_MINIMA, SIMULAR_HASTA } from '../alcance'

const HOY = '2026-12-18'
const d = (dias) => new Date(Date.UTC(2026, 11, 18) - dias * 864e5).toISOString().slice(0, 10)
const serie = (n, cada, monto, desde = 1) => Array.from({ length: n }, (_, i) => ({ monto: typeof monto === 'function' ? monto(i) : monto, dia: d(desde + i * cada) }))
const base = serie(20, 3, (i) => (i % 2 ? 8 : 9)) // viajes de 8 y 9, como los de Martha
const texto = (s, vs = base) => { const f = fraseAlcance(alcanceMartha(s, vs, HOY), s); return f && `${f.antes} ${f.fuerte}` }
const r = (moda, seguridad, vecino) => ({ suficiente: true, moda, seguridad, vecino })
const unir = (f) => f && `${f.antes} ${f.fuerte}`

describe('La frase de «Te alcanza para…»: cada caso', () => {
  it('seguro: un número', () => {
    expect(unir(fraseAlcance(r(1, 0.9, 2), 10))).toBe('Te alcanza para 1 viaje')
    expect(unir(fraseAlcance(r(3, SEGURIDAD_MINIMA, 2), 30))).toBe('Te alcanza para 3 viajes')
  })
  it('con duda: los dos más probables, el menor primero', () => {
    expect(unir(fraseAlcance(r(3, 0.5, 2), 30))).toBe('Te alcanza para 2 o 3 viajes')
    expect(unir(fraseAlcance(r(4, 0.59, 5), 40))).toBe('Te alcanza para 4 o 5 viajes')
  })
  it('«justito para 1 viaje» solo si lo más probable es 1 (nunca promete un viaje que lo más probable es que no alcance)', () => {
    expect(unir(fraseAlcance(r(1, 0.5, 0), 8))).toBe('Te alcanza justito para 1 viaje')
    expect(unir(fraseAlcance(r(0, 0.5, 1), 8))).toBe('Quizás no alcance para un viaje')
  })
  it('menos de un viaje, seguro', () => expect(unir(fraseAlcance(r(0, 0.95, 1), 4))).toBe('No te alcanza para un viaje'))
  it('«unos N» con duda toma el menor de los dos: no promete de más', () => {
    expect(unir(fraseAlcance(r(8, 0.4, 7), 80))).toBe('Te alcanza para unos 7 viajes')
    expect(unir(fraseAlcance(r(8, 0.4, 9), 80))).toBe('Te alcanza para unos 8 viajes')
  })
  it('de 8 a 19 viajes: «unos N»; desde 20: «muchos viajes»', () => {
    expect(unir(fraseAlcance({ suficiente: true, moda: SIMULAR_HASTA + 1, seguridad: null, vecino: null }, 80))).toBe('Te alcanza para unos 8 viajes')
    expect(unir(fraseAlcance({ suficiente: true, moda: 19, seguridad: null, vecino: null }, 190))).toBe('Te alcanza para unos 19 viajes')
    expect(unir(fraseAlcance({ suficiente: true, moda: 20, seguridad: null, vecino: null }, 200))).toBe('Te alcanza para muchos viajes')
  })
  it('no se muestra con saldo cero o negativo, ni sin historial', () => {
    expect(fraseAlcance(r(2, 0.9, 3), 0)).toBeNull(); expect(fraseAlcance(r(2, 0.9, 3), -5)).toBeNull()
    expect(fraseAlcance({ suficiente: false, viajes: null }, 50)).toBeNull()
  })
})

describe('La simulación', () => {
  it('es determinista: los mismos datos dan siempre la misma frase', () => {
    expect(JSON.stringify(simularViajes(26, base, HOY))).toBe(JSON.stringify(simularViajes(26, base, HOY)))
    expect(texto(26)).toBe(texto(26))
  })
  it('es un reparto: las probabilidades suman 1', () => {
    expect(simularViajes(34, base, HOY).reduce((a, [, p]) => a + p, 0)).toBeCloseTo(1, 9)
  })
  it('viajes de 8 y 9: cada saldo dice lo que se esperaría', () => {
    expect(texto(5)).toBe('No te alcanza para un viaje') // ni uno de 8
    expect(texto(8.5)).toBe('Quizás no alcance para un viaje') // 8 entra, 9 no: lo más probable (53 %) es que no
    expect(texto(9)).toBe('Te alcanza para 1 viaje')
    expect(texto(18)).toBe('Te alcanza para 2 viajes') // 9 + 9 entran siempre
    expect(texto(26)).toBe('Te alcanza para 3 viajes')
  })
  it('con duda, el segundo número es el más probable de los dos vecinos (aquí, el de abajo)', () => {
    // viajes de 7, 9 y 12 con S/ 37: 3 viajes (42 %), 4 viajes (54 %), 5 viajes (4 %)
    const tres = serie(30, 2, (i) => [7, 9, 12][i % 3])
    expect(texto(37, tres)).toBe('Te alcanza para 3 o 4 viajes')
  })
  it('el segundo número sigue a toda la cola, no solo al vecino; en empate, hacia abajo', () => {
    const tres = serie(30, 2, (i) => [7, 9, 12][i % 3])
    const res = alcanceMartha(37, tres, HOY); expect(res.vecino).toBe(3) // la cola de abajo (3 viajes) pesa más
    // viajes de 5, 9, 9 y 14 con S/ 59: 5 viajes 25 %, 6 viajes 41 %, 7 viajes 24 %, pero 8 y 9 suman y la cola de arriba pesa más
    const a = serie(30, 2, (i) => [5, 9, 9, 14][i % 4])
    expect(texto(59, a)).toBe('Te alcanza para 6 o 7 viajes')
  })
  it('elegir: en empate entre dos modas gana la menor', () => {
    expect(elegir([[2, 0.4], [3, 0.4], [4, 0.2]]).moda).toBe(2)
  })
  it('elegir: el segundo número sigue a toda la cola; en empate de colas, hacia abajo', () => {
    // el vecino de abajo (2) pesa más que el de arriba (4), pero la cola de arriba (4 y 5) suma más
    expect(elegir([[1, 0.02], [2, 0.22], [3, 0.45], [4, 0.2], [5, 0.11]]).vecino).toBe(4)
    expect(elegir([[2, 0.25], [3, 0.5], [4, 0.25]]).vecino).toBe(2)
    expect(elegir([[0, 0.55], [1, 0.45]]).vecino).toBe(1) // con moda 0 no hay abajo
  })
  it('el orden en que llegan los viajes no cambia la frase (los dos teléfonos coinciden)', () => {
    const tres = serie(30, 2, (i) => [7, 9, 12][i % 3]); const al_reves = [...tres].reverse(); const mezcla = [...tres].sort((a, b) => (a.monto * 7 + a.dia.length) % 5 - (b.monto * 7 + b.dia.length) % 5)
    for (const s of [20, 37, 52.5]) {
      expect(texto(s, al_reves)).toBe(texto(s, tres)); expect(texto(s, mezcla)).toBe(texto(s, tres))
      expect(JSON.stringify(simularViajes(s, al_reves, HOY))).toBe(JSON.stringify(simularViajes(s, tres, HOY))) // el reparto entero, no solo la frase
    }
  })
  it('un viaje carísimo o un ajuste viejo no se sortea entero (se recorta como en el costo típico)', () => {
    const conAjuste = [{ monto: 153.4, dia: d(2) }, ...base]
    expect(simularViajes(50, conAjuste, HOY).find(([k]) => k === 0)).toBeUndefined() // sin recorte, saldría «0 viajes» a veces
  })
  it('céntimos: un saldo exacto para 3 viajes de S/ 8.10 cuenta 3', () => {
    expect(simularViajes(24.3, serie(20, 3, 8.1), HOY)).toEqual([[3, 1]])
    expect(simularViajes(15.6, serie(20, 3, 5.2), HOY)).toEqual([[3, 1]]) // sin el épsilon, la coma flotante contaría 2
  })
  it('el tope de viajes simulados corta de verdad', () => {
    const t0 = performance.now(); const res = simularViajes(100, serie(20, 3, 0.01), HOY); expect(performance.now() - t0).toBeLessThan(1000)
    expect(res).toEqual([[500, 1]])
  })
  it('borde 7/8: con base de 8 o 9 también simula, y decide la simulación', () => {
    expect(alcanceMartha(70, base, HOY).seguridad).not.toBeNull() // base 8: simula
    expect(alcanceMartha(100, base, HOY).seguridad).toBeNull() // base 11: no
  })
  it('con saldo grande no simula y dice «unos N» o «muchos viajes»', () => {
    expect(texto(100)).toBe('Te alcanza para unos 11 viajes')
    expect(texto(5000)).toBe('Te alcanza para muchos viajes')
    expect(alcanceMartha(100, base, HOY).seguridad).toBeNull()
  })
  it('con menos de 5 viajes en el historial no simula ni inventa', () => {
    expect(simularViajes(30, serie(4, 2, 9), HOY)).toBeNull()
    expect(fraseAlcance(alcanceMartha(30, serie(2, 2, 9), HOY), 30)).toBeNull() // menos de 3: sin frase
  })
  it('ignora montos en cero o negativos y fechas futuras al simular', () => {
    const sucio = [{ monto: 0, dia: d(1) }, { monto: -5, dia: d(2) }, { monto: 500, dia: '2027-01-15' }, ...base]
    expect(JSON.stringify(simularViajes(26, sucio, HOY))).toBe(JSON.stringify(simularViajes(26, base, HOY)))
  })
  it('es rápida aun con un historial largo (iPhone 7)', () => {
    const largo = serie(400, 1, (i) => 7 + (i % 5))
    const t0 = performance.now(); for (let i = 0; i < 10; i++) alcanceMartha(60, largo, HOY); const ms = (performance.now() - t0) / 10
    expect(ms).toBeLessThan(40)
  })
  it('un viaje barato no la deja dando vueltas: tope de viajes simulados', () => {
    const baratos = serie(20, 3, 0.5)
    const t0 = performance.now(); const res = alcanceMartha(3, baratos, HOY); expect(performance.now() - t0).toBeLessThan(200)
    expect(res.moda).toBe(6)
  })
})
