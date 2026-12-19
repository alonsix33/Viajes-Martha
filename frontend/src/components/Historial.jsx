import React, { useCallback, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { createTransaction, deleteTransaction, updateTransaction } from '../services/api'
import { aNumero, formato, limpiarMonto, soles } from '../lib/dinero'
import { diaDe, diaLargo, diaSemana, mesAnio, paraGuardar } from '../lib/lima'
import { CampoFecha, MAX_MONTO } from './Agregar'
import { Hoja, Icono, Monto, useAtras } from './ui'

const FILTROS = [['all', 'Todas'], ['gasto', 'Viajes'], ['ingreso', 'Depósitos']]
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const nombre = (t) => (t.type === 'ingreso' ? 'Depósito' : t.description || 'Viaje')

export default function Historial() {
  const atras = useAtras()
  const { isAdmin, movs, estado, recargar, mostrarAviso } = useApp()
  const [filtro, setFiltro] = useState('all')
  const [editando, setEditando] = useState(null)
  const [borrando, setBorrando] = useState(null)
  const ocupado = useRef(false)

  const lista = useMemo(() => (movs ?? [])
    .filter((t) => filtro === 'all' || t.type === filtro)
    .slice().sort((a, b) => (diaDe(b.date) + (b.created_at ?? '') + String(b.id).padStart(10, '0')).localeCompare(diaDe(a.date) + (a.created_at ?? '') + String(a.id).padStart(10, '0'))), [movs, filtro])

  // Mes → día → movimientos, en el orden en que llegan
  const meses = useMemo(() => {
    const out = []
    for (const t of lista) {
      const dia = diaDe(t.date), mes = dia.slice(0, 7)
      let m = out[out.length - 1]
      if (!m || m.mes !== mes) out.push((m = { mes, dias: [], viajes: 0, depositos: 0 }))
      let d = m.dias[m.dias.length - 1]
      if (!d || d.dia !== dia) m.dias.push((d = { dia, movs: [] }))
      d.movs.push(t); t.type === 'gasto' ? m.viajes++ : m.depositos++
    }
    return out
  }, [lista])

  const borrar = useCallback(async () => {
    if (!borrando || ocupado.current) return
    ocupado.current = true
    const t = borrando; setBorrando(null)
    try {
      await deleteTransaction(t.id); recargar()
      mostrarAviso({
        lugar: 'abajo', icono: 'borrar', titulo: t.type === 'gasto' ? 'Viaje eliminado' : 'Depósito eliminado', detalle: `${nombre(t)} · ${soles(t.amount)}`, accion: 'Deshacer', dura: 5000,
        onAccion: async () => {
          try { await createTransaction({ type: t.type, amount: aNumero(t.amount), description: t.description ?? '', date: paraGuardar(diaDe(t.date)), restaurado: true }); recargar() }
          catch (e) {
            // Arriba, para no tapar «Soy Alonso»; con el nombre y el monto, que ya no se ven en la lista
            const que = `${nombre(t)} · ${soles(t.amount)}`, donde = t.type === 'gasto' ? '«Agregar viaje»' : '«Depositar»'
            mostrarAviso({ lugar: 'arriba', icono: 'alerta', titulo: 'No se pudo deshacer', detalle: e.response?.status === 401 ? `Tu sesión venció. Vuelve a anotar: ${que}` : e.response ? `Vuelve a anotarlo desde ${donde}: ${que}` : `Revisa el internet y vuelve a anotar: ${que}`, dura: 8000 })
          }
        },
      })
    } catch { mostrarAviso({ lugar: 'abajo', icono: 'alerta', titulo: 'No se pudo eliminar', detalle: 'Revisa el internet e inténtalo otra vez.', dura: 4000 }) }
    finally { ocupado.current = false }
  }, [borrando, recargar, mostrarAviso])

  const contador = filtro === 'gasto' ? plural(lista.length, 'viaje', 'viajes') : filtro === 'ingreso' ? plural(lista.length, 'depósito', 'depósitos') : plural(lista.length, 'movimiento', 'movimientos')

  return (
    <div style={{ minHeight: '100vh' }}>
      <header className="cab-h turquesa">
        <div className="tope" style={{ justifyContent: 'flex-start', gap: 6 }}>
          <button type="button" className="bico pulsable" style={{ marginLeft: -10 }} onClick={atras} aria-label="Volver"><Icono nombre="atras" tam={24} /></button>
          <div><h1 className="titulo-h" style={{ margin: 0 }}>Historial</h1><div className="sub-h claro">{movs ? contador : ' '}</div></div>
        </div>
        <div className="filtros" role="group" aria-label="Filtrar">
          {FILTROS.map(([k, t]) => <button key={k} type="button" className="filtro pulsable" aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{t}</button>)}
        </div>
      </header>
      <main className="cuerpo">
        {!movs && estado !== 'error' && <div aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="esq" style={{ height: 72, borderRadius: 20, marginTop: 12 }} />)}</div>}
        {!movs && estado === 'error' && <Vacio icono="sinRed" titulo="No se pudo cargar" texto="Revisa el internet." accion={<button type="button" className="btn btn-sec pulsable" style={{ marginTop: 16 }} onClick={recargar}>Intentar otra vez</button>} />}
        {movs && lista.length === 0 && (filtro === 'ingreso' ? <Vacio icono="deposito" titulo="Todavía no hay depósitos" texto="Cuando entre uno, aparecerá aquí con su fecha." />
          : filtro === 'gasto' ? <Vacio icono="viaje" titulo="Todavía no hay viajes" texto="Cuando se anote uno, aparecerá aquí con su fecha." />
            : <Vacio icono="historial" titulo="Todavía no hay movimientos" texto={isAdmin ? 'Agrega el primer depósito o viaje desde el inicio.' : 'Cuando haya movimientos, aparecerán aquí.'} />)}
        {meses.map((m) => (
          <section key={m.mes} style={{ marginBottom: 18 }}>
            <div className="grupo-mes"><span>{mesAnio(m.mes + '-01')}</span><span>{[m.viajes && plural(m.viajes, 'viaje', 'viajes'), m.depositos && plural(m.depositos, 'depósito', 'depósitos')].filter(Boolean).join(' · ')}</span></div>
            {m.dias.map((d) => (
              <div key={d.dia}>
                <div className="dia">{diaSemana(d.dia)}</div>
                <div className="lista">
                  {d.movs.map((t) => <Fila key={t.id} t={t} admin={isAdmin} onEditar={() => setEditando(t)} onBorrar={() => setBorrando(t)} />)}
                </div>
              </div>
            ))}
          </section>
        ))}
      </main>
      <Hoja abierta={!!editando} onCerrar={() => setEditando(null)} etiqueta="Editar">{editando && <Editar t={editando} onListo={() => { setEditando(null); recargar() }} onCancelar={() => setEditando(null)} />}</Hoja>
      <Hoja abierta={!!borrando} onCerrar={() => setBorrando(null)} etiqueta="Eliminar">
        {borrando && (
          <>
            <h3>{borrando.type === 'gasto' ? '¿Eliminar este viaje?' : '¿Eliminar este depósito?'}</h3>
            <p className="sub">{nombre(borrando)} · {soles(borrando.amount)} · {diaLargo(diaDe(borrando.date)).toLowerCase()}</p>
            <div className="dos-btn" style={{ marginTop: 20 }}>
              <button type="button" className="btn btn-sec pulsable" onClick={() => setBorrando(null)}>Cancelar</button>
              <button type="button" className="btn btn-rojo pulsable" onClick={borrar}><Icono nombre="borrar" peso="bold" /> Eliminar</button>
            </div>
          </>
        )}
      </Hoja>
    </div>
  )
}

