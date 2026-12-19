import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { getTransactions, updatePin } from '../services/api'
import { historialCsv, nombreCsv } from '../lib/csv'
import { diaMes, hoyLima } from '../lib/lima'
import { Hoja, Icono, Listo, useAtras } from './ui'

const CLAVE_DESCARGA = 'taxi_martha_last_export'

export default function Ajustes() {
  const atras = useAtras()
  const navigate = useNavigate()
  // Al volver a entrar, se parte del Inicio (no de Configuración)
  const cambiarUsuario = () => { navigate('/', { replace: true }); logout() }
  const { isAdmin, isDark, toggleTheme, logout, mostrarAviso } = useApp()
  const [pin, setPin] = useState(false)
  const [descargando, setDescargando] = useState(false)
  const [ultima, setUltima] = useState(() => localStorage.getItem(CLAVE_DESCARGA))

  const descargar = async () => {
    if (descargando) return
    setDescargando(true)
    try {
      const csv = historialCsv(await getTransactions())
      const archivo = nombreCsv()
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a'); a.href = url; a.download = archivo; document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
      const hoy = hoyLima(); localStorage.setItem(CLAVE_DESCARGA, hoy); setUltima(hoy)
      mostrarAviso({ lugar: 'abajo', icono: 'check', titulo: 'Historial descargado', detalle: archivo, dura: 3200 })
    } catch {
      mostrarAviso({ lugar: 'abajo', icono: 'alerta', titulo: 'No se pudo descargar', detalle: 'Revisa el internet e inténtalo otra vez.', dura: 4000 })
    } finally { setDescargando(false) }
  }
  // Se guarda en cada teléfono: lo dice, para que Martha no lea «nunca» si Alonso ya descargó
  const ultimaTexto = ultima?.length === 10 ? `Última descarga en este teléfono: ${ultima === hoyLima() ? 'hoy' : diaMes(ultima)}` : 'Un archivo para Excel con todos los movimientos'

  return (
    <div style={{ minHeight: '100%' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 6, padding: 'calc(12px + var(--sup-arriba)) 18px 14px' }}>
        <button type="button" className="bico pulsable" style={{ marginLeft: -10 }} onClick={atras} aria-label="Volver"><Icono nombre="atras" tam={24} /></button>
        <h1 style={{ fontSize: 21, fontWeight: 650, margin: 0 }}>Configuración</h1>
      </header>
      <main style={{ padding: '0 18px calc(30px + var(--sup-abajo))' }}>
        <Grupo titulo="Apariencia">
          <button type="button" className="fila-pulsable" style={fila} onClick={toggleTheme} role="switch" aria-checked={isDark}>
            <Ic n="luna" gris /><Textos t1="Modo oscuro" t2={isDark ? 'Activado' : 'Desactivado'} /><span className={`interruptor ${isDark ? 'on' : ''}`} style={{ marginLeft: 'auto' }} />
          </button>
        </Grupo>
        <Grupo titulo="Usuario">
          <button type="button" className="fila-pulsable" style={fila} onClick={cambiarUsuario}><Ic n="persona" gris /><Textos t1="Cambiar usuario" t2={`Sesión como ${isAdmin ? 'Alonso' : 'Martha'}`} /><Ir /></button>
        </Grupo>
        {isAdmin && (
          <Grupo titulo="Seguridad">
            <button type="button" className="fila-pulsable" style={fila} onClick={() => setPin(true)}><Ic n="candado" /><Textos t1="Cambiar PIN" t2="Para entrar como Alonso" /><Ir /></button>
          </Grupo>
        )}
        <Grupo titulo="Datos">
          <button type="button" className="fila-pulsable" style={fila} onClick={descargar} aria-busy={descargando}><Ic n="descargar" /><Textos t1={descargando ? 'Preparando el archivo…' : 'Descargar el historial'} t2={ultimaTexto} /><Ir /></button>
        </Grupo>
        <Grupo titulo="Información">
          <div style={fila}><Ic n="taxi" peso="fill" /><Textos t1="Taxi Martha" t2="Versión 2.0" /></div>
        </Grupo>
      </main>
      <Hoja abierta={pin} onCerrar={() => setPin(false)} etiqueta="Cambiar PIN">{pin && <CambiarPin onCerrar={() => setPin(false)} />}</Hoja>
    </div>
  )
}

