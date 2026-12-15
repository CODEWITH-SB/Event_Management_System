import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import EventCard from '../components/events/EventCard';
import EmptyState from '../components/common/EmptyState';
import './EventListPage.css';

export default function EventListPage() {
  const { events, dataLoading, isParticipantRegistered } = useAppData();
  const [searchParams] = useSearchParams();

  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [feeFilter, setFeeFilter] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [sortBy, setSortBy] = useState('date-asc');

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events
      .filter((ev) => {
        const matchesSearch =
          !q ||
          ev.title.toLowerCase().includes(q) ||
          ev.venue.toLowerCase().includes(q) ||
          ev.organizer.toLowerCase().includes(q);
        const matchesFee =
          feeFilter === 'All' ||
          (feeFilter === 'Free' && ev.registration_fee === 0) ||
          (feeFilter === 'Paid' && ev.registration_fee > 0);
        const matchesStatus = selectedStatus === 'All' || ev.status === selectedStatus;
        return matchesSearch && matchesFee && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'date-asc') return a.date.localeCompare(b.date);
        if (sortBy === 'date-desc') return b.date.localeCompare(a.date);
        if (sortBy === 'popular') return b.registeredCount - a.registeredCount;
        return 0;
      });
  }, [events, searchQuery, feeFilter, selectedStatus, sortBy]);

  const resetFilters = () => {
    setSearchQuery('');
    setFeeFilter('All');
    setSelectedStatus('All');
    setSortBy('date-asc');
  };

  return (
    <div className="page-section">
      <div className="container">
        <div className="events-page-header">
          <div>
            <h1 className="page-title">Campus Events Directory</h1>
            <p className="page-subtitle">
              Browse live events loaded from the MySQL database.
            </p>
          </div>
          <span className="events-count-pill">
            Showing {filteredEvents.length} of {events.length} events
          </span>
        </div>

        {/* Filter Bar */}
        <div className="card events-filter-bar">
          <div className="filter-search-group">
            <input
              type="search"
              className="form-control"
              placeholder="Search by event name, venue, or organizer..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Filter events by keyword"
            />
          </div>

          <div className="filter-selects">
            <select
              className="form-control"
              value={feeFilter}
              onChange={(e) => setFeeFilter(e.target.value)}
              aria-label="Filter by fee"
            >
              <option value="All">Entry: All</option>
              <option value="Free">Entry: Free</option>
              <option value="Paid">Entry: Paid</option>
            </select>

            <select
              className="form-control"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              aria-label="Filter by status"
            >
              <option value="All">Status: All</option>
              <option value="Upcoming">Status: Upcoming</option>
              <option value="Ongoing">Status: Ongoing</option>
              <option value="Completed">Status: Completed</option>
              <option value="Cancelled">Status: Cancelled</option>
            </select>

            <select
              className="form-control"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort events"
            >
              <option value="date-asc">Sort: Earliest First</option>
              <option value="date-desc">Sort: Latest First</option>
              <option value="popular">Sort: Most Registered</option>
            </select>
          </div>
        </div>

        {dataLoading ? (
          <p className="page-subtitle">Loading events...</p>
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            title="No matching events found"
            description="Try adjusting your search keywords, entry fee, or status filters."
            action={
              <button type="button" className="btn btn-primary btn-sm" onClick={resetFilters}>
                Reset Filters
              </button>
            }
          />
        ) : (
          <div className="events-list-grid">
            {filteredEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                isRegistered={isParticipantRegistered(event.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
