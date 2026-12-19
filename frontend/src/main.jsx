import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/golos-text'
import App from './App.jsx'
import './index.css'
import { registerSW } from 'virtual:pwa-register'

// Versión nueva: se instala y la app se recarga sola en el siguiente arranque.
registerSW({ immediate: true })

// iOS Safari solo aplica :active si la página escucha toques: así los botones se hunden al tocar.
document.addEventListener('touchstart', () => {}, { passive: true })

ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>)
