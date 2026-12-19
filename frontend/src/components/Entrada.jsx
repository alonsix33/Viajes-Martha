import React, { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { verifyPin } from '../services/api'
import { Icono } from './ui'

const plazo = (hasta) => { const m = Math.max(1, Math.ceil((hasta - Date.now()) / 60000)); return m === 1 ? '1 minuto' : `${m} minutos` }
const CLAVE_BLOQUEO = 'taxi_martha_pin_bloqueo'
const MAX_INTENTOS = 3, BLOQUEO_MS = 5 * 60 * 1000

/** Los intentos fallidos sobreviven a «Volver» y a recargar (antes se reiniciaban). */
const leerBloqueo = () => { try { return JSON.parse(localStorage.getItem(CLAVE_BLOQUEO)) ?? { fallos: 0, hasta: 0 } } catch { return { fallos: 0, hasta: 0 } } }

export default function Entrada() {
  const { login } = useApp()
  const [pidiendoPin, setPidiendoPin] = useState(false)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const [bloqueo, setBloqueo] = useState(leerBloqueo)
  const bloqueado = bloqueo.hasta > Date.now()

  useEffect(() => {
    if (!bloqueado) return undefined
    const t = setInterval(() => setBloqueo(leerBloqueo()), 15000)
    return () => { clearInterval(t); setError('') } // al desbloquearse, el aviso se va
  }, [bloqueado])

  const fallo = (msg) => {
    const b = leerBloqueo(); b.fallos += 1
    if (b.fallos >= MAX_INTENTOS) { b.hasta = Date.now() + BLOQUEO_MS; b.fallos = 0 }
    localStorage.setItem(CLAVE_BLOQUEO, JSON.stringify(b)); setBloqueo(b)
    setError(b.hasta > Date.now() ? '' : msg(MAX_INTENTOS - b.fallos))
    setPin('')
  }

  const tecla = (t) => {
    if (bloqueado || cargando) return
    navigator.vibrate?.(8)
    setError('')
    const v = t === 'borrar' ? pin.slice(0, -1) : (pin + t).slice(0, 6)
    setPin(v)
    // fuera del actualizador de estado: en desarrollo React lo llama dos veces y mandaría el PIN dos veces
    if (v.length === 6 && pin.length < 6) setTimeout(() => enviar(v), 120) // se ve la sexta cajita llena antes de revisar
  }
  // También con teclado físico (computadora)
  useEffect(() => {
    if (!pidiendoPin) return undefined
    const k = (e) => { if (/^\d$/.test(e.key)) tecla(e.key); else if (e.key === 'Backspace') tecla('borrar') }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  const enviar = async (valor) => {
    if (valor.length !== 6 || bloqueado || cargando) return
    setCargando(true); setError('')
    try {
      const r = await verifyPin(valor)
      if (r.valid && r.token) { localStorage.removeItem(CLAVE_BLOQUEO); login('admin', r.token) }
      else fallo((n) => `PIN incorrecto. Te ${n === 1 ? 'queda 1 intento' : `quedan ${n} intentos`}.`)
    } catch (e) {
      if (e.response?.status === 401) fallo((n) => `PIN incorrecto. Te ${n === 1 ? 'queda 1 intento' : `quedan ${n} intentos`}.`)
      else if (e.response?.status === 429) { setError('Demasiados intentos. Prueba de nuevo en unos minutos.'); setPin('') }
      else { setError('No hay conexión. Revisa el internet e inténtalo otra vez.'); setPin('') }
    } finally { setCargando(false) }
  }

  return (
    // Calza en el alto exacto: el turquesa se encoge; con el PIN, el teclado propio queda a la vista
    <div className="entrada pantalla-fija">
      <div className="turquesa" style={{ flex: 1, minHeight: 0, padding: `calc(${pidiendoPin ? 20 : 48}px + var(--sup-arriba)) 22px 46px`, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', overflow: 'hidden' }}>
        {!pidiendoPin && <span className="entra" style={{ width: 68, height: 68, borderRadius: 20, background: '#fff', color: 'var(--m3)', display: 'grid', placeItems: 'center', boxShadow: '0 6px 14px -6px rgba(5,40,48,.45)' }}><Icono nombre="taxi" tam={36} peso="fill" /></span>}
        <h1 className="entra entra-2" style={{ fontSize: pidiendoPin ? 30 : 40, fontWeight: 650, letterSpacing: '-.025em', margin: '22px 0 0', lineHeight: 1.05 }}>Taxi Martha</h1>
        {!pidiendoPin && <p className="claro entra entra-3" style={{ fontSize: 18, margin: '8px 0 0' }}>Control de gastos</p>}
      </div>
      <div style={{ flex: 'none', background: 'var(--fondo)', borderRadius: 'var(--r-hoja) var(--r-hoja) 0 0', marginTop: -24, padding: `${pidiendoPin ? 14 : 24}px 18px calc(${pidiendoPin ? 14 : 30}px + var(--sup-abajo))`, position: 'relative' }}>
        {!pidiendoPin ? (
          <div className="entra entra-3">
            <button type="button" className="pulsable btn-pri" style={perfil} onClick={() => login('viewer')}>
              <span style={{ ...icPerfil, background: 'rgba(255,255,255,.16)' }}><Icono nombre="ojo" tam={26} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>Soy Martha<small style={{ ...small, color: '#DDF4F8' }}>Ver saldo e historial</small></span>
              <Icono nombre="flecha" />
            </button>
            <button type="button" className="pulsable btn-sec" style={{ ...perfil, marginTop: 10 }} onClick={() => setPidiendoPin(true)}>
              <span style={{ ...icPerfil, background: 'var(--sup-2)', color: 'var(--tinta-2)' }}><Icono nombre="candado" tam={26} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>Soy Alonso<small style={{ ...small, color: 'var(--gris)' }}>Administrar gastos</small></span>
              <Icono nombre="flecha" />
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); enviar(pin) }} className="entra">
            <button type="button" className="pulsable" style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gris)', fontSize: 16, minHeight: 44 }}
              onClick={() => { setPidiendoPin(false); setPin(''); setError('') }}><Icono nombre="atras" tam={20} /> Volver</button>
            <h2 style={{ fontSize: 22, fontWeight: 650, margin: '8px 0 0' }}>Ingresa tu PIN</h2>
            <p className="gris" style={{ fontSize: 16, margin: '4px 0 0' }}>Son 6 números</p>
            {/* Teclado propio, como en las apps de banco: no aparece el del iPhone, nada queda tapado */}
            <div className={`pin ${error && !cargando ? 'error' : ''}`} aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => <span key={i} className={i < pin.length ? 'lleno' : ''} />)}
            </div>
            <span className="sr" aria-live="polite">{pin.length} de 6 números</span>
            <div role="alert" style={{ minHeight: 24, display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', color: 'var(--rojo)', fontSize: 16, fontWeight: 560, textAlign: 'center' }}>
              {(bloqueado || error) && <><Icono nombre="alerta" tam={20} peso="bold" />{bloqueado ? `Demasiados intentos. Prueba de nuevo en ${plazo(bloqueo.hasta)}.` : error}</>}
              {cargando && !error && <span className="gris">Revisando…</span>}
            </div>
            <div className="numpad" role="group" aria-label="Teclado del PIN">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} type="button" onClick={() => tecla(d)} disabled={bloqueado || cargando}>{d}</button>)}
              <span />
              <button type="button" onClick={() => tecla('0')} disabled={bloqueado || cargando}>0</button>
              <button type="button" className="vacia" onClick={() => tecla('borrar')} disabled={bloqueado || cargando || !pin.length} aria-label="Borrar"><Icono nombre="borrarTecla" tam={26} /></button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
const perfil = { display: 'flex', alignItems: 'center', gap: 14, padding: 16, borderRadius: 'var(--r-tj)', fontSize: 18.5, fontWeight: 600, width: '100%', textAlign: 'left' }
const icPerfil = { width: 48, height: 48, borderRadius: 15, display: 'grid', placeItems: 'center', flex: 'none' }
const small = { display: 'block', fontSize: 15.5, fontWeight: 450, marginTop: 2 }
