import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { textoAlcance } from '../lib/alcance'
import { aNumero } from '../lib/dinero'
import { diaDe, diaMes, mesAnio, saludo, textoGuardado } from '../lib/lima'
import { Icono, Monto, Saldo } from './ui'

export default function Inicio() {
  const { isAdmin, datos, estado, guardadoEn, recargar } = useApp()
  const navigate = useNavigate()
  const [girando, setGirando] = useState(false)
  const quien = isAdmin ? 'Alonso' : 'Martha'
  const refrescar = async () => { setGirando(true); await recargar(); setTimeout(() => setGirando(false), 400) }

  const ir = (a) => () => navigate(a)

  return (
    // Calza en el alto de la pantalla: cabecera y acciones fijas; el medio solo se desplaza si no entra (iPhone 7)
    <div className="pantalla-fija">
      <header className="cab turquesa" style={{ flex: 'none' }}>
        <div className="tope">
          <h1 className="saludo" style={{ margin: 0 }}>{saludo()}, <span style={{ whiteSpace: 'nowrap' }}>{quien}</span></h1>
          <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
            <button type="button" className="bico vidrio pulsable" onClick={refrescar} aria-label="Actualizar">
              <Icono nombre="recargar" style={{ transition: 'transform 600ms var(--llega)', transform: girando ? 'rotate(360deg)' : 'none' }} />
            </button>
            <button type="button" className="bico vidrio pulsable" onClick={ir('/settings')} aria-label="Configuración"><Icono nombre="ajustes" /></button>
          </div>
        </div>
        <div className="saldo" style={{ marginTop: 20 }}>
          <div className="rot claro">Saldo actual</div>
          {datos ? <Saldo valor={datos.saldo} /> : <div style={{ height: 50, width: 210, borderRadius: 12, background: 'rgba(255,255,255,.18)', marginTop: 10 }} className="esq" />}
        </div>
      </header>

      <main className="medio con-nav cuerpo cuerpo-inicio" style={{ paddingTop: 18, paddingBottom: 16 }}>
        {estado === 'sin-conexion' && datos && (
          <div className="tj nota entra" style={{ marginBottom: 14 }}>
            <span className="ic ambar"><Icono nombre="sinRed" peso="bold" /></span>
            <div><div className="t1">Sin conexión</div><div className="t2">{textoGuardado(guardadoEn)} Se actualiza solo al volver la señal.</div></div>
          </div>
        )}
        {estado === 'error' && !datos && (
          <div className="tj nota" style={{ marginBottom: 14 }}>
            <span className="ic ambar"><Icono nombre="sinRed" peso="bold" /></span>
            <div style={{ flex: 1 }}><div className="t1">No se pudo cargar</div><div className="t2">Revisa el internet.</div>
              <button type="button" className="pulsable btn btn-sec" style={{ marginTop: 12, minHeight: 48 }} onClick={refrescar}>Intentar otra vez</button></div>
          </div>
        )}
        {!datos ? (estado !== 'error' && <Esqueleto />) : (
          <>
            <Alcance datos={datos} />
            <section className="entra entra-2">
              <div className="secc" style={{ alignItems: 'center' }}>
                <h2 className="mes" style={{ margin: 0 }}>{mesAnio(datos.hoy)}</h2>
                <button type="button" className="ver-todo pulsable" onClick={ir('/history')}>Ver historial<Icono nombre="flecha" tam={18} peso="bold" /></button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 10, marginTop: 8 }}>
                <div className="tj tj-mes" style={{ padding: '14px 15px' }}>
                  <div className="rot2"><span className="pico dep"><Icono nombre="sube" tam={17} peso="bold" /></span>Depositado</div>
                  <div className="val dep"><Monto valor={datos.depositado} /></div>
                </div>
                <div className="tj tj-mes" style={{ padding: '14px 15px' }}>
                  <div className="rot2"><span className="pico gas"><Icono nombre="baja" tam={17} peso="bold" /></span>Gastado</div>
                  <div className="val gas"><Monto valor={datos.gastado} /></div>
                </div>
              </div>
              <Ultimos datos={datos} />
            </section>
          </>
        )}
      </main>

      {/* Barra flotante en píldora, como en Electra: las acciones siempre a mano, sin bajar */}
      <nav className="barra-flotante" aria-label="Acciones">
        <div className={`pildora-nav ${isAdmin ? '' : 'sola'}`}>
          {isAdmin ? (
            <>
              <button type="button" className="nav-btn pri pulsable" onClick={ir('/add?type=gasto')}><Icono nombre="mas" peso="bold" /> Agregar viaje</button>
              <button type="button" className="nav-btn pulsable" onClick={ir('/add?type=ingreso')}><Icono nombre="deposito" /> Depositar</button>
            </>
          ) : (
            <button type="button" className="nav-btn pri pulsable" onClick={ir('/history')}><Icono nombre="historial" /> Ver historial completo</button>
          )}
        </div>
      </nav>
    </div>
  )
}

function Alcance({ datos }) {
  if (datos.saldo < 0) {
    return (
      <div className="tj nota entra" style={{ marginBottom: 16 }}>
        <span className="ic ambar"><Icono nombre="deposito" peso="bold" /></span>
        <div><div className="t1">Hace falta un depósito</div><div className="t2">El saldo quedó por debajo de cero.</div></div>
      </div>
    )
  }
  const texto = textoAlcance(datos.alcance, datos.saldo)
  if (!texto) return <div style={{ height: 8 }} />
  return (
    <div className="tj entra alcance" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '12px 16px', marginBottom: 16 }}>
      <span className="gris" style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 16, fontWeight: 500 }}><Icono nombre="taxi" style={{ color: 'var(--t700)' }} />Alcanza para</span>
      <span style={{ fontSize: 20, fontWeight: 650, letterSpacing: '-.01em', whiteSpace: 'nowrap' }}>{texto}</span>
    </div>
  )
}

function Ultimos({ datos }) {
  const { ultimoDeposito: d, ultimoViaje: v } = datos
  if (!d && !v) return null
  const fila = (t, tipo) => (
    <div className="sep fila-ult" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '13px 14px' }}>
      <span className={`tipo ${tipo}`}><Icono nombre={tipo === 'dep' ? 'deposito' : 'viaje'} tam={20} peso="bold" /></span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className="gris" style={{ fontSize: 14.5, fontWeight: 500 }}>{tipo === 'dep' ? 'Último depósito' : 'Último viaje'}</div>
        {tipo === 'gas' && t.description && <div style={{ fontSize: 17, fontWeight: 600, marginTop: 1, overflowWrap: 'anywhere' }}>{t.description}</div>}
        <div className="gris" style={{ fontSize: 14.5 }}>{diaMes(diaDe(t.date))}</div>
      </div>
      <span className={tipo} style={{ fontSize: 17.5, fontWeight: 640, flex: 'none' }}><Monto valor={aNumero(t.amount)} signo={tipo === 'dep' ? '+' : '−'} /></span>
    </div>
  )
  return <div className="lista" style={{ marginTop: 10 }}>{d && fila(d, 'dep')}{v && fila(v, 'gas')}</div>
}

function Esqueleto() {
  return (
    <div aria-busy="true" aria-label="Cargando">
      <div className="esq" style={{ height: 48, borderRadius: 20, marginBottom: 22 }} />
      <div className="esq" style={{ height: 22, width: 160 }} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
        <div className="esq" style={{ height: 96, borderRadius: 20 }} /><div className="esq" style={{ height: 96, borderRadius: 20 }} />
      </div>
      <div className="esq" style={{ height: 120, borderRadius: 20, marginTop: 10 }} />
    </div>
  )
}
