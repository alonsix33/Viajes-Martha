import express from 'express'
import { createTransaction, deleteTransaction, getAllTransactions, getTransactionById, updateTransaction } from '../controllers/transactionController.js'
import { exigirAdmin } from '../middleware/admin.js'

const router = express.Router()
router.get('/', getAllTransactions)
router.get('/:id', getTransactionById)
// Escribir es solo del administrador
router.post('/', exigirAdmin, createTransaction)
router.put('/:id', exigirAdmin, updateTransaction)
router.delete('/:id', exigirAdmin, deleteTransaction)
export default router
