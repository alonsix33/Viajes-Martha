import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
const CLAVE_TOKEN = 'taxi_martha_token'

export const tokenGuardado = () => localStorage.getItem(CLAVE_TOKEN)
export const guardarToken = (t) => (t ? localStorage.setItem(CLAVE_TOKEN, t) : localStorage.removeItem(CLAVE_TOKEN))

const api = axios.create({ baseURL: API_URL, timeout: 12000, headers: { 'Content-Type': 'application/json' } })

// Las escrituras llevan la sesión de administrador. Si el servidor la rechaza,
// la app vuelve a pedir el PIN (evento escuchado en AppContext).
api.interceptors.request.use((config) => {
  const t = tokenGuardado()
  if (t) config.headers['X-Admin-Token'] = t
  return config
})
api.interceptors.response.use((r) => r, (error) => {
  if (error.response?.status === 401 && error.config?.method !== 'get' && !error.config?.url?.includes('verify-pin')) {
    window.dispatchEvent(new Event('taxi:sesion-vencida'))
  }
  return Promise.reject(error)
})

export const getTransactions = async () => (await api.get('/api/transactions')).data
export const createTransaction = async (data) => (await api.post('/api/transactions', data)).data
export const updateTransaction = async (id, data) => (await api.put(`/api/transactions/${id}`, data)).data
export const deleteTransaction = async (id) => (await api.delete(`/api/transactions/${id}`)).data
export const verifyPin = async (pin) => (await api.post('/api/settings/verify-pin', { pin })).data
export const updatePin = async (oldPin, newPin) => (await api.put('/api/settings/pin', { oldPin, newPin })).data
export default api
