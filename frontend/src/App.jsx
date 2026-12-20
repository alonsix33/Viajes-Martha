import React, { useEffect, useLayoutEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppProvider, useApp } from './context/AppContext'
import Entrada from './components/Entrada'
import Inicio from './components/Inicio'
import Agregar from './components/Agregar'
import Historial from './components/Historial'
import Ajustes from './components/Ajustes'
import { Avisos } from './components/ui'

function Rutas() {
  const { isAuthenticated, isAdmin } = useApp()
  const { pathname } = useLocation()
  const { isDark } = useApp()
  // Bajo la barra de estado siempre queda el fondo (las cabeceras turquesa son tarjetas que empiezan más abajo)
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#000000' : '#F1F5F6')
  }, [isDark])
  // Cada pantalla parte arriba (el documento es el que se desplaza)
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [pathname, isAuthenticated])
  // Cada pantalla tiene su propio desplazamiento y se crea de nuevo al entrar: siempre parte arriba
  // (antes heredaba lo bajado en la anterior)
  if (!isAuthenticated) return <div className="desliza" key="entrada"><Entrada /></div>
  return (
    <div className="desliza" key={pathname}>
    <Routes>
      <Route path="/" element={<Inicio />} />
      {/* Agregar es solo del administrador: Marta no llega ni escribiendo la dirección */}
      <Route path="/add" element={isAdmin ? <Agregar /> : <Navigate to="/" replace />} />
      <Route path="/history" element={<Historial />} />
      <Route path="/settings" element={<Ajustes />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="marco">
          <Rutas />
          <Avisos />
        </div>
      </BrowserRouter>
    </AppProvider>
  )
}
