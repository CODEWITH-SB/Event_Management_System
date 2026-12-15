import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import { useNotification } from '../context/NotificationContext';
import EmptyState from '../components/common/EmptyState';
import './FeedbackPage.css';

export default function FeedbackPage() {
  const { authUser, events, feedbackList, feedbackStats, addFeedback } = useAppData();
  const { notifySuccess, notifyError } = useNotification();

  const [eventId, setEventId] = useState(events[0]?.event_id || '');
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');
  const [filterEventId, setFilterEventId] = useState('All');
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const filteredFeedback = useMemo(() => {
    if (filterEventId === 'All') return feedbackList;
    return feedbackList.filter((f) => f.event_id === Number(filterEventId));
  }, [feedbackList, filterEventId]);

  const avgRating = filteredFeedback.length
    ? (
        filteredFeedback.reduce((sum, item) => sum + Number(item.rating), 0) /
        filteredFeedback.length
      ).toFixed(1)
    : Number(feedbackStats?.overall_average || 0).toFixed(1);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const targetEventId = Number(eventId || events[0]?.event_id);
    if (!targetEventId || !comments.trim()) {
      const msg = 'Please select an event and write a comment.';
      setStatusMsg({ type: 'warning', text: msg });
      notifyError(msg, 'Invalid Feedback Input');
      return;
    }

    setSubmitting(true);
    setStatusMsg({ type: '', text: '' });
    try {
      await addFeedback({
        event_id: targetEventId,
        rating,
        comments: comments.trim(),
      });
      setComments('');
      setRating(5);
      const msg = 'Thank you! Your feedback has been saved.';
      setStatusMsg({
        type: 'success',
        text: msg,
      });
      notifySuccess(msg, 'Feedback Submitted');
    } catch (err) {
      const msg = err.message || 'Could not submit feedback.';
      setStatusMsg({
        type: 'warning',
        text: msg,
      });
      notifyError(msg, 'Feedback Failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-section">
      <div className="container">
        <div className="feedback-header">
          <div>
            <h1 className="page-title">Event Feedback &amp; Ratings</h1>
            <p className="page-subtitle">
              Participant reviews and calculated event ratings stored in MySQL.
            </p>
          </div>
          <div className="feedback-avg-card card">
            <span>Average Rating</span>
            <strong>{avgRating} / 5.0</strong>
            <small>{filteredFeedback.length} reviews shown</small>
          </div>
        </div>

        <div className="feedback-layout">
          <section className="card card-body feedback-form-card">
            <h2 className="section-heading">Submit Feedback</h2>

            {!authUser || authUser.role !== 'Participant' ? (
              <div className="notice-banner notice-info">
                <div>
                  Sign in as a registered <strong>Participant</strong> to submit feedback for events
                  you joined.{' '}
                  <Link to="/login" className="table-link">
                    Sign In →
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {statusMsg.text && (
                  <div className={`notice-banner notice-${statusMsg.type}`}>{statusMsg.text}</div>
                )}

                <form onSubmit={handleSubmit} className="feedback-form">
                  <div className="form-group">
                    <label className="form-label" htmlFor="fb-event">
                      Select Event
                    </label>
                    <select
                      id="fb-event"
                      className="form-control"
                      value={eventId || events[0]?.event_id || ''}
                      onChange={(e) => setEventId(Number(e.target.value))}
                    >
                      {events.map((ev) => (
                        <option key={ev.event_id} value={ev.event_id}>
                          {ev.event_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <span className="form-label">Rating</span>
                    <div className="star-picker" role="group" aria-label="Rating out of 5 stars">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          className={`star-btn ${star <= rating ? 'is-selected' : ''}`}
                          onClick={() => setRating(star)}
                          aria-label={`${star} star${star > 1 ? 's' : ''}`}
                        >
                          ★
                        </button>
                      ))}
                      <span className="star-label">{rating} / 5</span>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="fb-comment">
                      Comments
                    </label>
                    <textarea
                      id="fb-comment"
                      rows="4"
                      className="form-control"
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                      placeholder="Share highlights, speaker quality, organization, or suggestions..."
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary btn-lg"
                    disabled={submitting || !events.length}
                  >
                    {submitting ? 'Submitting...' : 'Submit Feedback'}
                  </button>
                </form>
              </>
            )}
          </section>

          <section className="feedback-feed-col">
            <div className="feedback-feed-toolbar card">
              <h2 className="section-heading">Recent Reviews</h2>
              <select
                aria-label="Filter reviews by event"
                className="form-control feedback-filter-select"
                value={filterEventId}
                onChange={(e) => setFilterEventId(e.target.value)}
              >
                <option value="All">All Events</option>
                {events.map((ev) => (
                  <option key={ev.event_id} value={ev.event_id}>
                    {ev.event_name}
                  </option>
                ))}
              </select>
            </div>

            {filteredFeedback.length === 0 ? (
              <EmptyState
                title="No reviews for this event yet"
                description="Registered participants can leave feedback once enrolled."
              />
            ) : (
              <div className="feedback-cards-list">
                {filteredFeedback.map((fb) => (
                  <article key={fb.feedback_id} className="card card-body feedback-item-card">
                    <div className="feedback-item-top">
                      <div>
                        <strong>{fb.participant_name}</strong>
                        <span className="feedback-role-chip">
                          {fb.department || 'Participant'}
                        </span>
                      </div>
                      <span className="feedback-stars" aria-label={`${fb.rating} out of 5 stars`}>
                        {'★'.repeat(fb.rating)}
                        {'☆'.repeat(5 - fb.rating)}
                      </span>
                    </div>
                    <div className="feedback-event-name">{fb.event_name}</div>
                    <p className="feedback-comment">{fb.comments}</p>
                    <small className="feedback-date">
                      Registration #{fb.registration_id}
                    </small>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
