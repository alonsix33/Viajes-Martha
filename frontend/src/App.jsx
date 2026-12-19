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
  // La barra de estado del iPhone toma el color de lo de arriba de la pantalla: turquesa donde hay
  // cabecera turquesa, el fondo donde no. En iOS 26 se muestrea de la página; theme-color para los demás.
  const conCabecera = !isAuthenticated || pathname === '/' || pathname === '/history'
  useEffect(() => {
    const color = conCabecera ? (isDark ? '#0A6478' : '#0896B3') : (isDark ? '#000000' : '#F1F5F6')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
  }, [conCabecera, isDark])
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
