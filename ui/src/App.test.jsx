import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from './App'
import { getAttendees, getEvent, register } from './api'

vi.mock('./api', () => ({
  getEvent: vi.fn(),
  getAttendees: vi.fn(),
  register: vi.fn(),
}))

beforeEach(() => {
  getEvent.mockResolvedValue({
    name: 'Pacific Dev Summit',
    startsAt: '2027-09-18T16:00:00Z',
    timeZone: 'America/Vancouver',
    venue: 'Convention Centre',
  })
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

function open(path) {
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
  return userEvent.setup()
}

async function fillForm(user) {
  await user.type(await screen.findByLabelText('Full name'), 'Lee Park')
  await user.type(screen.getByLabelText('Email address'), 'lee@example.org')
  await user.click(screen.getByRole('button', { name: 'Register for event' }))
}

it('registers and opens the attendee list without displaying email', async () => {
  register.mockResolvedValue({ fullName: 'Lee Park' })
  getAttendees.mockResolvedValue([{ fullName: 'Lee Park' }])
  const user = open('/')
  await fillForm(user)
  expect(register).toHaveBeenCalledWith({ fullName: 'Lee Park', email: 'lee@example.org', company: '' })
  await user.click(await screen.findByText('View attendees'))
  expect(await screen.findByText('Lee Park')).toBeVisible()
  expect(screen.queryByText('lee@example.org')).not.toBeInTheDocument()
})

it('keeps entered values after a duplicate email error', async () => {
  register.mockRejectedValue({ status: 409 })
  const user = open('/register')
  await fillForm(user)
  expect(await screen.findByRole('alert')).toHaveTextContent('already registered')
  expect(screen.getByLabelText('Full name')).toHaveValue('Lee Park')
})

it('opens the attendee route directly and filters by company', async () => {
  getAttendees.mockResolvedValue([
    { fullName: 'Lee Park', company: 'Peak' },
    { fullName: 'Robin Smith', company: null },
  ])
  const user = open('/attendees')
  await user.type(await screen.findByRole('searchbox'), 'peak')
  expect(screen.getByText('Lee Park')).toBeVisible()
  expect(screen.queryByText('Robin Smith')).not.toBeInTheDocument()
})

it('can retry a failed request and show an empty list', async () => {
  getAttendees.mockRejectedValueOnce(new Error()).mockResolvedValue([])
  const user = open('/attendees')
  await user.click(await screen.findByText('Try again'))
  expect(await screen.findByText('No attendees yet')).toBeVisible()
})
