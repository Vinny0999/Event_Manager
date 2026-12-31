const config = require('../config');

/** The Stripe client, or null when no key is configured. */
module.exports = config.stripe.secretKey ? require('stripe')(config.stripe.secretKey) : null;
