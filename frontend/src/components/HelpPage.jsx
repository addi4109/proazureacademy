import { useEffect, useState } from 'react'
import { firebaseAuth } from '../lib/firebase.js'

const initialForm = {
  name: '',
  email: '',
  category: 'General Support',
  subject: '',
  description: '',
}

import { API_BASE } from '@/lib/apiConfig.js'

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
  const [expandedTicketId, setExpandedTicketId] = useState(null)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    setForm((current) => ({
      ...current,
      name: current.name || profile?.name || user?.displayName || '',
      email: current.email || profile?.email || user?.email || '',
    }))
  }, [profile, user])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    let active = true

    async function markTicketRead(ticket) {
      const id = ticket?._id || ticket?.id
      if (!id || !ticket?.hasUnreadReply) return
      try {
        const token = await getAuthToken()
        const response = await fetch(`${API_BASE}/support-tickets/${encodeURIComponent(id)}/read`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        })
        if (response.ok) {
          const data = await response.json().catch(() => ({}))
          if (data.ticket) {
            setTickets((current) =>
              current.map((item) =>
                (item._id || item.id) === id ? { ...item, ...data.ticket } : item,
              ),
            )
          }
        }
      } catch {
        // ignore read failures
      }
    }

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
        const nextTickets = Array.isArray(data.tickets) ? data.tickets : []
        if (active) {
          setTickets(nextTickets)
          nextTickets.filter((ticket) => ticket.hasUnreadReply).forEach(markTicketRead)
        }
      } catch (loadError) {
        if (active) setError(loadError?.message || 'Could not load support tickets.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadTickets()
    const interval = window.setInterval(loadTickets, 30000)
    return () => {
      active = false
      window.clearInterval(interval)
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
      const message = `Ticket ${data.ticket?.ticketId || ''} submitted successfully.`
      setSuccess(message)
      setToast({ type: 'success', message })
    } catch (submitError) {
      setError(submitError?.message || 'Could not submit ticket.')
      setToast({ type: 'error', message: submitError?.message || 'Could not submit ticket.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            top: '1rem',
            right: '1rem',
            zIndex: 9999,
            padding: '0.75rem 1rem',
            borderRadius: '0.5rem',
            background: toast.type === 'success' ? '#16a34a' : '#dc2626',
            color: '#fff',
            boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
          }}
        >
          {toast.message}
        </div>
      )}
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
            tickets.map((ticket) => {
              const adminReplies = (ticket.replies || [])
                .filter((reply) => reply.sender === 'admin')
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
              const latestAdminReply = adminReplies[0]
              const isExpanded = expandedTicketId === (ticket._id || ticket.ticketId)
              return (
                <article className="help-ticket" key={ticket._id || ticket.ticketId}>
                  <div className="help-ticket__top">
                    <span className="help-ticket__id">{ticket.ticketId}</span>
                    <span className="help-ticket__status">{ticket.status}</span>
                  </div>
                  <h4>{ticket.subject}</h4>
                  <p><strong>Category:</strong> {ticket.category}</p>
                  <p><strong>Original request:</strong> {ticket.description}</p>
                  <p className="help-ticket__meta">
                    Submitted: {ticket.createdAt ? new Date(ticket.createdAt).toLocaleString() : ''}
                  </p>

                  <div style={{ marginTop: '0.75rem', padding: '0.75rem', borderRadius: '0.5rem', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <strong>Admin Reply:</strong>
                    {latestAdminReply ? (
                      <>
                        <p style={{ margin: '0.25rem 0 0' }}>{latestAdminReply.message}</p>
                        <small style={{ color: '#64748b' }}>Reply date and time: {latestAdminReply.createdAt ? new Date(latestAdminReply.createdAt).toLocaleString() : ''}</small>
                      </>
                    ) : (
                      <p style={{ margin: '0.25rem 0 0', color: '#64748b' }}>No admin reply yet.</p>
                    )}
                  </div>

                  <div style={{ marginTop: '0.75rem' }}>
                    <button
                      type="button"
                      className="student-program-card__button"
                      style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
                      onClick={() => setExpandedTicketId(isExpanded ? null : (ticket._id || ticket.ticketId))}
                    >
                      {isExpanded ? 'Hide Conversation' : 'View Conversation'}
                    </button>
                  </div>

                  {isExpanded && (
                    <div style={{ marginTop: '0.75rem', display: 'grid', gap: '0.5rem' }}>
                      <div style={{ padding: '0.6rem', borderRadius: '0.5rem', background: '#eff6ff', borderLeft: '4px solid #2563eb' }}>
                        <strong style={{ color: '#1d4ed8' }}>You</strong>
                        <p style={{ margin: '0.25rem 0 0' }}>{ticket.description}</p>
                        <small style={{ color: '#64748b' }}>{ticket.createdAt ? new Date(ticket.createdAt).toLocaleString() : ''}</small>
                      </div>
                      {(ticket.replies || [])
                        .slice()
                        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
                        .map((reply) => (
                          <div
                            key={reply._id || reply.createdAt}
                            style={{
                              padding: '0.6rem',
                              borderRadius: '0.5rem',
                              background: reply.sender === 'admin' ? '#f0fdf4' : '#eff6ff',
                              borderLeft: `4px solid ${reply.sender === 'admin' ? '#16a34a' : '#2563eb'}`,
                              marginLeft: reply.sender === 'admin' ? '0.5rem' : 0,
                            }}
                          >
                            <strong style={{ color: reply.sender === 'admin' ? '#166534' : '#1d4ed8' }}>
                              {reply.sender === 'admin' ? (reply.senderName || 'Support Team') : 'You'}
                            </strong>
                            <p style={{ margin: '0.25rem 0 0' }}>{reply.message}</p>
                            <small style={{ color: '#64748b' }}>{reply.createdAt ? new Date(reply.createdAt).toLocaleString() : ''}</small>
                          </div>
                        ))}
                      {!(ticket.replies || []).length && (
                        <p style={{ color: '#64748b' }}>No replies yet.</p>
                      )}
                    </div>
                  )}
                </article>
              )
            })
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
    </>
  )
}
