import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Search, Users } from 'lucide-react'

export default function Attendees({ people }) {
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const results = people.filter(({ fullName, company }) =>
    fullName.toLowerCase().includes(search) || company?.toLowerCase().includes(search),
  )

  if (!people.length) {
    return (
      <div className="message">
        <span className="symbol"><Users /></span>
        <h2>No attendees yet</h2>
        <p>Be the first to register for this event.</p>
        <Link className="primary" to="/register">Register for event <ArrowRight /></Link>
      </div>
    )
  }

  return (
    <>
      <h2>Attendees <span className="count">{people.length}</span></h2>
      <label className="field search">
        <Search />
        <input type="search" aria-label="Search attendees" placeholder="Search by name or company"
          value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {results.length === 0 && <p role="status">No matching attendees.</p>}
      <ul>
        {results.map(({ fullName, company }, index) => (
          <li key={index}>
            <span className="avatar" aria-hidden="true">{fullName.slice(0, 1).toUpperCase()}</span>
            <div><strong>{fullName}</strong>{company && <p>{company}</p>}</div>
          </li>
        ))}
      </ul>
    </>
  )
}