function CambiarPin({ onCerrar }) {
  const [f, setF] = useState({ actual: '', nuevo: '', otra: '' })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [listo, setListo] = useState(false)
  const solo6 = (v) => v.replace(/\D/g, '').slice(0, 6)
  const valido = f.actual.length === 6 && f.nuevo.length === 6 && f.otra.length === 6
  const guardar = async () => {
    if (!valido || guardando) return
    if (f.nuevo !== f.otra) { setError('Los PIN nuevos no coinciden.'); return }
    if (f.nuevo === f.actual) { setError('El PIN nuevo es igual al actual.'); return }
    setGuardando(true); setError('')
    try { await updatePin(f.actual, f.nuevo); setListo(true); setTimeout(onCerrar, 2000) }
    catch (e) { setError(e.response?.status === 403 ? 'El PIN actual no es correcto.' : e.response?.status === 429 ? 'Demasiados intentos. Prueba en unos minutos.' : 'No se pudo guardar. Inténtalo otra vez.'); setGuardando(false) }
  }
  if (listo) return <Listo titulo="PIN actualizado" detalle="Úsalo la próxima vez que entres como Alonso." />
  const campo = (k, t, ph) => (
    <div className="campo"><label htmlFor={`pin-${k}`}>{t}</label>
      <div className="caja"><input id={`pin-${k}`} type="password" inputMode="numeric" pattern="[0-9]*" autoComplete={k === 'actual' ? 'current-password' : 'new-password'} placeholder={ph} value={f[k]} onChange={(e) => { setF({ ...f, [k]: solo6(e.target.value) }); setError('') }} /></div></div>
  )
  return (
    <>
      <h3>Cambiar PIN</h3><p className="sub">Primero el actual, después el nuevo dos veces.</p>
      {campo('actual', 'PIN actual', '6 números')}{campo('nuevo', 'PIN nuevo', '6 números')}{campo('otra', 'Repite el PIN nuevo', '6 números')}
      {error && <div role="alert" style={{ color: 'var(--rojo)', fontSize: 15.5, marginTop: 12, fontWeight: 560 }}>{error}</div>}
      <div className="dos-btn" style={{ marginTop: 20 }}>
        <button type="button" className="btn btn-sec pulsable" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="btn btn-pri pulsable" onClick={guardar} disabled={!valido || guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </>
  )
}

const fila = { display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', width: '100%', textAlign: 'left', minHeight: 64 }
const Grupo = ({ titulo, children }) => (<section><h2 className="gris" style={{ fontSize: 15, fontWeight: 600, margin: '22px 4px 8px' }}>{titulo}</h2><div className="lista">{children}</div></section>)
const Ic = ({ n, gris, rojo, peso }) => <span className={rojo ? 'tipo gas' : gris ? 'tipo' : 'tipo dep'} style={gris ? { background: 'var(--sup-2)', color: 'var(--tinta-2)' } : undefined}><Icono nombre={n} peso={peso} /></span>
const Textos = ({ t1, t2 }) => <span style={{ minWidth: 0 }}><span style={{ display: 'block', fontSize: 17, fontWeight: 600 }}>{t1}</span>{t2 && <span className="gris" style={{ display: 'block', fontSize: 15, marginTop: 1 }}>{t2}</span>}</span>
const Ir = () => <span style={{ marginLeft: 'auto', color: 'var(--gris-3)', flex: 'none' }}><Icono nombre="ir" tam={20} /></span>
