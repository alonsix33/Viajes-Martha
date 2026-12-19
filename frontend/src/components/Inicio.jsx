import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { textoAlcance } from '../lib/alcance'
import { aNumero } from '../lib/dinero'
import { diaDe, diaMes, horaCorta, mesAnio, saludo } from '../lib/lima'
import { Icono, Monto, Saldo } from './ui'

export default function Inicio() {
  const { isAdmin, logout, datos, estado, guardadoEn, recargar } = useApp()
  const [girando, setGirando] = useState(false)
  const quien = isAdmin ? 'Alonso' : 'Martha'
  const refrescar = async () => { setGirando(true); await recargar(); setTimeout(() => setGirando(false), 400) }

  return (
    <div style={{ minHeight: '100vh' }}>
      <header className="cab turquesa">
        <div className="tope">
          <h1 className="saludo" style={{ margin: 0 }}>{saludo()}, {quien}</h1>
          <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
            <button type="button" className="bico vidrio pulsable" onClick={refrescar} aria-label="Actualizar">
              <Icono nombre="recargar" style={{ transition: 'transform 600ms var(--llega)', transform: girando ? 'rotate(360deg)' : 'none' }} />
            </button>
            <Link to="/settings" className="bico vidrio pulsable" aria-label="Configuración"><Icono nombre="ajustes" /></Link>
          </div>
        </div>
        <div className="saldo" style={{ marginTop: 24 }}>
          <div className="rot claro">Saldo actual</div>
          {datos ? <Saldo valor={datos.saldo} /> : <div style={{ height: 50, width: 210, borderRadius: 12, background: 'rgba(255,255,255,.18)', marginTop: 10 }} className="esq" />}
        </div>
      </header>

      <main className="cuerpo">
        {estado === 'sin-conexion' && datos && (
          <div className="tj nota entra" style={{ marginBottom: 14 }}>
            <span className="ic ambar"><Icono nombre="sinRed" peso="bold" /></span>
            <div><div className="t1">Sin conexión</div><div className="t2">Lo que ves es de las {horaCorta(new Date(guardadoEn))}. Se actualiza solo al volver la señal.</div></div>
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
              <div className="secc"><h2 className="mes" style={{ margin: 0 }}>{mesAnio(datos.hoy)}</h2><span className="pildora">Este mes</span></div>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 10, marginTop: 12 }}>
                <div className="tj" style={{ padding: '15px 15px 16px' }}>
                  <div className="rot2"><span className="pico dep"><Icono nombre="sube" tam={17} peso="bold" /></span>Depositado</div>
                  <div className="val dep"><Monto valor={datos.depositado} /></div>
                </div>
                <div className="tj" style={{ padding: '15px 15px 16px' }}>
                  <div className="rot2"><span className="pico gas"><Icono nombre="baja" tam={17} peso="bold" /></span>Gastado</div>
                  <div className="val gas"><Monto valor={datos.gastado} /></div>
                </div>
                <div className="tj" style={{ gridColumn: '1 / -1', padding: '15px 15px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="rot2"><span className="pico neu"><Icono nombre="viaje" tam={17} peso="bold" /></span>Viajes este mes</span>
                  <span className="val" style={{ margin: 0, fontSize: 'clamp(26px, 8.6vw, 32px)' }}>{datos.viajesMes}</span>
                </div>
              </div>
              <Ultimos datos={datos} />
            </section>
          </>
        )}

        <section className="entra entra-3">
          <h2 className="h2">Acciones rápidas</h2>
          {isAdmin ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 10 }}>
              <Link to="/add?type=gasto" className="mosaico pri pulsable"><span className="ic"><Icono nombre="mas" tam={24} peso="bold" /></span>Agregar viaje</Link>
              <Link to="/add?type=ingreso" className="mosaico pri pulsable"><span className="ic"><Icono nombre="deposito" tam={24} /></span>Depositar</Link>
              <Link to="/history" className="mosaico sec pulsable"><span className="ic"><Icono nombre="historial" tam={24} /></span>Historial</Link>
              <Link to="/settings" className="mosaico sec pulsable"><span className="ic"><Icono nombre="ajustes" tam={24} /></span>Ajustes</Link>
            </div>
          ) : (
            <>
              <Link to="/history" className="btn btn-pri pulsable"><Icono nombre="historial" /> Ver historial completo</Link>
              <Link to="/settings" className="btn btn-sec pulsable" style={{ marginTop: 10 }}><Icono nombre="ajustes" /> Configuración</Link>
            </>
          )}
          <button type="button" onClick={logout} className="pulsable gris" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, width: '100%', fontSize: 16, minHeight: 48, marginTop: 14 }}>
            <Icono nombre="persona" tam={18} /> Cambiar usuario ({quien})
          </button>
        </section>
      </main>
    </div>
  )
}

function Alcance({ datos }) {
  if (datos.saldo < 0) {
    return (
      <div className="tj nota entra" style={{ marginBottom: 22 }}>
        <span className="ic ambar"><Icono nombre="deposito" peso="bold" /></span>
        <div><div className="t1">Hace falta un depósito</div><div className="t2">El saldo quedó por debajo de cero.</div></div>
      </div>
    )
  }
  const texto = textoAlcance(datos.alcance, datos.saldo)
  if (!texto) return <div style={{ height: 8 }} />
  return (
    <div className="tj entra" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '12px 16px', marginBottom: 22 }}>
      <span className="gris" style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 16, fontWeight: 500 }}><Icono nombre="taxi" style={{ color: 'var(--t700)' }} />Alcanza para</span>
      <span style={{ fontSize: 20, fontWeight: 650, letterSpacing: '-.01em', whiteSpace: 'nowrap' }}>{texto}</span>
    </div>
  )
}

function Ultimos({ datos }) {
  const { ultimoDeposito: d, ultimoViaje: v } = datos
  if (!d && !v) return null
  const fila = (t, tipo) => (
    <div className="sep" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '13px 14px' }}>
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
        <div className="esq" style={{ height: 64, borderRadius: 20, gridColumn: '1 / -1' }} />
      </div>
      <div className="esq" style={{ height: 120, borderRadius: 20, marginTop: 10 }} />
    </div>
  )
}
