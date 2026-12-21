import nodemailer from "nodemailer";
import env from "../../config/env.js";

let transporter;

function createEmailError(statusCode, message, cause) {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (cause) {
    error.cause = cause;
  }
  return error;
}

function getTransporter() {
  if (!env.smtpConfigured) {
    throw createEmailError(503, "Password reset email is not configured");
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPassword,
      },
    });
  }

  return transporter;
}

async function sendPasswordResetEmail({ to, url }) {
  if (typeof to !== "string" || !to.trim() || typeof url !== "string" || !url) {
    throw createEmailError(400, "Invalid password reset email details");
  }

  try {
    await getTransporter().sendMail({
      from: env.smtpFrom,
      to,
      subject: "Reset your KrishiHaat password",
      text: [
        "We received a request to reset the password for your KrishiHaat account.",
        "",
        "Use this one-time link within one hour:",
        url,
        "",
        "If you did not request this, you can ignore this email.",
      ].join("\n"),
    });
  } catch (cause) {
    if (cause?.statusCode === 503) {
      throw cause;
    }

    throw createEmailError(502, "Password reset email could not be sent", cause);
  }
}

export { sendPasswordResetEmail };
