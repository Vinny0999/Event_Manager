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
  if (this.attendeeInfo.firstName && this.attendeeInfo.lastName) {
    return `${this.attendeeInfo.firstName} ${this.attendeeInfo.lastName}`;
  }
  return null;
});

// Virtual for is valid
ticketSchema.virtual('isValid').get(function() {
  return this.status === 'confirmed' && !this.checkIn.isCheckedIn;
});

// Virtual for can be refunded
ticketSchema.virtual('canBeRefunded').get(function() {
  return this.status === 'confirmed' && 
         this.paymentDetails.paymentStatus === 'completed' && 
         !this.refund.isRefunded &&
         !this.checkIn.isCheckedIn;
});

// Indexes for better query performance
ticketSchema.index({ ticketNumber: 1 });
ticketSchema.index({ event: 1 });
ticketSchema.index({ user: 1 });
ticketSchema.index({ status: 1 });
ticketSchema.index({ qrCode: 1 });
ticketSchema.index({ 'paymentDetails.paymentId': 1 });
ticketSchema.index({ createdAt: -1 });

// Pre-save middleware to generate ticket number and QR code
ticketSchema.pre('save', async function(next) {
  if (this.isNew) {
    // Generate unique ticket number
    if (!this.ticketNumber) {
      const timestamp = Date.now().toString(36);
      const random = Math.random().toString(36).substr(2, 5);
      this.ticketNumber = `TKT-${timestamp}-${random}`.toUpperCase();
    }
    
    // Generate QR code data
    if (!this.qrCode) {
      const crypto = require('crypto');
      const qrData = {
        ticketId: this._id,
        ticketNumber: this.ticketNumber,
        eventId: this.event,
        userId: this.user,
        timestamp: Date.now()
      };
      this.qrCode = crypto.createHash('sha256')
        .update(JSON.stringify(qrData))
        .digest('hex');
    }
  }
  
  next();
});

// Static method to generate ticket number
ticketSchema.statics.generateTicketNumber = function() {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 5);
  return `TKT-${timestamp}-${random}`.toUpperCase();
};

// Method to check in ticket
ticketSchema.methods.performCheckIn = function(checkedInBy) {
  if (this.status !== 'confirmed') {
    throw new Error('Ticket must be confirmed to check in');
  }
  if (this.checkIn.isCheckedIn) {
    throw new Error('Ticket is already checked in');
  }
  
  this.checkIn.isCheckedIn = true;
  this.checkIn.checkedInAt = new Date();
  this.checkIn.checkedInBy = checkedInBy;
  this.status = 'used';
  
  return this.save();
};

// Method to process refund
ticketSchema.methods.processRefund = function(refundAmount, reason, refundId) {
  if (!this.canBeRefunded) {
    throw new Error('Ticket cannot be refunded');
  }
  
  this.refund.isRefunded = true;
  this.refund.refundAmount = refundAmount;
  this.refund.refundReason = reason;
  this.refund.refundedAt = new Date();
  this.refund.refundId = refundId;
  this.status = 'refunded';
  this.paymentDetails.paymentStatus = 'refunded';
  
  return this.save();
};

module.exports = mongoose.model('Ticket', ticketSchema);