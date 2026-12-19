import React, { useEffect, useRef, useState } from 'react'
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
  const campo = useRef(null)
  const bloqueado = bloqueo.hasta > Date.now()

  useEffect(() => { if (pidiendoPin) setTimeout(() => campo.current?.focus(), 50) }, [pidiendoPin])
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
    // El teclado sigue abierto para volver a intentar
    setTimeout(() => campo.current?.focus(), 30)
  }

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
      else { setError('No hay conexión. Revisa el internet e inténtalo otra vez.'); setPin(''); setTimeout(() => campo.current?.focus(), 30) }
    } finally { setCargando(false) }
  }

  return (
    <div className="entrada" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div className="turquesa" style={{ flex: 1, padding: 'calc(72px + var(--sup-arriba)) 22px 46px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
        <span className="entra" style={{ width: 68, height: 68, borderRadius: 20, background: '#fff', color: 'var(--m3)', display: 'grid', placeItems: 'center', boxShadow: '0 6px 14px -6px rgba(5,40,48,.45)' }}><Icono nombre="taxi" tam={36} peso="fill" /></span>
        <h1 className="entra entra-2" style={{ fontSize: 40, fontWeight: 650, letterSpacing: '-.025em', margin: '22px 0 0', lineHeight: 1.05 }}>Taxi Martha</h1>
        {!pidiendoPin && <p className="claro entra entra-3" style={{ fontSize: 18, margin: '8px 0 0' }}>Control de gastos</p>}
      </div>
      <div style={{ background: 'var(--fondo)', borderRadius: 'var(--r-hoja) var(--r-hoja) 0 0', marginTop: -24, padding: '24px 18px calc(30px + var(--sup-abajo))', position: 'relative' }}>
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
            {/* Un solo campo real, invisible, encima de las cajitas: así se abre el teclado numérico al tocarlas */}
            <label style={{ position: 'relative', display: 'block' }}>
              <span className="sr">PIN de 6 números</span>
              <div className={`pin ${error && !cargando ? 'error' : ''}`} aria-hidden="true">
                {Array.from({ length: 6 }, (_, i) => <span key={i} className={i < pin.length ? 'lleno' : ''} />)}
              </div>
              <input ref={campo} value={pin} inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" maxLength={6} disabled={bloqueado} readOnly={cargando}
                onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); setPin(v); setError(''); if (v.length === 6) enviar(v) }}
                style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', fontSize: 16 }} />
            </label>
            <div role="alert" style={{ minHeight: 24, display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', color: 'var(--rojo)', fontSize: 16, fontWeight: 560, textAlign: 'center' }}>
              {(bloqueado || error) && <><Icono nombre="alerta" tam={20} peso="bold" />{bloqueado ? `Demasiados intentos. Prueba de nuevo en ${plazo(bloqueo.hasta)}.` : error}</>}
            </div>
            <button type="submit" className="pulsable btn btn-pri" style={{ marginTop: 10 }} disabled={pin.length !== 6 || bloqueado || cargando}>
              {cargando ? 'Revisando…' : 'Ingresar'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
const perfil = { display: 'flex', alignItems: 'center', gap: 14, padding: 16, borderRadius: 'var(--r-tj)', fontSize: 18.5, fontWeight: 600, width: '100%', textAlign: 'left' }
const icPerfil = { width: 48, height: 48, borderRadius: 15, display: 'grid', placeItems: 'center', flex: 'none' }
const small = { display: 'block', fontSize: 15.5, fontWeight: 450, marginTop: 2 }
