import { useEffect, useState } from 'react';
import { X, Clock, CreditCard, CheckCircle2, Printer, ShieldCheck } from 'lucide-react';
import apiClient from '../api/client';
import SeatMapPicker from './SeatMapPicker';
import Button from './ui/Button';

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
        setError('Your 2-minute seat hold has expired. Please close and select seats again.');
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
      setError('Select at least 1 seat to continue.');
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
        // Ignore if already expired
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
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-zinc-950/60 p-4 backdrop-blur-xs">
      <div className="my-auto w-full max-w-4xl overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-zinc-950 dark:text-white">
                {event.name}
              </h2>
              <span className="font-mono text-xs text-zinc-400 dark:text-zinc-500">
                {event.eventCode}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {event.venue} • {new Date(event.dateTime).toLocaleString()}
            </p>
          </div>
          <button
            onClick={handleReleaseAndClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2-Column Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="p-6 lg:col-span-8">
            {step === 'select' && (
              <SeatMapPicker
                venueType={event.venueType}
                seatsAvailable={event.seatsAvailable}
                occupiedSeats={occupiedSeats}
                selectedSeats={selectedSeats}
                onChangeSeats={setSelectedSeats}
              />
            )}

            {step === 'payment' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/40">
                  <span className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
                    <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    Seats reserved. Complete payment before timer expires:
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-amber-900 dark:text-amber-200">
                    {mins}:{secs}
                  </span>
                </div>

                <div className="rounded-lg border border-zinc-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                      <span className="text-sm font-semibold text-zinc-950 dark:text-white">
                        Razorpay Checkout
                      </span>
                    </div>
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      Test Mode
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-zinc-500 dark:text-zinc-400">Order Reference</p>
                      <p className="mt-0.5 font-mono font-medium text-zinc-900 dark:text-zinc-200">
                        {orderData?.id}
                      </p>
                    </div>
                    <div>
                      <p className="text-zinc-500 dark:text-zinc-400">Currency</p>
                      <p className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-200">
                        INR (₹)
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Payment Method
                    </p>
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
                          className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                            paymentMethod === m.id
                              ? 'border-rose-600 bg-rose-50 text-rose-700 dark:border-rose-500 dark:bg-rose-950/40 dark:text-rose-300'
                              : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === 'ticket' && confirmedBooking && (
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-emerald-950 dark:text-emerald-200">
                      Booking Confirmed
                    </h3>
                    <p className="text-xs text-emerald-700 dark:text-emerald-300">
                      Your e-ticket has been issued and saved to My Bookings.
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-zinc-200 bg-zinc-50/50 p-5 space-y-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
                    <span className="text-zinc-500 dark:text-zinc-400">Ticket Code</span>
                    <span className="font-mono text-sm font-semibold text-rose-600 dark:text-rose-400">
                      {confirmedBooking.ticketCode}
                    </span>
                  </div>
                  {confirmedBooking.seats?.length > 0 && (
                    <div className="flex justify-between">
                      <span className="text-zinc-500 dark:text-zinc-400">Seats</span>
                      <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                        {confirmedBooking.seats.join(', ')}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Payment ID</span>
                    <span className="font-mono text-zinc-700 dark:text-zinc-300">
                      {confirmedBooking.paymentId}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Issued At</span>
                    <span className="text-zinc-700 dark:text-zinc-300">
                      {new Date(confirmedBooking.bookedAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </div>
            )}
          </div>

          {/* Right Persistent Booking Summary */}
          <div className="flex flex-col justify-between border-t border-zinc-200 bg-zinc-50 p-6 dark:border-zinc-800 dark:bg-zinc-950 lg:col-span-4 lg:border-l lg:border-t-0">
            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Booking Summary
              </h3>

              <div className="space-y-2.5 border-b border-zinc-200 pb-4 text-xs dark:border-zinc-800">
                <div className="flex justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">Seat Price</span>
                  <span className="font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                    ₹{Number(event.ticketPrice).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">Quantity</span>
                  <span className="font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                    {tickets}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500 dark:text-zinc-400">Seats</span>
                  <span className="text-right font-mono font-medium text-zinc-900 dark:text-zinc-100">
                    {selectedSeats.length > 0 ? selectedSeats.join(', ') : '—'}
                  </span>
                </div>
              </div>

              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Total</span>
                <span className="text-xl font-semibold tabular-nums text-zinc-950 dark:text-white">
                  ₹{totalPrice}
                </span>
              </div>
            </div>

            <div className="mt-6 space-y-2">
              {step === 'select' && (
                <>
                  <Button
                    onClick={handleLockAndProceed}
                    disabled={submitting || tickets === 0}
                    className="w-full"
                  >
                    {submitting ? 'Reserving seats...' : 'Continue to Payment'}
                  </Button>
                  <Button variant="secondary" onClick={onClose} className="w-full">
                    Cancel
                  </Button>
                </>
              )}

              {step === 'payment' && (
                <>
                  <Button
                    onClick={handleDummyRazorpayPay}
                    disabled={submitting || secondsLeft <= 0}
                    className="w-full"
                  >
                    <CreditCard className="h-4 w-4" />
                    {submitting ? 'Processing...' : `Pay ₹${totalPrice}`}
                  </Button>
                  <Button variant="secondary" onClick={handleReleaseAndClose} className="w-full">
                    Cancel &amp; Release Seats
                  </Button>
                </>
              )}

              {step === 'ticket' && (
                <>
                  <Button onClick={() => window.print()} variant="secondary" className="w-full">
                    <Printer className="h-4 w-4" />
                    Print E-Ticket
                  </Button>
                  <Button onClick={onClose} className="w-full">
                    Done
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
