import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { getTransactions, guardarToken, tokenGuardado } from '../services/api'
import { conectar, desconectar } from '../services/socket'
import { aNumero } from '../lib/dinero'
import { diaDe, hoyLima } from '../lib/lima'
import { alcance } from '../lib/alcance'

const AppContext = createContext(null)
export const useApp = () => {
  const c = useContext(AppContext)
  if (!c) throw new Error('useApp fuera de AppProvider')
  return c
}

const CLAVE_MODO = 'taxi_martha_auth_mode'
const CLAVE_OSCURO = 'taxi_martha_dark_mode'
const CLAVE_DATOS = 'taxi_martha_datos'

function aplicarTema(oscuro) {
  document.documentElement.classList.toggle('dark', oscuro)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', oscuro ? '#000000' : '#0891B2')
}

/** Todo lo que muestran las pantallas sale de la lista de movimientos, en hora de Lima. */
export function derivar(movs, hoy = hoyLima()) {
  const mes = hoy.slice(0, 7)
  let saldo = 0, depositado = 0, gastado = 0, viajesMes = 0
  const viajes = []
  let ultimoDeposito = null, ultimoViaje = null
  for (const t of movs) {
    const monto = aNumero(t.amount), dia = diaDe(t.date)
    saldo += t.type === 'ingreso' ? monto : -monto
    if (dia.slice(0, 7) === mes) {
      if (t.type === 'ingreso') depositado += monto
      else { gastado += monto; viajesMes++ }
    }
    if (t.type === 'gasto') viajes.push({ monto, dia })
    const clave = (x) => `${diaDe(x.date)}|${x.created_at ?? '0'}|${String(x.id).padStart(10, '0')}`
    if (t.type === 'ingreso' && (!ultimoDeposito || clave(t) > clave(ultimoDeposito))) ultimoDeposito = t
    if (t.type === 'gasto' && (!ultimoViaje || clave(t) > clave(ultimoViaje))) ultimoViaje = t
  }
  const r2 = (n) => Math.round(n * 100) / 100
  saldo = r2(saldo)
  return { saldo, depositado: r2(depositado), gastado: r2(gastado), viajesMes, ultimoDeposito, ultimoViaje, hoy, alcance: alcance(saldo, viajes, hoy) }
}

