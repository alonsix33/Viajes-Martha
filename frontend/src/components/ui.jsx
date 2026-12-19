import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, Backspace, ArrowsClockwise, CalendarBlank, CarProfile, CaretRight, Check, ClockCounterClockwise, DownloadSimple, Eye,
  GearSix, LockSimple, Moon, PencilSimple, PiggyBank, Plus, SignOut, Taxi, Trash, TrendDown, TrendUp, User, WarningCircle, WifiSlash,
} from '@phosphor-icons/react'
import { useApp } from '../context/AppContext'
import { piezas } from '../lib/dinero'

/** Los íconos de la app, en un solo lugar: el depósito es la alcancía (la eligió Alonso). */
export const ICONOS = {
  atras: ArrowLeft, flecha: ArrowRight, borrarTecla: Backspace, recargar: ArrowsClockwise, calendario: CalendarBlank, viaje: CarProfile, ir: CaretRight, check: Check,
  historial: ClockCounterClockwise, descargar: DownloadSimple, ojo: Eye, ajustes: GearSix, candado: LockSimple, luna: Moon, editar: PencilSimple,
  deposito: PiggyBank, mas: Plus, salir: SignOut, taxi: Taxi, borrar: Trash, sube: TrendUp, baja: TrendDown, persona: User, alerta: WarningCircle, sinRed: WifiSlash,
}
export function Icono({ nombre, tam = 22, peso = 'regular', ...resto }) {
  const C = ICONOS[nombre]
  return C ? <C size={tam} weight={peso} aria-hidden="true" {...resto} /> : null
}

/** Un monto: «S/ 1,234.50», con el símbolo algo más chico. `signo`: '+' o '−'. */
export function Monto({ valor, signo, className = '' }) {
  const p = piezas(valor)
  const s = signo ?? (p.negativo ? '−' : '')
  return (
    <span className={`m ${className}`}>
      <span className="sr">{`${s === '−' ? 'menos ' : s === '+' ? 'más ' : ''}${p.entero}.${p.cent} soles`}</span>
      <span aria-hidden="true">{s && <span className="sg">{s}</span>}<span className="sim">S/</span>{p.entero}.{p.cent}</span>
    </span>
  )
}

