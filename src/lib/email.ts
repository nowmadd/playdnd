import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { APP_NAME } from "./app";

// Sends email through SMTP (e.g. Gmail with an app password).
// In development without SMTP settings, codes are printed to the server console instead.

let transporter: Transporter | undefined;

function getTransporter(): Transporter | null {
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465, // 465 = TLS from the start; 587 upgrades with STARTTLS
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

export async function sendVerificationEmail(to: string, code: string): Promise<void> {
  const smtp = getTransporter();
  if (!smtp) {
    if (process.env.NODE_ENV === "production") throw new Error("SMTP_HOST is not set, so verification emails can't be sent.");
    console.log(`[dev] Verification code for ${to}: ${code}`);
    return;
  }

  const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;
  const fromName = process.env.SMTP_FROM_NAME || APP_NAME;
  await smtp.sendMail({
    from: { name: fromName, address: fromEmail! },
    replyTo: process.env.SMTP_REPLY_TO || undefined,
    to,
    subject: `${code} is your ${APP_NAME} verification code`,
    text: `Your ${APP_NAME} verification code is ${code}.\n\nIt expires in 15 minutes. If you didn't sign up, you can ignore this email.`,
    html: `<p>Your ${APP_NAME} verification code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${code}</p><p>It expires in 15 minutes. If you didn't sign up, you can ignore this email.</p>`,
  });
}
