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
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', oscuro ? '#071316' : '#0891B2')
}

/** Todo lo que muestran las pantallas sale de la lista de movimientos, en hora de Lima. */
function derivar(movs) {
  const hoy = hoyLima()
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
    const clave = (x) => `${diaDe(x.date)}|${x.created_at ?? ''}|${String(x.id).padStart(10, '0')}`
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
  const propios = useRef(new Set()) // ids que creó este teléfono: no se avisan como «se depositó»
  const pidiendo = useRef(null)

  useEffect(() => { aplicarTema(isDark) }, [isDark])

  const recargar = useCallback(async () => {
    if (pidiendo.current) return pidiendo.current
    pidiendo.current = (async () => {
      try {
        const data = await getTransactions()
        setMovs(data); setEstado('listo')
        const en = Date.now(); setGuardadoEn(en)
        try { localStorage.setItem(CLAVE_DATOS, JSON.stringify({ movs: data, en })) } catch { /* sin espacio: no pasa nada */ }
      } catch {
        setEstado((e) => (movs || localStorage.getItem(CLAVE_DATOS) ? 'sin-conexion' : 'error'))
      } finally { pidiendo.current = null }
    })()
    return pidiendo.current
  }, [movs])

  const mostrarAviso = useCallback((a) => setAviso({ ...a, id: Date.now() + Math.random() }), [])

  // Tiempo real: una sola suscripción. Al volver la app al frente, se pide lo nuevo.
  useEffect(() => {
    if (!modo) return undefined
    recargar()
    const s = conectar()
    let t = null
    const cambio = (tipo) => (data) => {
      clearTimeout(t); t = setTimeout(recargar, 120)
      if (tipo === 'created' && data?.type === 'ingreso' && !propios.current.has(data.id)) {
        mostrarAviso({ lugar: 'arriba', icono: 'deposito', titulo: `Se depositó ${'S/\u00A0'}${aNumero(data.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, detalle: 'Tu saldo ya está al día', dura: 3200 })
      }
    }
    const c = cambio('created'), u = cambio('updated'), d = cambio('deleted')
    s.on('transaction:created', c); s.on('transaction:updated', u); s.on('transaction:deleted', d)
    s.on('connect', recargar)
    const visible = () => { if (document.visibilityState === 'visible') recargar() }
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('online', recargar)
    window.addEventListener('pageshow', recargar) // volver desde la memoria del navegador
    return () => {
      clearTimeout(t)
      s.off('transaction:created', c); s.off('transaction:updated', u); s.off('transaction:deleted', d); s.off('connect', recargar)
      document.removeEventListener('visibilitychange', visible); window.removeEventListener('online', recargar); window.removeEventListener('pageshow', recargar)
    }
    // recargar cambia con movs; la suscripción se arma una vez por sesión
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo])

  const login = useCallback((m, token) => {
    if (m === 'admin') guardarToken(token)
    localStorage.setItem(CLAVE_MODO, m); setModo(m)
  }, [])
  const logout = useCallback(() => {
    localStorage.removeItem(CLAVE_MODO); guardarToken(null); desconectar(); setModo(null)
  }, [])
  useEffect(() => {
    const vencida = () => { mostrarAviso({ lugar: 'abajo', icono: 'candado', titulo: 'Vuelve a ingresar tu PIN', detalle: 'Por seguridad, la sesión de administrador se renovó.', dura: 4000 }); logout() }
    window.addEventListener('taxi:sesion-vencida', vencida)
    return () => window.removeEventListener('taxi:sesion-vencida', vencida)
  }, [logout, mostrarAviso])

  const toggleTheme = useCallback(() => setIsDark((o) => { localStorage.setItem(CLAVE_OSCURO, String(!o)); return !o }), [])
  const datos = useMemo(() => (movs ? derivar(movs) : null), [movs])

  const value = useMemo(() => ({
    isAuthenticated: !!modo, isAdmin: modo === 'admin', modo, login, logout, isDark, toggleTheme,
    movs, datos, estado, guardadoEn, recargar, aviso, mostrarAviso, cerrarAviso: () => setAviso(null), propios,
  }), [modo, login, logout, isDark, toggleTheme, movs, datos, estado, guardadoEn, recargar, aviso, mostrarAviso])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
