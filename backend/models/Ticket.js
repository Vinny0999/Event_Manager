const crypto = require('crypto');
const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
  ticketNumber: {
    type: String,
    required: true,
    unique: true
  },
  event: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: [true, 'Event is required']
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User is required']
  },
  ticketType: {
    // Seats are returned by id, because an organizer can rename a ticket type after it sells.
    id: { type: mongoose.Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true }
  },
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity must be at least 1']
  },
  totalAmount: {
    type: Number,
    required: true,
    min: [0, 'Total amount cannot be negative']
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'refunded', 'used'],
    default: 'pending'
  },
  // An unpaid order holds its seats until this moment.
  reservedUntil: Date,
  paymentDetails: {
    paymentId: String,
    paymentMethod: String,
    paymentStatus: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'refunded'],
      default: 'pending'
    },
    transactionId: String,
    paidAt: Date
  },
  qrCode: {
    type: String,
    unique: true
  },
  attendeeInfo: {
    firstName: String,
    lastName: String,
    email: String,
    phone: String
  },
  checkIn: {
    isCheckedIn: { type: Boolean, default: false },
    checkedInAt: Date,
    checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  refund: {
    isRefunded: { type: Boolean, default: false },
    refundAmount: Number,
    refundReason: String,
    refundedAt: Date,
    refundId: String
  },
  notes: String,
  metadata: {
    source: { type: String, default: 'web' }, // web, mobile, admin
    userAgent: String,
    ipAddress: String
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full attendee name
ticketSchema.virtual('attendeeFullName').get(function() {
  if (this.attendeeInfo?.firstName && this.attendeeInfo?.lastName) {
    return `${this.attendeeInfo.firstName} ${this.attendeeInfo.lastName}`;
  }
  return null;
});

// Virtual for is valid
ticketSchema.virtual('isValid').get(function() {
  return this.status === 'confirmed' && !this.checkIn?.isCheckedIn;
});

// Virtual for can be refunded
ticketSchema.virtual('canBeRefunded').get(function() {
  return this.status === 'confirmed' && 
         this.paymentDetails?.paymentStatus === 'completed' && 
         !this.refund?.isRefunded &&
         !this.checkIn?.isCheckedIn;
});

// Indexes for better query performance
ticketSchema.index({ event: 1 });
ticketSchema.index({ user: 1 });
ticketSchema.index({ status: 1 });
ticketSchema.index({ 'paymentDetails.paymentId': 1 });
ticketSchema.index({ createdAt: -1 });
ticketSchema.index({ status: 1, reservedUntil: 1 });

// Runs before validation, because both fields are required to be unique and present.
ticketSchema.pre('validate', function () {
  if (!this.ticketNumber) {
    const time = Date.now().toString(36);
    const random = crypto.randomBytes(4).toString('hex');
    this.ticketNumber = `TKT-${time}-${random}`.toUpperCase();
  }
  // Random rather than derived from the order, so a code cannot be guessed from its contents.
  if (!this.qrCode) this.qrCode = crypto.randomBytes(24).toString('hex');
});

module.exports = mongoose.model('Ticket', ticketSchema);
