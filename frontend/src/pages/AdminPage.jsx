import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Armchair, X } from 'lucide-react';
import apiClient from '../api/client';

const EMPTY_FORM = {
  eventCode: '',
  name: '',
  venue: '',
  venueType: 'cinema_hall',
  category: 'concert',
  dateTime: '',
  ticketPrice: '',
  seatsAvailable: '',
};

export default function AdminPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [seatTarget, setSeatTarget] = useState(null);
  const [seatsToAdd, setSeatsToAdd] = useState(10);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/events?limit=100');
      setEvents(res.data.events || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const payload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      venueType: form.venueType,
      category: form.category,
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      seatsAvailable: Number.parseInt(form.seatsAvailable, 10),
    };

    try {
      if (editingId) {
        await apiClient.put(`/events/${editingId}`, payload);
        showToast('Event updated successfully.');
        setEditingId(null);
      } else {
        await apiClient.post('/events', payload);
        showToast('Event created successfully.');
      }
      setForm(EMPTY_FORM);
      fetchEvents();
    } catch (err) {
      setError(err.response?.data?.message || 'Operation failed');
    }
  };

  const startEdit = (ev) => {
    setEditingId(ev._id);
    const localDate = new Date(ev.dateTime);
    const isoLocal = new Date(localDate.getTime() - localDate.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);

    setForm({
      eventCode: ev.eventCode,
      name: ev.name,
      venue: ev.venue,
      venueType: ev.venueType || 'cinema_hall',
      category: ev.category,
      dateTime: isoLocal,
      ticketPrice: String(ev.ticketPrice),
      seatsAvailable: String(ev.seatsAvailable),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await apiClient.delete(`/events/${id}`);
      showToast('Event deleted.');
      fetchEvents();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete event');
    }
  };

  const handleAddSeats = async (e) => {
    e.preventDefault();
    if (!seatTarget) return;
    setError('');
    try {
      await apiClient.post(`/events/${seatTarget._id}/add-seats`, {
        seats: Number.parseInt(seatsToAdd, 10),
      });
      showToast(`Added ${seatsToAdd} seats to ${seatTarget.name}`);
      setSeatTarget(null);
      setSeatsToAdd(10);
      fetchEvents();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add seats');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-white">Admin Event Management</h1>
        <p className="mt-1 text-slate-400">
          Create, update, or remove events and manage seat inventory.
        </p>
      </div>

      {toast && (
        <div className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300">
          {toast}
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Create / Edit Event Form */}
      <form
        onSubmit={handleSubmit}
        className="mb-10 rounded-2xl border border-slate-800 bg-slate-900/80 p-6"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">
            {editingId ? 'Edit Event' : 'Create New Event'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="text-sm text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            placeholder="Event Code (e.g. CONF-2026)"
            value={form.eventCode}
            onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            required
          />
          <input
            type="text"
            placeholder="Event Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            required
          />
          <input
            type="text"
            placeholder="Venue"
            value={form.venue}
            onChange={(e) => setForm({ ...form, venue: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            required
          />
          <select
            value={form.venueType}
            onChange={(e) => setForm({ ...form, venueType: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="cinema_hall">Cinemas &amp; Halls (150–500 seats)</option>
            <option value="stadium_arena">Stadium &amp; Arenas (&gt; 10,000 seats)</option>
          </select>
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
          <input
            type="datetime-local"
            value={form.dateTime}
            onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none"
            required
          />
          <input
            type="number"
            min={0}
            step="0.01"
            placeholder="Ticket Price (₹)"
            value={form.ticketPrice}
            onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            required
          />
          <input
            type="number"
            min={form.venueType === 'stadium_arena' ? 10001 : 150}
            max={form.venueType === 'cinema_hall' ? 500 : undefined}
            step={1}
            placeholder={
              form.venueType === 'stadium_arena' ? 'Seats (> 10,000)' : 'Seats (150 - 500)'
            }
            value={form.seatsAvailable}
            onChange={(e) => setForm({ ...form, seatsAvailable: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            required
          />
          <button
            type="submit"
            className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {editingId ? 'Save Changes' : 'Add Event'}
          </button>
        </div>
      </form>

      {/* Events List */}
      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-4 py-3.5">Code</th>
              <th className="px-4 py-3.5">Event</th>
              <th className="px-4 py-3.5">Date</th>
              <th className="px-4 py-3.5">Price</th>
              <th className="px-4 py-3.5">Seats</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  Loading events...
                </td>
              </tr>
            ) : events.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  No upcoming events found.
                </td>
              </tr>
            ) : (
              events.map((ev) => (
                <tr key={ev._id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3.5 font-mono text-xs text-indigo-300">{ev.eventCode}</td>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-white">{ev.name}</p>
                    <p className="text-xs text-slate-400">
                      {ev.venue} • {ev.category}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-slate-300">
                    {new Date(ev.dateTime).toLocaleString()}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-emerald-400">
                    ${Number(ev.ticketPrice).toFixed(2)}
                  </td>
                  <td className="px-4 py-3.5 text-slate-200">{ev.seatsAvailable}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setSeatTarget(ev)}
                        title="Add Seats"
                        className="flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                      >
                        <Armchair className="h-3.5 w-3.5" />
                        +Seats
                      </button>
                      <button
                        onClick={() => startEdit(ev)}
                        title="Edit Event"
                        className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(ev._id)}
                        title="Delete Event"
                        className="rounded-lg border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Seats Modal */}
      {seatTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Add Seats</h3>
              <button
                onClick={() => setSeatTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              {seatTarget.name} (Currently {seatTarget.seatsAvailable} seats)
            </p>
            <form onSubmit={handleAddSeats} className="mt-4 space-y-4">
              <input
                type="number"
                min={1}
                step={1}
                value={seatsToAdd}
                onChange={(e) => setSeatsToAdd(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-white focus:border-indigo-500 focus:outline-none"
                required
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                Add Seats
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
