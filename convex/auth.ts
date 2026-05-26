import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";
import Resend from "@auth/core/providers/resend";
import { ConvexError } from "convex/values";

const disposableEmailDomains = new Set([
  "10minutemail.com",
  "guerrillamail.com",
  "mailinator.com",
  "tempmail.com",
  "throwawaymail.com",
  "yopmail.com",
]);

function normalizeEmail(value: unknown) {
  if (typeof value !== "string") {
    throw new ConvexError("Enter a valid email address.");
  }

  const email = value.trim().toLowerCase();
  const [localPart, domain] = email.split("@");
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  if (
    email.length > 254 ||
    !emailPattern.test(email) ||
    !localPart ||
    !domain ||
    domain.includes("..") ||
    domain.endsWith(".local") ||
    domain.endsWith(".test") ||
    domain.endsWith(".invalid") ||
    disposableEmailDomains.has(domain)
  ) {
    throw new ConvexError("Use a real email address you can verify.");
  }

  return email;
}

function validatePasswordRequirements(password: string) {
  if (password.length < 12) {
    throw new ConvexError("Password must be at least 12 characters.");
  }
  if (!/[a-z]/.test(password)) {
    throw new ConvexError("Password must include a lowercase letter.");
  }
  if (!/[A-Z]/.test(password)) {
    throw new ConvexError("Password must include an uppercase letter.");
  }
  if (!/\d/.test(password)) {
    throw new ConvexError("Password must include a number.");
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    throw new ConvexError("Password must include a symbol.");
  }
  if (/\s/.test(password)) {
    throw new ConvexError("Password cannot contain spaces.");
  }
}

const emailProvider = Resend({
  apiKey: process.env.AUTH_RESEND_KEY ?? process.env.RESEND_API_KEY,
  from: process.env.AUTH_EMAIL_FROM ?? "grupstudy demo <no-reply@example.com>",
  async sendVerificationRequest({ identifier: to, provider, url }) {
    const appOrigin = process.env.SITE_URL ?? new URL(url).origin;
    const avatarUrl = new URL("/sprites/avatars/avatar-ivy/frames/idle_01.png", appOrigin).toString();
    const verificationUrl = new URL(url);
    verificationUrl.searchParams.set("email", to);
    const verificationLink = verificationUrl.toString();
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: provider.from,
        to,
        subject: "Open grupstudy",
        html: brandedAuthEmail({ url: verificationLink, avatarUrl }),
        text: `Open grupstudy:\n${verificationLink}\n\nIf you did not request this, you can ignore this email.`,
      }),
    });

    if (!res.ok) {
      throw new Error("Resend error: " + JSON.stringify(await res.json()));
    }
  },
});

function brandedAuthEmail({ url, avatarUrl }: { url: string; avatarUrl: string }) {
  return `<!doctype html>
<html>
  <body style="margin:0;background:#fff7ed;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fff7ed;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border:2px solid #111827;border-radius:8px;box-shadow:6px 6px 0 #111827;">
            <tr>
              <td align="center" style="padding:28px 28px 10px;">
                <img src="${avatarUrl}" width="96" height="96" alt="grupstudy avatar" style="display:block;object-fit:contain;image-rendering:pixelated;margin:0 auto 14px;" />
                <div style="font-size:28px;font-weight:800;letter-spacing:.04em;color:#111827;">grupstudy</div>
                <div style="margin-top:8px;font-size:15px;line-height:22px;color:#4b5563;">Your cozy focus room is ready.</div>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:18px 28px 24px;">
                <a href="${url}" target="_blank" style="display:inline-block;background:#14b8a6;color:#ffffff;text-decoration:none;font-size:16px;font-weight:800;padding:13px 22px;border-radius:6px;border:2px solid #111827;box-shadow:3px 3px 0 #111827;">Open grupstudy</a>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 28px;font-size:13px;line-height:20px;color:#6b7280;text-align:center;">If you did not request this email, you can safely ignore it.</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      profile(params) {
        return {
          email: normalizeEmail(params.email),
        };
      },
      validatePasswordRequirements,
      verify: emailProvider,
      reset: emailProvider,
    }),
  ],
});
