const nodemailer = require('nodemailer');

function hasSmtpConfig() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

async function sendEmail({ to, subject, html, text }) {
  if (!hasSmtpConfig()) {
    console.log(`[Mail] To: ${to} | Subject: ${subject}\n${text}\n`);
    return { sentViaSmtp: false };
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || '"Curate" <no-reply@curate.com.np>',
    to,
    subject,
    text,
    html
  });

  return { sentViaSmtp: true };
}

module.exports = {
  hasSmtpConfig,
  sendEmail
};
