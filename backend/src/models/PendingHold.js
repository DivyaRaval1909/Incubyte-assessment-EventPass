import mongoose from 'mongoose';

const pendingHoldSchema = new mongoose.Schema(
  {
    holdId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    tickets: {
      type: Number,
      required: true,
      min: 1,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    orderId: {
      type: String,
      required: true,
    },
    seats: {
      type: [String],
      default: [],
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['held', 'completed', 'released', 'expired'],
      default: 'held',
    },
  },
  { timestamps: true }
);

pendingHoldSchema.index({ status: 1, expiresAt: 1 });

const PendingHold = mongoose.model('PendingHold', pendingHoldSchema);
export default PendingHold;
