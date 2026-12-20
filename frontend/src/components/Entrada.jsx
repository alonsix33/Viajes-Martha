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
    // Bienvenida B: saludo grande y dos tarjetas abajo, al alcance del pulgar. Arriba queda el fondo
    // (el velo de iOS 26 bajo la hora no se nota). Calza en el alto exacto, también con el PIN.
    <div className="entrada pantalla-fija" style={{ padding: 'calc(var(--sup-arriba) + 18px) 20px calc(22px + var(--sup-abajo))' }}>
      <div className="entra" style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 'none' }}>
        <span className="icono-app" aria-hidden="true"><Icono nombre="taxi" tam={24} peso="fill" /></span>
        <span style={{ fontSize: 19, fontWeight: 650 }}>Taxi Martha</span>
      </div>
        {!pidiendoPin ? (
          <>
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <h1 className="entra entra-2 hola">Hola.<br /><span className="gris">¿Quién entra hoy?</span></h1>
            </div>
            <div className="entra entra-3" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 12, flex: 'none' }}>
              <button type="button" className="pulsable mosaico pri quien" onClick={() => login('viewer')} aria-label="Soy Martha, ver mi saldo">
                <span className="ic inicial">M</span><span>Martha<small>Ver mi saldo</small></span>
              </button>
              <button type="button" className="pulsable mosaico sec quien" onClick={() => setPidiendoPin(true)} aria-label="Soy Alonso, administrar con PIN">
                <span className="ic inicial">A</span><span>Alonso<small className="gris">Administrar</small></span>
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); enviar(pin) }} className="entra" style={{ marginTop: 'auto', paddingTop: 12 }}>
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
  )
}