/** El saldo grande: cuenta hasta el número nuevo cuando cambia (un depósito en vivo). */
export function Saldo({ valor }) {
  const [mostrado, setMostrado] = useState(valor)
  const previo = useRef(valor)
  useEffect(() => {
    const ini = previo.current, fin = valor
    previo.current = valor
    if (ini === fin || ini == null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setMostrado(fin); return undefined }
    let raf, t0
    const paso = (now) => {
      t0 = t0 ?? now
      const k = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - k, 3)
      setMostrado(Math.round((ini + (fin - ini) * e) * 100) / 100)
      if (k < 1) raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [valor])
  const p = piezas(mostrado)
  return (
    <div className="cifra-saldo m" aria-live="polite">
      <span className="sr">{`${p.negativo ? 'menos ' : ''}${piezas(valor).entero}.${piezas(valor).cent} soles`}</span>
      <span aria-hidden="true">{p.negativo && <span className="sg">−</span>}<span className="sim">S/</span>{p.entero}<span className="cent">.{p.cent}</span></span>
    </div>
  )
}

/** «Atrás» que nunca saca de la app: si se entró directo a esta pantalla, vuelve al inicio. */
export function useAtras() {
  const navigate = useNavigate(), location = useLocation()
  return useCallback(() => (location.key === 'default' ? navigate('/', { replace: true }) : navigate(-1)), [navigate, location.key])
}

/**
 * Hoja que sube desde abajo. Se cierra con: el velo, Escape, «Cancelar» o
 * arrastrándola hacia abajo desde el asa o la parte de arriba.
 */
export function Hoja({ abierta, onCerrar, children, etiqueta }) {
  const [visible, setVisible] = useState(abierta)
  const [cerrando, setCerrando] = useState(false)
  const ref = useRef(null)
  const arrastre = useRef(null)
  useEffect(() => {
    if (abierta) { setVisible(true); setCerrando(false) }
    else if (visible) { setCerrando(true); const t = setTimeout(() => { setVisible(false); setCerrando(false) }, 240); return () => clearTimeout(t) }
    return undefined
  }, [abierta]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!visible) return undefined
    const tecla = (e) => { if (e.key === 'Escape') onCerrar() }
    document.addEventListener('keydown', tecla)
    const previo = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', tecla); document.body.style.overflow = previo }
  }, [visible, onCerrar])
  if (!visible) return null
  const empieza = (e) => {
    const y = e.touches ? e.touches[0].clientY : e.clientY
    const caja = ref.current.getBoundingClientRect()
    if (y - caja.top > 60 && ref.current.scrollTop > 0) return // dentro del contenido: deja desplazar
    arrastre.current = { y0: y, dy: 0 }
  }
  const mueve = (e) => {
    if (!arrastre.current) return
    const y = e.touches ? e.touches[0].clientY : e.clientY
    const dy = Math.max(0, y - arrastre.current.y0); arrastre.current.dy = dy
    ref.current.style.transition = 'none'; ref.current.style.transform = `translateY(${dy}px)`
  }
  const suelta = () => {
    if (!arrastre.current) return
    const { dy } = arrastre.current; arrastre.current = null
    ref.current.style.transition = 'transform 260ms var(--llega)'
    if (dy > 90) onCerrar()
    else ref.current.style.transform = ''
  }
  return (
    <>
      <div className={`velo ${cerrando ? 'cerrando' : ''}`} onClick={onCerrar} aria-hidden="true" />
      <div ref={ref} className={`hoja ${cerrando ? 'cerrando' : ''}`} role="dialog" aria-modal="true" aria-label={etiqueta}
        onTouchStart={empieza} onTouchMove={mueve} onTouchEnd={suelta} onTouchCancel={suelta} onMouseDown={empieza} onMouseMove={mueve} onMouseUp={suelta} onMouseLeave={suelta}>
        <div className="asa" />
        {children}
      </div>
    </>
  )
}

/** El aviso flotante (depósito en vivo, «Deshacer», historial descargado). Uno a la vez. */
export function Avisos() {
  const { aviso, cerrarAviso } = useApp()
  const [saliendo, setSaliendo] = useState(false)
  useEffect(() => {
    if (!aviso) return undefined
    setSaliendo(false)
    const t1 = setTimeout(() => setSaliendo(true), aviso.dura ?? 3000)
    const t2 = setTimeout(() => cerrarAviso(aviso.id), (aviso.dura ?? 3000) + 260)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [aviso]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!aviso) return null
  const accion = () => { if (saliendo) return; const id = aviso.id; setSaliendo(true); setTimeout(() => cerrarAviso(id), 260); aviso.onAccion?.() }
  return (
    <div className={`aviso ${aviso.lugar ?? 'abajo'} ${saliendo ? 'saliendo' : ''}`} role="status" aria-live="polite" key={aviso.id}>
      <span className="ic"><Icono nombre={aviso.icono ?? 'check'} tam={22} peso="bold" /></span>
      <div style={{ minWidth: 0 }}>
        <div className="t1">{aviso.titulo}</div>
        {aviso.detalle && <div className="t2">{aviso.detalle}</div>}
      </div>
      {aviso.accion && <button type="button" className="accion" onClick={accion}>{aviso.accion}</button>}
    </div>
  )
}

/** El check que se dibuja en una confirmación. */
export function Listo({ titulo, detalle }) {
  return (
    <div className="listo">
      <span className="circ"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" /></svg></span>
      <div className="t1">{titulo}</div>
      {detalle && <div className="t2">{detalle}</div>}
    </div>
  )
}
