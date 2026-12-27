import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes } from 'react-router'
import { CalendarDays, MapPin, SquarePen, Users } from 'lucide-react'
import { getAttendees, getEvent } from './api'
import Registration from './Registration'
import Attendees from './Attendees'

function Header() {
  return (
    <header>
      <nav aria-label="Main">
        <Link className="brand" to="/register"><img src="/mark.svg" alt="" />Gather</Link>
        <NavLink to="/register"><SquarePen />Register</NavLink>
        <NavLink to="/attendees"><Users />Attendees</NavLink>
      </nav>
    </header>
  )
}

function Poster({ event }) {
  const start = new Date(event.startsAt)
  const timeZone = event.timeZone
  const date = start.toLocaleDateString('en-US', { dateStyle: 'long', timeZone })
  const time = start.toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit', timeZone, timeZoneName: 'short',
  })
  const year = start.toLocaleDateString('en-US', { year: '2-digit', timeZone })

  return (
    <section className="poster" aria-label="Event details">
      <h1>{event.name} ’{year}</h1>
      <div className="details">
        <time dateTime={event.startsAt}><CalendarDays />{date} · {time}</time>
        <p><MapPin />{event.venue}</p>
      </div>
    </section>
  )
}

function Load({ fetchData, label, children }) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchData(controller.signal).then(setData).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [fetchData, attempt])

  if (failed) {
    return (
      <div className="message" role="alert">
        <p>Couldn’t load {label}. Check your connection and try again.</p>
        <button className="text-link" onClick={() => {
          setFailed(false)
          setAttempt(attempt + 1)
        }}>Try again</button>
      </div>
    )
  }
  if (!data) return <p role="status">Loading {label}…</p>
  return children(data)
}

export default function App() {
  return (
    <>
      <Header />
      <main>
        <Load fetchData={getEvent} label="the event">
          {(event) => (
            <>
              <Poster event={event} />
              <section className="panel">
                <Routes>
                  <Route path="/register" element={<Registration event={event} />} />
                  <Route path="/attendees" element={
                    <Load fetchData={getAttendees} label="attendees">
                      {(people) => <Attendees people={people} />}
                    </Load>
                  } />
                  <Route path="*" element={<Navigate replace to="/register" />} />
                </Routes>
              </section>
            </>
          )}
        </Load>
      </main>
    </>
  )
}
