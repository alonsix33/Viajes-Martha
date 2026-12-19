import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider, useApp } from './context/AppContext'
import Entrada from './components/Entrada'
import Inicio from './components/Inicio'
import Agregar from './components/Agregar'
import Historial from './components/Historial'
import Ajustes from './components/Ajustes'
import { Avisos } from './components/ui'

function Rutas() {
  const { isAuthenticated, isAdmin } = useApp()
  if (!isAuthenticated) return <Entrada />
  return (
    <Routes>
      <Route path="/" element={<Inicio />} />
      {/* Agregar es solo del administrador: Marta no llega ni escribiendo la dirección */}
      <Route path="/add" element={isAdmin ? <Agregar /> : <Navigate to="/" replace />} />
      <Route path="/history" element={<Historial />} />
      <Route path="/settings" element={<Ajustes />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Rutas />
        <Avisos />
      </BrowserRouter>
    </AppProvider>
  )
}
