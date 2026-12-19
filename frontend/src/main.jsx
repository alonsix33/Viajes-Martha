import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/golos-text'
import App from './App.jsx'
import './index.css'
import { registerSW } from 'virtual:pwa-register'

// Versión nueva: se instala y la app se recarga sola en el siguiente arranque.
registerSW({ immediate: true })

// El marco mide lo visible: con el teclado abierto, solo lo que queda encima del teclado.
// visualViewport existe desde iOS 13. offsetTop: iOS corre la vista al enfocar un campo.
const raiz = document.documentElement
const vv = window.visualViewport
const ajustarAlto = () => {
  const alto = vv ? vv.height : window.innerHeight
  raiz.style.setProperty('--alto', `${Math.round(alto)}px`)
  raiz.style.setProperty('--vv-top', `${Math.round(vv ? vv.offsetTop : 0)}px`)
  raiz.classList.toggle('teclado', window.innerHeight - alto > 120)
}
ajustarAlto()
vv?.addEventListener('resize', ajustarAlto); vv?.addEventListener('scroll', ajustarAlto)
window.addEventListener('resize', ajustarAlto); window.addEventListener('orientationchange', ajustarAlto)

// iOS Safari solo aplica :active si la página escucha toques: así los botones se hunden al tocar.
document.addEventListener('touchstart', () => {}, { passive: true })

ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>)
