const nodemailer = require('nodemailer');
const config = require('../config');

const { host, port, user, pass } = config.email;
const transport = host && user && pass
  ? nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } })
  : null;

/** Sends an email, or prints it when no mail server is configured (never in production). */
const sendMail = async ({ to, subject, text }) => {
  if (transport) {
    // A mail outage should not fail the request that triggered the message.
    await transport.sendMail({ from: user, to, subject, text })
      .catch((error) => console.error(`Could not send "${subject}":`, error.message));
  } else if (config.env === 'development') {
    console.log(`\n--- Email to ${to} (no mail server configured) ---\n${subject}\n\n${text}\n---\n`);
  } else if (config.isProduction) {
    console.warn(`Email "${subject}" was not sent: no mail server is configured.`);
  }
};

module.exports = { sendMail };
