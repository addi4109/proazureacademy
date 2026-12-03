import { useEffect, useState } from 'react'
import { firebaseAuth } from '../lib/firebase.js'

const initialForm = {
  name: '',
  email: '',
  category: 'General Support',
  subject: '',
  description: '',
}

const API_BASE = '/api'

async function getAuthToken() {
  const user = firebaseAuth.currentUser
  if (!user) throw new Error('Please log in again.')
  try {
    return await user.getIdToken()
  } catch (error) {
    if (error?.code === 'auth/id-token-expired' || error?.code === 'auth/user-token-expired') {
      return user.getIdToken(true)
    }
    throw error
  }
}

export default function HelpPage({ user, profile, portalType = 'Student' }) {
  const [form, setForm] = useState(initialForm)
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    setForm((current) => ({
      ...current,
      name: current.name || profile?.name || user?.displayName || '',
      email: current.email || profile?.email || user?.email || '',
    }))
  }, [profile, user])

  useEffect(() => {
    let active = true

    async function loadTickets() {
      if (!firebaseAuth.currentUser) {
        if (active) setLoading(false)
        return
      }

      try {
        const token = await getAuthToken()
        const response = await fetch(`${API_BASE}/support-tickets/mine`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(data.error || 'Could not load support tickets.')
        if (active) setTickets(Array.isArray(data.tickets) ? data.tickets : [])
      } catch (loadError) {
        if (active) setError(loadError?.message || 'Could not load support tickets.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadTickets()
    return () => {
      active = false
    }
  }, [user])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setError('')
    setSuccess('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    setSuccess('')

    try {
      const token = await getAuthToken()
      const response = await fetch(`${API_BASE}/support-tickets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          portalType,
          category: form.category,
          subject: form.subject,
          description: form.description,
        }),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Could not submit ticket.')

      if (data.ticket) {
        setTickets((current) => [data.ticket, ...current])
      }
      setForm((current) => ({ ...initialForm, name: current.name, email: current.email }))
      setSuccess(`Ticket ${data.ticket?.ticketId || ''} submitted successfully. A confirmation email will be sent shortly.`)
    } catch (submitError) {
      setError(submitError?.message || 'Could not submit ticket.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="student-page-card help-page">
      <div className="help-page__header">
        <span className="student-program-card__eyebrow">Help Desk</span>
        <h2>Help &amp; Support</h2>
        <p className="help-page__intro">
          Need assistance? Create a support ticket and our team will review your request.
        </p>
      </div>

      <div className="help-page__grid">
        <form className="help-ticket-form" onSubmit={handleSubmit}>
          <h3>Create a Ticket</h3>
          <div className="help-ticket-form__grid">
            <div className="help-field">
              <label htmlFor="ticket-name">Full Name</label>
              <input
                id="ticket-name"
                name="name"
                type="text"
                value={form.name}
                onChange={handleChange}
                required
              />
            </div>
            <div className="help-field">
              <label htmlFor="ticket-email">Email</label>
              <input
                id="ticket-email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                required
              />
            </div>
            <div className="help-field">
              <label htmlFor="ticket-category">Category</label>
              <select
                id="ticket-category"
                name="category"
                value={form.category}
                onChange={handleChange}
              >
                <option>General Support</option>
                <option>Course Access</option>
                <option>Payment or Enrollment</option>
                <option>Certificate</option>
                <option>Technical Issue</option>
              </select>
            </div>
            <div className="help-field">
              <label htmlFor="ticket-subject">Subject</label>
              <input
                id="ticket-subject"
                name="subject"
                type="text"
                value={form.subject}
                onChange={handleChange}
                placeholder="Briefly describe your issue"
                required
              />
            </div>
            <div className="help-field help-field--full">
              <label htmlFor="ticket-description">Description</label>
              <textarea
                id="ticket-description"
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Tell us what you need help with..."
                required
              />
            </div>
          </div>
          {error && (
            <p className="contact-form__error" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="help-ticket-success" role="status">
              {success}
            </p>
          )}
          <button className="student-program-card__button help-ticket-form__submit" type="submit" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </form>

        <aside className="help-ticket-list">
          <h3>User Support Tickets</h3>
          {loading ? (
            <p className="help-ticket-list__empty">Loading tickets...</p>
          ) : tickets.length ? (
            tickets.map((ticket) => (
              <article className="help-ticket" key={ticket._id || ticket.ticketId}>
                <div className="help-ticket__top">
                  <span className="help-ticket__id">{ticket.ticketId}</span>
                  <span className="help-ticket__status">{ticket.status}</span>
                </div>
                <h4>{ticket.subject}</h4>
                <p>{ticket.description}</p>
                <p className="help-ticket__meta">
                  {ticket.category} · {ticket.createdAt ? new Date(ticket.createdAt).toLocaleString() : ''}
                </p>
              </article>
            ))
          ) : (
            <p className="help-ticket-list__empty">No support tickets yet.</p>
          )}
        </aside>
      </div>

      <div className="help-faq">
        <div className="help-faq__header">
          <span className="student-program-card__eyebrow">Quick Answers</span>
          <h3>Frequently Asked Questions</h3>
        </div>
        <div className="help-faq__list">
          <details className="help-faq__item">
            <summary>How do I access a course after enrolling?</summary>
            <p className="help-faq__answer">
              Open My Learnings from your dashboard and select the course. Your enrolled courses stay available there, and chapter progress is saved for your account.
            </p>
          </details>
          <details className="help-faq__item">
            <summary>Why is a course start date optional?</summary>
            <p className="help-faq__answer">
              Some courses are self-paced, so a start date is not required. When a start date is provided, it appears with the course details.
            </p>
          </details>
          <details className="help-faq__item">
            <summary>How do I get my certificate?</summary>
            <p className="help-faq__answer">
              Complete all chapters and the quiz for a course. Once the course reaches 100%, open My Certificates to view or print your certificate.
            </p>
          </details>
          <details className="help-faq__item">
            <summary>What happens when I enroll in an online session?</summary>
            <p className="help-faq__answer">
              The session button changes to Enrolled and a calendar reminder file downloads. Open the downloaded file in your calendar app to keep the reminder.
            </p>
          </details>
          <details className="help-faq__item">
            <summary>Will my profile details stay saved after refresh?</summary>
            <p className="help-faq__answer">
              Yes. Profile changes are saved to your account record and also kept locally as a fallback if the database is temporarily unavailable.
            </p>
          </details>
          <details className="help-faq__item">
            <summary>How do I contact the academy team?</summary>
            <p className="help-faq__answer">
              Create a ticket using the form above, or email proazureacademy@gmail.com for direct support.
            </p>
          </details>
        </div>
      </div>
    </section>
  )
}
