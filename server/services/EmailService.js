const dns = require("dns");
const nodemailer = require("nodemailer");

// Force IPv4 (important for Gmail + ngrok + some ISPs)
dns.setDefaultResultOrder("ipv4first");

const {
  EMAIL_FROM,
  EMAIL_USER,
  EMAIL_APP_PASSWORD,
  SMTP_HOST,
  SMTP_PORT,
  SMTP_SECURE,
  NODE_ENV,
} = process.env;

const MAIL_FROM = EMAIL_FROM || EMAIL_USER || "no-reply@wastezero.app";
const HOST = SMTP_HOST || "smtp.gmail.com";
const PORT = Number(SMTP_PORT) || 465;

const SECURE =
  typeof SMTP_SECURE === "string"
    ? SMTP_SECURE.toLowerCase() !== "false"
    : true;

const canSendEmail = Boolean(EMAIL_USER && EMAIL_APP_PASSWORD);

// ---------------- TRANSPORTER ----------------
const transporter = canSendEmail
  ? nodemailer.createTransport({
      host: HOST,
      port: PORT,
      secure: SECURE,
      auth: {
        user: EMAIL_USER,
        pass: EMAIL_APP_PASSWORD,
      },

      // Stability configs
      pool: true,
      maxConnections: 3,
      maxMessages: 50,

      connectionTimeout: 10000,
      socketTimeout: 10000,
      greetingTimeout: 7000,

      family: 4, // IPv4 only
      tls: { minVersion: "TLSv1.2" },
    })
  : null;

if (!canSendEmail) {
  console.warn("[email] ❌ Missing EMAIL_USER or EMAIL_APP_PASSWORD");
}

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
const queueEmail = (mailOptions = {}) => {
  if (!transporter) {
    console.warn("[email] ⚠️ Transport not configured. Skipping email.");
    return { queued: false, reason: "missing_credentials" };
  }

  // 🚫 HARD BLOCK attachments
  if (mailOptions.attachments) {
    console.warn("[email] ⚠️ Attachments detected — removing for safety");
    delete mailOptions.attachments;
  }

  try {
    const sendPromise = transporter.sendMail(mailOptions);

    sendPromise
      .then((info) => {
        console.log(
          `[email] ✅ Sent -> ${mailOptions.to} (${info.messageId || "message"})`
        );
      })
      .catch((err) => {
        console.error(`[email] ❌ Send failed -> ${mailOptions.to}`);
        console.error(err.message || err);
      });

    return { queued: true };
  } catch (err) {
    console.error("[email] ❌ Enqueue failed:", err);
    return { queued: false, reason: "enqueue_error" };
  }
};

// ---------------- VERIFICATION ----------------
async function sendVerificationEmail(userEmail) {
  const verificationCode = Math.floor(100000 + Math.random() * 900000);

  const mailOptions = {
    from: `"WasteZero" <${MAIL_FROM}>`,
    to: userEmail,
    subject: "Your Verification Code",
    text: `Your verification code is ${verificationCode}`,
    html: buildEmailShell({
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
    }),
  };

  queueEmail(mailOptions);
  return { otp: verificationCode };
}

// ---------------- GENERIC EMAIL ----------------
function buildEmailHtml(title, text) {
  const bodyHtml = String(text || "")
    .split("\n")
    .map((line) =>
      line.trim()
        ? `<p style="color:#555;">${escapeHtml(line)}</p>`
        : `<div style="height:10px;"></div>`
    )
    .join("");

  return buildEmailShell({
    title,
    contentHtml: bodyHtml,
    footerText: "Sent via WasteZero",
  });
}

async function sendPlainEmail({ to, subject, text }) {
  queueEmail({
    from: `"WasteZero" <${MAIL_FROM}>`,
    to,
    subject,
    text,
    html: buildEmailHtml(subject, text),
  });
}

module.exports = {
  sendVerificationEmail,
  sendPlainEmail,
};