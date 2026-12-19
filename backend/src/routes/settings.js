import express from 'express'
import { updatePin, verifyPin } from '../controllers/settingsController.js'
import { exigirAdmin, limiteIntentos } from '../middleware/admin.js'

// Un PIN nuevo mal formado no es un intento de adivinar: se rechaza antes de contar
const validarNuevoPin = (req, res, next) => (typeof req.body?.newPin === 'string' && /^\d{6}$/.test(req.body.newPin) ? next() : res.status(400).json({ error: 'El nuevo PIN debe tener 6 dígitos' }))

const router = express.Router()
router.post('/verify-pin', limiteIntentos('entrar'), verifyPin)
router.put('/pin', exigirAdmin, validarNuevoPin, limiteIntentos('cambiar'), updatePin)
export default router
