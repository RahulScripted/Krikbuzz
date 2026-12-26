import nodemailer from 'nodemailer';

function createTransporter() {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!user || !pass) return null;
  return nodemailer.createTransport({
    host: 'smtp-relay.brevo.com',
    port: 587,
    secure: false,
    auth: { user, pass },
  });
}

function wrapHtml(title: string, body: string): string {
  return `
  <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#f5f7f6;">
    <div style="background:#009270;color:#ffffff;padding:16px 20px;border-radius:12px 12px 0 0;">
      <strong style="font-size:18px;letter-spacing:-0.02em;">Krikbuzz Live</strong>
    </div>
    <div style="background:#ffffff;border:1px solid #e5e9e7;border-top:none;padding:24px 20px;border-radius:0 0 12px 12px;color:#172321;">
      <h2 style="margin:0 0 12px;font-size:18px;">${title}</h2>
      ${body}
      <p style="margin:24px 0 0;font-size:12px;color:#6b7280;border-top:1px solid #eef2ef;padding-top:12px;">
        If you did not trigger this activity, please reset your password immediately or contact support@krikbuzz.com.
      </p>
    </div>
  </div>`;
}

async function sendMailSafe(to: string, subject: string, html: string): Promise<boolean> {
  const transporter = createTransporter();
  const from = process.env.SENDER_EMAIL?.trim();
  if (!transporter || !from) return false;
  try {
    await transporter.sendMail({
      from: `"Krikbuzz Live" <${from}>`,
      to,
      subject,
      html,
    });
    return true;
  } catch (err) {
    console.error('[mailer] SMTP send failed:', (err as Error)?.message ?? 'unknown error');
    return false;
  }
}

export function sendWelcomeEmail(to: string, name: string) {
  return sendMailSafe(
    to,
    'Welcome to Krikbuzz Live!',
    wrapHtml(
      `Welcome, ${escapeHtml(name)}!`,
      `<p style="font-size:14px;line-height:1.6;">Your Krikbuzz Live account is ready. Follow live ball-by-ball scores, make over predictions, climb the leaderboard, and join Fan Chat.</p>`,
    ),
  );
}

export function sendLoginAlertEmail(to: string, name: string) {
  const when = new Date().toUTCString();
  return sendMailSafe(
    to,
    'New login to your Krikbuzz Live account',
    wrapHtml(
      'New Sign-In Detected',
      `<p style="font-size:14px;line-height:1.6;">Hi ${escapeHtml(name)}, your account just signed in on <strong>${when}</strong>.</p>`,
    ),
  );
}

export function sendEmailUpdatedEmail(oldEmail: string, newEmail: string, name: string) {
  const html = wrapHtml(
    'Email Address Updated',
    `<p style="font-size:14px;line-height:1.6;">Hi ${escapeHtml(name)}, your Krikbuzz Live email was changed from <strong>${escapeHtml(oldEmail)}</strong> to <strong>${escapeHtml(newEmail)}</strong>.</p>`,
  );
  const jobs = [sendMailSafe(newEmail, 'Your Krikbuzz Live email was updated', html)];
  if (oldEmail.toLowerCase() !== newEmail.toLowerCase()) {
    jobs.push(sendMailSafe(oldEmail, 'Security alert: Your Krikbuzz Live email changed', html));
  }
  return Promise.all(jobs);
}

export function sendPasswordChangedEmail(to: string, name: string) {
  return sendMailSafe(
    to,
    'Security alert: Your Krikbuzz Live password was changed',
    wrapHtml(
      'Password Updated',
      `<p style="font-size:14px;line-height:1.6;">Hi ${escapeHtml(name)}, your Krikbuzz Live password was successfully updated on <strong>${new Date().toUTCString()}</strong>.</p>`,
    ),
  );
}

export function sendPasswordResetOtpEmail(to: string, name: string, otp: string) {
  return sendMailSafe(
    to,
    'Your Krikbuzz Live password reset OTP',
    wrapHtml(
      'Password Reset Code',
      `<p style="font-size:14px;line-height:1.6;">Hi ${escapeHtml(name)}, use the 6-digit verification code below to reset your password. It expires in <strong>1 minute</strong>.</p>
       <div style="margin:20px 0;padding:16px;text-align:center;background:#f0f8f5;border:1px solid #009270;border-radius:10px;">
         <span style="font-size:32px;font-weight:900;letter-spacing:0.28em;color:#007358;">${escapeHtml(otp)}</span>
       </div>
       <p style="font-size:12px;color:#6b7280;">Never share this code with anyone.</p>`,
    ),
  );
}

export function sendPasswordResetEmail(to: string, name: string, resetUrl: string) {
  return sendMailSafe(
    to,
    'Reset your Krikbuzz Live password',
    wrapHtml(
      'Password Reset Request',
      `<p style="font-size:14px;line-height:1.6;">Hi ${escapeHtml(name)}, click the button below to reset your password. This link expires in <strong>15 minutes</strong> and can only be used once.</p>
       <p style="margin:20px 0;">
         <a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#009270;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:8px;font-size:14px;">Reset Password</a>
       </p>
       <p style="font-size:12px;color:#6b7280;word-break:break-all;">Or open this link: ${escapeHtml(resetUrl)}</p>`,
    ),
  );
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
