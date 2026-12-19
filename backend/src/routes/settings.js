import express from 'express'
import { updatePin, verifyPin } from '../controllers/settingsController.js'
import { exigirAdmin, limiteIntentos } from '../middleware/admin.js'

const router = express.Router()
router.post('/verify-pin', limiteIntentos, verifyPin)
router.put('/pin', exigirAdmin, limiteIntentos, updatePin)
export default router
