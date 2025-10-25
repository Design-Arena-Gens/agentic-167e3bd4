import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const API_V1 = `${API_URL}/api/v1`

const api = axios.create({
  baseURL: API_V1,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export const authAPI = {
  register: (username: string, email: string, password: string) =>
    api.post('/auth/register', { username, email, password }),
  login: (username: string, password: string) =>
    api.post('/auth/login', { username, password }),
}

export const analysisAPI = {
  analyze: (imageData: string, sessionId?: string, instrument?: string) =>
    api.post('/analyze', { image_data: imageData, session_id: sessionId, instrument }),
  getSessionStats: (sessionId: string) =>
    api.get(`/sessions/${sessionId}`),
}

export const dashboardAPI = {
  getDashboard: () => api.get('/dashboard'),
}

export const tradesAPI = {
  getActiveTrades: () => api.get('/trades/active'),
  getTradeHistory: (limit: number = 50) => api.get(`/trades/history?limit=${limit}`),
  closeTrade: (tradeId: string, exitPrice: number) =>
    api.post(`/trades/${tradeId}/close`, { exit_price: exitPrice }),
}

export const memoryAPI = {
  searchSimilar: (query: string, k: number = 5) =>
    api.get(`/memory/similar?query=${query}&k=${k}`),
}

export default api
