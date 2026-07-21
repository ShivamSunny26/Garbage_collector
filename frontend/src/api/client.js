const BASE = import.meta.env.VITE_API_URL || ''

async function request(path, options = {}) {
  const { method = 'GET', body, headers = {} } = options
  const config = {
    method,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...headers },
  }
  if (body) config.body = JSON.stringify(body)

  const res = await fetch(`${BASE}${path}`, config)
  if (res.status === 204) return null
  const data = await res.json()
  if (!res.ok) throw new Error(data.detail || 'Request failed')
  return data
}

export const api = {
  // Auth
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  login: (data) => request('/auth/login', { method: 'POST', body: data }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),

  // Admin - Zones
  getZones: () => request('/admin/zones'),
  createZone: (data) => request('/admin/zones', { method: 'POST', body: data }),
  updateZone: (id, data) => request(`/admin/zones/${id}`, { method: 'PUT', body: data }),
  deleteZone: (id) => request(`/admin/zones/${id}`, { method: 'DELETE' }),
  activateZone: (id) => request(`/admin/zones/${id}/activate`, { method: 'PUT' }),
  deactivateZone: (id) => request(`/admin/zones/${id}/deactivate`, { method: 'PUT' }),

  // Admin - Schedules
  getSchedules: () => request('/admin/schedules'),
  createSchedule: (data) => request('/admin/schedules', { method: 'POST', body: data }),
  updateSchedule: (id, data) => request(`/admin/schedules/${id}`, { method: 'PUT', body: data }),
  deleteSchedule: (id) => request(`/admin/schedules/${id}`, { method: 'DELETE' }),

  // Admin - Users
  getUsers: (params = {}) => {
    const q = new URLSearchParams(params).toString()
    return request(`/admin/users${q ? `?${q}` : ''}`)
  },
  getUser: (id) => request(`/admin/users/${id}`),
  updateUser: (id, data) => request(`/admin/users/${id}`, { method: 'PUT', body: data }),
  deleteUser: (id) => request(`/admin/users/${id}`, { method: 'DELETE' }),
  suspendUser: (id) => request(`/admin/users/${id}/suspend`, { method: 'PUT' }),
  unsuspendUser: (id) => request(`/admin/users/${id}/unsuspend`, { method: 'PUT' }),

  // Admin - Collectors
  getCollectors: () => request('/admin/collectors'),
  assignCollectorZone: (userId, zoneId) => request(`/admin/collectors/${userId}/zone?zone_id=${zoneId}`, { method: 'PUT' }),

  // Admin - Analytics
  getCompletionRates: (params) => {
    const q = new URLSearchParams(params).toString()
    return request(`/admin/completion-rates?${q}`)
  },
  getRequestStats: () => request('/admin/requests/stats'),

  // Subscription Plans (admin)
  getPlans: () => request('/subscriptions/plans'),
  getAllPlans: () => request('/subscriptions/plans/all'),
  createPlan: (data) => request('/subscriptions/plans', { method: 'POST', body: data }),
  updatePlan: (id, data) => request(`/subscriptions/plans/${id}`, { method: 'PUT', body: data }),
  deletePlan: (id) => request(`/subscriptions/plans/${id}`, { method: 'DELETE' }),

  // Subscriptions (user)
  subscribe: (data) => request('/subscriptions/subscribe', { method: 'POST', body: data }),
  getMySubscription: () => request('/subscriptions/my'),

  // Service Requests
  raiseRequest: (data) => request('/requests/raise', { method: 'POST', body: data }),
  getMyRequests: () => request('/requests/my'),
  getRequestPicker: (id) => request(`/requests/my/${id}/picker`),
  browseRequests: (params = {}) => {
    const q = new URLSearchParams(params).toString()
    return request(`/requests/browse${q ? `?${q}` : ''}`)
  },
  acceptRequest: (id) => request(`/requests/${id}/accept`, { method: 'POST' }),
  startRequest: (id) => request(`/requests/${id}/start`, { method: 'PUT' }),
  completeRequest: (id) => request(`/requests/${id}/complete`, { method: 'PUT' }),
  getMyAcceptedRequests: () => request('/requests/my-accepted'),

  // Citizen
  getCitizenPickups: (days = 7) => request(`/citizen/pickups?days=${days}`),
  getReminderPrefs: () => request('/citizen/reminder-prefs'),
  updateReminderPrefs: (data) => request('/citizen/reminder-prefs', { method: 'PUT', body: data }),

  // Collector
  getCollectorPickups: () => request('/collector/pickups'),
  completePickup: (data) => request('/collector/pickups/complete', { method: 'POST', body: data }),

  // Location
  resolveLocation: (data) => request('/users/location', { method: 'POST', body: data }),
}