function Fila({ t, admin, onEditar, onBorrar }) {
  const tipo = t.type === 'gasto' ? 'gas' : 'dep'
  const monto = <span className={`${tipo} monto-fila`}><Monto valor={aNumero(t.amount)} signo={tipo === 'gas' ? '−' : '+'} /></span>
  return (
    <div className="fila sep">
      <span className={`tipo ${tipo}`}><Icono nombre={tipo === 'gas' ? 'viaje' : 'deposito'} tam={20} peso="bold" /></span>
      <div className="txt"><div className="desc">{nombre(t)}</div>{admin && <div style={{ marginTop: 2 }}>{monto}</div>}</div>
      {admin ? (
        <span className="acciones">
          <button type="button" className="pulsable" onClick={onEditar} aria-label={`Editar ${nombre(t)}`}><Icono nombre="editar" tam={21} /></button>
          <button type="button" className="pulsable" onClick={onBorrar} aria-label={`Eliminar ${nombre(t)}`}><Icono nombre="borrar" tam={21} /></button>
        </span>
      ) : monto}
    </div>
  )
}

function Editar({ t, onListo, onCancelar }) {
  const [monto, setMonto] = useState(formato(t.amount).replace(/,/g, ''))
  const [desc, setDesc] = useState(t.description ?? '')
  const [dia, setDia] = useState(diaDe(t.date))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const enviando = useRef(false)
  const valor = aNumero(monto)
  const valido = valor > 0 && valor <= MAX_MONTO && (t.type !== 'gasto' || desc.trim().length >= 3)
  const guardar = async () => {
    if (!valido || guardando || enviando.current) return
    enviando.current = true
    setGuardando(true); setError('')
    try { await updateTransaction(t.id, { amount: Math.round(valor * 100) / 100, description: desc.trim() || (t.type === 'ingreso' ? 'Depósito' : ''), date: paraGuardar(dia) }); onListo() }
    catch { setError('No se pudo guardar. Inténtalo otra vez.'); setGuardando(false); enviando.current = false }
  }
  return (
    <>
      <h3>{t.type === 'gasto' ? 'Editar viaje' : 'Editar depósito'}</h3>
      <div className="campo"><label htmlFor="e-monto">Monto</label><div className="caja"><span className="pre">S/</span><input id="e-monto" inputMode="decimal" value={monto} onChange={(e) => setMonto(limpiarMonto(e.target.value))} /></div></div>
      <div className="campo"><label htmlFor="e-desc">{t.type === 'gasto' ? '¿A dónde fue?' : 'Nota (opcional)'}</label><div className="caja"><input id="e-desc" maxLength={120} value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
        {t.type === 'gasto' && desc.trim().length < 3 && <div className="ayuda">Escribe a dónde fue (3 letras o más) para poder guardar.</div>}</div>
      <div className="campo"><label htmlFor="e-fecha">Fecha</label><CampoFecha id="e-fecha" dia={dia} onCambiar={setDia} /></div>
      {error && <div role="alert" style={{ color: 'var(--rojo)', fontSize: 15.5, marginTop: 12 }}>{error}</div>}
      <div className="dos-btn" style={{ marginTop: 20 }}>
        <button type="button" className="btn btn-sec pulsable" onClick={onCancelar}>Cancelar</button>
        <button type="button" className="btn btn-pri pulsable" onClick={guardar} disabled={!valido || guardando}><Icono nombre="check" peso="bold" /> {guardando ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </>
  )
}

function Vacio({ icono, titulo, texto, accion }) {
  return <div className="vacio entra"><span className="ic"><Icono nombre={icono} tam={30} /></span><div className="t1">{titulo}</div><div className="t2">{texto}</div>{accion}</div>
}
