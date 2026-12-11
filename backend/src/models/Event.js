import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    eventCode: {
      type: String,
      required: [true, 'Event code is required'],
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Event name is required'],
      trim: true,
      maxlength: [150, 'Event name cannot exceed 150 characters'],
    },
    venue: {
      type: String,
      required: [true, 'Venue is required'],
      trim: true,
      maxlength: [150, 'Venue cannot exceed 150 characters'],
    },
    venueType: {
      type: String,
      enum: ['stadium_arena', 'cinema_hall'],
      required: false,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      lowercase: true,
    },
    dateTime: {
      type: Date,
      required: [true, 'Event date and time are required'],
    },
    ticketPrice: {
      type: Number,
      required: [true, 'Ticket price is required'],
      min: [0, 'Ticket price cannot be negative'],
    },
    seatsAvailable: {
      type: Number,
      required: [true, 'Seats available is required'],
      min: [0, 'Seats available cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Seats available must be a whole number',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

eventSchema.index({ dateTime: 1 });
eventSchema.index({ category: 1, dateTime: 1 });
eventSchema.index({ ticketPrice: 1 });

const Event = mongoose.model('Event', eventSchema);
export default Event;
