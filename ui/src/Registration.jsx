import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Building2, Check, LockKeyhole, Mail, User } from 'lucide-react'
import { register } from './api'

export default function Registration({ event }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmed, setConfirmed] = useState(false)

  async function submit(e) {
    e.preventDefault()
    const details = Object.fromEntries(new FormData(e.currentTarget))
    if (!details.fullName.trim()) {
      setError('Please enter your full name.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await register(details)
      setConfirmed(true)
    } catch (err) {
      if (err.status === 409) setError('This email is already registered for the event.')
      else if (err.status === 400) setError('Check your name and email address and try again.')
      else setError('Couldn’t confirm your registration. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (confirmed) {
    return (
      <div className="message" role="status">
        <span className="symbol"><Check /></span>
        <h2>You’re registered!</h2>
        <p>See you at {event.name}.</p>
        <Link className="primary" to="/attendees">View attendees <ArrowRight /></Link>
        <button className="text-link" onClick={() => setConfirmed(false)}>Register someone else</button>
      </div>
    )
  }

  return (
    <>
      <span className="badge">Registration open</span>
      <h2>Reserve your spot</h2>
      <p>Enter your details to register for the event.</p>
      <form onSubmit={submit}>
        <label>
          Full name
          <span className="field">
            <User />
            <input name="fullName" autoComplete="name" placeholder="Your full name" required maxLength={100} />
          </span>
        </label>
        <label>
          Email address
          <span className="field">
            <Mail />
            <input name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} />
          </span>
        </label>
        <label>
          Company <span className="optional">(optional)</span>
          <span className="field">
            <Building2 />
            <input name="company" autoComplete="organization" placeholder="Company or organization" maxLength={100} />
          </span>
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={saving}>
          {saving ? 'Registering…' : <>Register for event <ArrowRight /></>}
        </button>
      </form>
      <p className="privacy"><LockKeyhole />Only your name and company appear on the attendee list.</p>
    </>
  )
}