export const AppProvider = ({ children }) => {
  const [modo, setModo] = useState(() => (tokenGuardado() || localStorage.getItem(CLAVE_MODO) === 'viewer' ? localStorage.getItem(CLAVE_MODO) : null))
  const [isDark, setIsDark] = useState(() => localStorage.getItem(CLAVE_OSCURO) === 'true')
  const [movs, setMovs] = useState(() => { try { return JSON.parse(localStorage.getItem(CLAVE_DATOS))?.movs ?? null } catch { return null } })
  const [estado, setEstado] = useState('cargando') // cargando · listo · sin-conexion · error
  const [guardadoEn, setGuardadoEn] = useState(() => { try { return JSON.parse(localStorage.getItem(CLAVE_DATOS))?.en ?? null } catch { return null } })
  const [aviso, setAviso] = useState(null)
  const pidiendo = useRef(null)
  const otraVez = useRef(false)
  const reintento = useRef(null)

  useEffect(() => { aplicarTema(isDark) }, [isDark])

  const recargar = useCallback(async () => {
    // Si ya hay una lectura en vuelo, pudo salir antes del cambio que nos avisaron:
    // se pide otra al terminar, en vez de quedarse con la respuesta vieja.
    // Devuelve los datos si la pantalla quedó al día, o null si no se pudo leer.
    if (pidiendo.current) { otraVez.current = true; return pidiendo.current }
    pidiendo.current = (async () => {
      let ok = null
      do {
        otraVez.current = false
        try {
          const data = await getTransactions()
          setMovs(data); setEstado('listo'); ok = data
          const en = Date.now(); setGuardadoEn(en)
          try { localStorage.setItem(CLAVE_DATOS, JSON.stringify({ movs: data, en })) } catch { /* sin espacio: no pasa nada */ }
        } catch {
          ok = null
          setEstado(() => (hayDatos.current || localStorage.getItem(CLAVE_DATOS) ? 'sin-conexion' : 'error'))
          // Sabemos que hay algo nuevo y no se pudo leer: se reintenta solo, aunque el socket siga vivo
          clearTimeout(reintento.current)
          if (modoRef.current) reintento.current = setTimeout(() => recargarRef.current?.(), 5000) // tras cerrar sesión, no
          otraVez.current = false
        }
      } while (otraVez.current)
      pidiendo.current = null
      return ok
    })()
    return pidiendo.current
  }, [])
  const recargarRef = useRef(recargar); recargarRef.current = recargar
  const hayDatos = useRef(!!movs); hayDatos.current = !!movs
  const modoRef = useRef(modo); modoRef.current = modo

  const mostrarAviso = useCallback((a) => setAviso({ ...a, id: Date.now() + Math.random() }), [])
  // Cierra solo el aviso indicado: si mientras tanto apareció otro (p. ej. «No se pudo deshacer»), ese se queda.
  const cerrarAviso = useCallback((id) => setAviso((a) => (id === undefined || a?.id === id ? null : a)), [])

  // Tiempo real: una sola suscripción. Al volver la app al frente, se pide lo nuevo.
  useEffect(() => {
    if (!modo) return undefined
    recargar()
    const s = conectar()
    let t = null, porAvisar = null
    const cambio = (tipo) => (data) => {
      // El aviso es para Marta. Alonso es quien deposita: el evento puede llegar antes que la respuesta de su propio guardado.
      if (tipo === 'created' && modo === 'viewer' && data?.type === 'ingreso' && !data.restaurado) porAvisar = data
      clearTimeout(t)
      t = setTimeout(async () => {
        const pendiente = porAvisar; porAvisar = null
        const datos = await recargar()
        // «Tu saldo ya está al día» solo si de verdad lo está y el depósito sigue ahí. Si la lectura
        // falla, el aviso se descarta (el saldo se pone al día solo, sin aviso): no sale horas después.
        if (pendiente && datos?.some((x) => x.id === pendiente.id)) avisarDeposito(pendiente)
      }, 120)
    }
    const avisarDeposito = (data) => {
      mostrarAviso({ lugar: 'arriba', icono: 'deposito', titulo: `Se depositó ${'S/\u00A0'}${aNumero(data.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, detalle: 'Tu saldo ya está al día', dura: 3200 })
    }
    const c = cambio('created'), u = cambio('updated'), d = cambio('deleted')
    s.on('transaction:created', c); s.on('transaction:updated', u); s.on('transaction:deleted', d)
    s.on('connect', recargar)
    const visible = () => { if (document.visibilityState === 'visible') recargar() }
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('online', recargar)
    window.addEventListener('pageshow', recargar) // volver desde la memoria del navegador
    return () => {
      clearTimeout(t); clearTimeout(reintento.current)
      s.off('transaction:created', c); s.off('transaction:updated', u); s.off('transaction:deleted', d); s.off('connect', recargar)
      document.removeEventListener('visibilitychange', visible); window.removeEventListener('online', recargar); window.removeEventListener('pageshow', recargar)
    }
    // la suscripción se arma una vez por sesión
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo])

  const login = useCallback((m, token) => {
    if (m === 'admin') guardarToken(token)
    else sessionStorage.removeItem('taxi_martha_borrador') // un borrador de Alonso no debe esperar en el teléfono de Martha
    localStorage.setItem(CLAVE_MODO, m); setModo(m)
  }, [])
  const logout = useCallback(() => {
    localStorage.removeItem(CLAVE_MODO); guardarToken(null); desconectar(); setModo(null)
  }, [])
  useEffect(() => {
    const vencida = () => { mostrarAviso({ lugar: 'abajo', icono: 'candado', titulo: 'Tu sesión venció', detalle: 'Ingresa tu PIN para seguir.', dura: 4000 }); logout() }
    window.addEventListener('taxi:sesion-vencida', vencida)
    return () => window.removeEventListener('taxi:sesion-vencida', vencida)
  }, [logout, mostrarAviso])

  const toggleTheme = useCallback(() => setIsDark((o) => { localStorage.setItem(CLAVE_OSCURO, String(!o)); return !o }), [])
  // «Hoy» cambia a medianoche aunque la app siga abierta y sin datos nuevos
  const [hoy, setHoy] = useState(() => hoyLima())
  useEffect(() => { const t = setInterval(() => setHoy(hoyLima()), 60000); return () => clearInterval(t) }, [])
  const datos = useMemo(() => (movs ? derivar(movs, hoy) : null), [movs, hoy])

  const value = useMemo(() => ({
    isAuthenticated: !!modo, isAdmin: modo === 'admin', modo, login, logout, isDark, toggleTheme,
    movs, datos, estado, guardadoEn, recargar, aviso, mostrarAviso, cerrarAviso,
  }), [modo, login, logout, isDark, toggleTheme, movs, datos, estado, guardadoEn, recargar, aviso, mostrarAviso, cerrarAviso])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
