const api = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '')
const eventUrl = api + '/api/events/1'

async function request(path, options) {
  const response = await fetch(eventUrl + path, options)
  if (!response.ok) {
    const error = new Error('Request failed')
    error.status = response.status
    throw error
  }
  return response.json()
}

export const getEvent = (signal) => request('', { signal })
export const getAttendees = (signal) => request('/registrations', { signal })

export function register(details) {
  return request('/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(details),
  })
}
