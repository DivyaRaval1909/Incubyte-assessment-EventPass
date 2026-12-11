import { useEffect, useState } from 'react';
import { X, Ticket, Clock, CreditCard, CheckCircle2, Printer, ShieldCheck } from 'lucide-react';
import apiClient from '../api/client';
import SeatMapPicker from './SeatMapPicker';

export default function BookModal({ event, onClose, onSuccess }) {
  const [step, setStep] = useState('select'); // 'select' | 'payment' | 'ticket'
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [occupiedSeats, setOccupiedSeats] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [holdData, setHoldData] = useState(null);
  const [orderData, setOrderData] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  useEffect(() => {
    if (!event?._id) return;
    apiClient
      .get(`/events/${event._id}/occupied-seats`)
      .then((res) => setOccupiedSeats(res.data.occupiedSeats || []))
      .catch(() => setOccupiedSeats([]));
  }, [event?._id]);

  useEffect(() => {
    if (step !== 'payment' || !holdData) return;

    const interval = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(holdData.expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining === 0) {
        clearInterval(interval);
        setError('2-minute seat hold expired. Please close and try again.');
      }
    }, 500);

    return () => clearInterval(interval);
  }, [step, holdData]);

  if (!event) return null;

  const tickets = selectedSeats.length;
  const totalPrice = (tickets * event.ticketPrice).toFixed(2);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleLockAndProceed = async (e) => {
    e.preventDefault();
    if (tickets < 1) {
      setError('Please select at least 1 seat from the seat map.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const res = await apiClient.post(`/events/${event._id}/hold`, {
        tickets,
        seats: selectedSeats,
      });
      setHoldData(res.data.hold);
      setOrderData(res.data.order);
      setSecondsLeft(res.data.hold.ttlSeconds || 120);
      setStep('payment');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not lock seats for payment');
      // Refresh occupied seats in case another user just locked or booked them
      apiClient
        .get(`/events/${event._id}/occupied-seats`)
        .then((res) => {
          const latest = res.data.occupiedSeats || [];
          setOccupiedSeats(latest);
          setSelectedSeats((prev) => prev.filter((s) => !latest.includes(s)));
        })
        .catch(() => {});
    } finally {
      setSubmitting(false);
    }
  };

  const handleReleaseAndClose = async () => {
    if (holdData && step === 'payment') {
      try {
        await apiClient.post(`/bookings/hold/${holdData.holdId}/release`);
      } catch {
        // Ignore release errors if already expired
      }
    }
    onClose();
  };

  const handleDummyRazorpayPay = async () => {
    if (secondsLeft <= 0 || !holdData || !orderData) return;
    setError('');
    setSubmitting(true);

    try {
      const dummyPaymentId = `pay_dummy_${Math.random().toString(36).slice(2, 12)}`;
      const res = await apiClient.post('/bookings/confirm-payment', {
        holdId: holdData.holdId,
        razorpayOrderId: orderData.id,
        razorpayPaymentId: dummyPaymentId,
      });
      setConfirmedBooking(res.data.booking);
      setStep('ticket');
      onSuccess(res.data.booking);
    } catch (err) {
      setError(err.response?.data?.message || 'Payment confirmation failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm overflow-y-auto">
      <div
        className={`w-full rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl my-auto ${
          step === 'select' ? 'max-w-2xl' : 'max-w-md'
        }`}
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-block rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
                {event.eventCode}
              </span>
              {event.venueType && (
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] text-slate-300">
                  {event.venueType === 'stadium_arena' ? 'Stadium & Arena' : 'Cinema & Hall'}
                </span>
              )}
            </div>
            <h2 className="mt-2 text-xl font-bold text-white">{event.name}</h2>
            <p className="text-sm text-slate-400">
              {event.venue} • {new Date(event.dateTime).toLocaleString()}
            </p>
          </div>
          <button
            onClick={handleReleaseAndClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step 1: BookMyShow-style Seat Map Selection */}
        {step === 'select' && (
          <form onSubmit={handleLockAndProceed} className="mt-5 space-y-4">
            <SeatMapPicker
              venueType={event.venueType}
              seatsAvailable={event.seatsAvailable}
              occupiedSeats={occupiedSeats}
              selectedSeats={selectedSeats}
              onChangeSeats={setSelectedSeats}
            />

            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
              <span className="text-sm text-slate-400">
                Total ({tickets} {tickets === 1 ? 'seat' : 'seats'})
              </span>
              <span className="text-lg font-bold text-emerald-400">₹{totalPrice}</span>
            </div>

            <p className="text-xs text-slate-400">
              Proceeding to payment will lock your selected seat(s) for <strong>2 minutes</strong>.
            </p>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
                {error}
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || tickets === 0}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
              >
                <Ticket className="h-4 w-4" />
                {submitting ? 'Locking Seats...' : `Proceed to Pay (₹${totalPrice})`}
              </button>
            </div>
          </form>
        )}

        {/* Step 2: Dummy Razorpay Checkout with 2-Min Countdown */}
        {step === 'payment' && (
          <div className="mt-6 space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5">
              <span className="flex items-center gap-2 text-xs font-medium text-amber-300">
                <Clock className="h-4 w-4" />
                Seats locked! Complete payment in
              </span>
              <span className="font-mono text-sm font-bold text-amber-300">
                {mins}:{secs}
              </span>
            </div>

            <div className="rounded-xl border border-blue-500/30 bg-slate-950 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-blue-400" />
                  <span className="text-sm font-bold text-blue-400">Razorpay Checkout</span>
                </div>
                <span className="rounded bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-blue-300">
                  Test Mode
                </span>
              </div>

              <div className="flex justify-between text-xs text-slate-400">
                <span>Order ID</span>
                <span className="font-mono text-slate-300">{orderData?.id}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-400">
                <span>Seats</span>
                <span className="font-mono text-slate-200">{selectedSeats.join(', ')}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Payable ({tickets} tickets)</span>
                <span className="font-bold text-emerald-400">₹{totalPrice}</span>
              </div>

              <div className="pt-2">
                <p className="mb-2 text-xs font-medium text-slate-400">Select Payment Method</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'upi', label: 'UPI / QR' },
                    { id: 'card', label: 'Card' },
                    { id: 'netbanking', label: 'NetBanking' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`rounded-lg border px-2 py-2 text-xs font-medium transition cursor-pointer ${
                        paymentMethod === m.id
                          ? 'border-blue-500 bg-blue-500/15 text-blue-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleReleaseAndClose}
                className="flex-1 rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel & Release
              </button>
              <button
                type="button"
                onClick={handleDummyRazorpayPay}
                disabled={submitting || secondsLeft <= 0}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
              >
                <CreditCard className="h-4 w-4" />
                {submitting ? 'Processing...' : `Pay ₹${totalPrice}`}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Generated E-Ticket */}
        {step === 'ticket' && confirmedBooking && (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
              <h3 className="mt-2 text-lg font-bold text-white">Payment Successful!</h3>
              <p className="text-xs text-emerald-300">Your E-Ticket has been generated</p>
            </div>

            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950 p-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Ticket Code</span>
                <span className="font-mono font-bold text-indigo-400">
                  {confirmedBooking.ticketCode}
                </span>
              </div>
              {confirmedBooking.seats?.length > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400">Seats</span>
                  <span className="font-mono font-semibold text-white">
                    {confirmedBooking.seats.join(', ')}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400">Tickets</span>
                <span className="font-semibold text-white">{confirmedBooking.tickets}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Paid</span>
                <span className="font-semibold text-emerald-400">
                  ₹{Number(confirmedBooking.totalPrice).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Payment ID</span>
                <span className="font-mono text-xs text-slate-300">
                  {confirmedBooking.paymentId}
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                Print Ticket
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
