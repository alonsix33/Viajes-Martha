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
// iOS 15 no sabe apagar el rebote del documento (overscroll-behavior llega en iOS 16): ahí, marco fijo
if (!(window.CSS && CSS.supports('overscroll-behavior', 'none'))) raiz.classList.add('marco-fijo')
const vv = window.visualViewport
const ajustarAlto = () => {
  const alto = vv ? vv.height : window.innerHeight
  const arriba = vv ? vv.offsetTop : 0
  raiz.style.setProperty('--alto', `${Math.round(alto)}px`)
  raiz.style.setProperty('--vv-top', `${Math.round(arriba)}px`)
  // lo que tapa el teclado, para subir lo fijo de abajo (con el documento como lo que se desplaza)
  raiz.style.setProperty('--teclado', `${Math.max(0, Math.round(window.innerHeight - alto - arriba))}px`)
  raiz.classList.toggle('teclado', window.innerHeight - alto > 120)
}
ajustarAlto()
vv?.addEventListener('resize', ajustarAlto); vv?.addEventListener('scroll', ajustarAlto)
window.addEventListener('resize', ajustarAlto); window.addEventListener('orientationchange', ajustarAlto)

// iOS Safari solo aplica :active si la página escucha toques: así los botones se hunden al tocar.
document.addEventListener('touchstart', () => {}, { passive: true })

ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>)
