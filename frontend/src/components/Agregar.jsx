import React, { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { createTransaction } from '../services/api'
import { aNumero, limpiarMonto, soles } from '../lib/dinero'
import { diaConHoy, hoyLima, paraGuardar } from '../lib/lima'
import { Hoja, Icono, Listo, useAtras } from './ui'

export const MAX_MONTO = 99999.99
const CLAVE_BORRADOR = 'taxi_martha_borrador'

/** Campo de fecha: se ve «Hoy, viernes 18 de diciembre»; al tocarlo abre el calendario del iPhone. */
export function CampoFecha({ dia, onCambiar, id }) {
  const hoy = hoyLima()
  return (
    <div className="caja pulsable" style={{ position: 'relative', justifyContent: 'space-between' }}>
      <span>{diaConHoy(dia, hoy)}</span><Icono nombre="calendario" />
      <input id={id} type="date" value={dia} max={hoy} min="2020-01-01" aria-label="Fecha"
        onChange={(e) => e.target.value && onCambiar(e.target.value > hoy ? hoy : e.target.value)}
        style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%' }} />
    </div>
  )
}

export default function Agregar() {
  const navigate = useNavigate(), atras = useAtras()
  const [params] = useSearchParams()
  const { recargar } = useApp()
  // Si la sesión venció al guardar, lo escrito se guarda aquí y vuelve tras ingresar el PIN
  const [borrador] = useState(() => { try { return JSON.parse(sessionStorage.getItem(CLAVE_BORRADOR)) } catch { return null } })
  useEffect(() => { sessionStorage.removeItem(CLAVE_BORRADOR) }, []) // se borra fuera del inicializador (StrictMode lo llama dos veces)
  const [tipo, setTipo] = useState(borrador?.tipo ?? (params.get('type') === 'ingreso' ? 'ingreso' : 'gasto'))
  const [monto, setMonto] = useState(borrador?.monto ?? '')
  const [desc, setDesc] = useState(borrador?.desc ?? '')
  const [dia, setDia] = useState(borrador?.dia ?? hoyLima())
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [hecho, setHecho] = useState(null)
  const campoMonto = useRef(null)
  const enviando = useRef(false) // dos toques en el mismo instante no mandan dos viajes
  useEffect(() => { setTimeout(() => campoMonto.current?.focus(), 250) }, [])

  const valor = aNumero(monto)
  const faltaDesc = tipo === 'gasto' && desc.trim().length < 3
  const valido = valor > 0 && valor <= MAX_MONTO && !faltaDesc

  const guardar = async (e) => {
    e?.preventDefault()
    if (!valido || guardando || enviando.current) return
    enviando.current = true
    setGuardando(true); setError('')
    try {
      const descripcion = desc.trim() || (tipo === 'ingreso' ? 'Depósito' : '')
      await createTransaction({ type: tipo, amount: Math.round(valor * 100) / 100, description: descripcion, date: paraGuardar(dia) })
      setHecho({ titulo: tipo === 'gasto' ? 'Viaje guardado' : 'Depósito guardado', detalle: `${tipo === 'gasto' ? descripcion + ' · ' : ''}${soles(valor)} · ${diaConHoy(dia).split(',')[0].toLowerCase()}` })
      recargar()
      setTimeout(() => navigate('/', { replace: true }), 1500)
    } catch (err) {
      if (err.response?.status === 401) { try { sessionStorage.setItem(CLAVE_BORRADOR, JSON.stringify({ tipo, monto, desc, dia })) } catch { /* nada */ } }
      setError(err.response?.status === 401 ? '' : 'No se pudo guardar. Revisa el internet e inténtalo otra vez.')
      setGuardando(false); enviando.current = false
    }
  }

  return (
    <div style={{ minHeight: '100vh' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 6, padding: 'calc(12px + var(--sup-arriba)) 18px 14px' }}>
        <button type="button" className="bico pulsable" style={{ marginLeft: -10 }} onClick={atras} aria-label="Volver"><Icono nombre="atras" tam={24} /></button>
        <h1 style={{ fontSize: 21, fontWeight: 650, margin: 0 }}>{tipo === 'gasto' ? 'Nuevo viaje' : 'Nuevo depósito'}</h1>
      </header>
      <form onSubmit={guardar} style={{ padding: '4px 18px calc(120px + var(--sup-abajo))' }} noValidate>
        <div className="seg" role="group" aria-label="Tipo">
          <button type="button" aria-pressed={tipo === 'gasto'} onClick={() => setTipo('gasto')}><Icono nombre="viaje" peso="bold" style={{ color: tipo === 'gasto' ? 'var(--rojo)' : undefined }} /> Viaje</button>
          <button type="button" aria-pressed={tipo === 'ingreso'} onClick={() => setTipo('ingreso')}><Icono nombre="deposito" peso="bold" style={{ color: tipo === 'ingreso' ? 'var(--t700)' : undefined }} /> Depósito</button>
        </div>
        <div className="campo">
          <label htmlFor="monto">Monto</label>
          <div className="caja grande"><span className="pre">S/</span>
            <input id="monto" ref={campoMonto} inputMode="decimal" autoComplete="off" placeholder="0.00" value={monto} onChange={(e) => setMonto(limpiarMonto(e.target.value))} />
          </div>
          {valor > MAX_MONTO && <div className="ayuda" style={{ color: 'var(--rojo)' }}>El monto máximo es {soles(MAX_MONTO)}.</div>}
        </div>
        <div className="campo">
          <label htmlFor="desc">{tipo === 'gasto' ? '¿A dónde fue?' : 'Nota (opcional)'}</label>
          <div className="caja"><input id="desc" maxLength={120} autoComplete="off" placeholder={tipo === 'gasto' ? 'Por ejemplo: Casa a la clínica' : 'Por ejemplo: Depósito semanal'} value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
          {valor > 0 && faltaDesc && <div className="ayuda">Escribe a dónde fue (3 letras o más) para poder guardar.</div>}
        </div>
        <div className="campo"><label htmlFor="fecha">Fecha</label><CampoFecha id="fecha" dia={dia} onCambiar={setDia} /></div>
        {error && <div role="alert" className="tj nota" style={{ marginTop: 16 }}><span className="ic ambar"><Icono nombre="alerta" peso="bold" /></span><div className="t2" style={{ marginTop: 8 }}>{error}</div></div>}
        <div className="barra-inf"><div className="dos-btn">
          <button type="button" className="btn btn-sec pulsable" onClick={atras} disabled={guardando}>Cancelar</button>
          <button type="submit" className={`btn pulsable ${hecho ? 'btn-hecho' : 'btn-pri'}`} disabled={!valido || guardando}><Icono nombre="check" peso="bold" /> {guardando && !hecho ? 'Guardando…' : 'Guardar'}</button>
        </div></div>
      </form>
      <Hoja abierta={!!hecho} onCerrar={() => navigate('/', { replace: true })} etiqueta="Guardado">{hecho && <Listo titulo={hecho.titulo} detalle={hecho.detalle} />}</Hoja>
    </div>
  )
}
