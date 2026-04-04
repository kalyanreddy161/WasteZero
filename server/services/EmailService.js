const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);

const MAIL_FROM =
  process.env.EMAIL_FROM || "onboarding@resend.dev";

// ---------------- HELPERS ----------------
const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const buildEmailShell = ({ title, contentHtml, footerText }) => `
  <div style="font-family: Arial, sans-serif; background-color: #f6f6f6; padding: 20px;">
    <div style="max-width: 560px; margin: auto; background-color: #ffffff; padding: 24px; border-radius: 12px;">
      <div style="margin-bottom: 18px;">
        <div style="color: #0f172a; font-size: 22px; font-weight: 800;">WasteZero</div>
        <div style="margin-top: 6px; color: #334155; font-size: 14px; font-weight: 600;">
          ${escapeHtml(title)}
        </div>
      </div>

      ${contentHtml}

      <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0 16px;" />
      <p style="color: #9ca3af; font-size: 12px; margin: 0;">
        ${escapeHtml(footerText)}
      </p>
    </div>
  </div>
`;

// ---------------- CORE SEND ----------------
const sendEmail = async ({ to, subject, text, html }) => {
  try {
    const res = await resend.emails.send({
      from: `"WasteZero" <${MAIL_FROM}>`,
      to,
      subject,
      text,
      html,
    });

    console.log(`[email] ✅ Sent -> ${to}`);
    return { success: true };
  } catch (err) {
    console.error(`[email] ❌ Send failed -> ${to}`);
    console.error(err.message || err);

    return { success: false, error: err.message };
  }
};

// ---------------- VERIFICATION EMAIL ----------------
async function sendVerificationEmail(userEmail) {
  const verificationCode = Math.floor(100000 + Math.random() * 900000);

  const html = buildEmailShell({
    title: "Your Verification Code",
    contentHtml: `
      <p style="color: #555;">Hello,</p>
      <p style="color: #555;">
        Use the verification code below to complete your request.
      </p>

      <div style="text-align: center; margin: 30px 0; padding: 18px; border-radius: 14px; background: #f8fafc; border: 1px solid #e2e8f0;">
        <div style="font-size: 34px; font-weight: 800; letter-spacing: 8px;">
          ${verificationCode}
        </div>
      </div>

      <p style="color: #555;">Valid for 10 minutes.</p>
    `,
    footerText: "Ignore if not requested.",
  });

  const result = await sendEmail({
    to: userEmail,
    subject: "Your Verification Code",
    text: `Your verification code is ${verificationCode}`,
    html,
  });

  if (!result.success) {
    throw new Error("Failed to send verification email");
  }

  return { otp: verificationCode };
}

// ---------------- GENERIC EMAIL ----------------
async function sendPlainEmail({ to, subject, text }) {
  const html = buildEmailShell({
    title: subject,
    contentHtml: `<p style="color:#555;">${escapeHtml(text)}</p>`,
    footerText: "Sent via WasteZero",
  });

  return await sendEmail({
    to,
    subject,
    text,
    html,
  });
}

module.exports = {
  sendVerificationEmail,
  sendPlainEmail,
};


























