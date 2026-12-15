import "server-only";

// Mail goes through the RibuRupa email webhook (vps-deployment-handoff/email-webhook), the same
// SMTP relay Shorten uses. Without a webhook in development the message is printed instead.
export async function sendEmail(message: { to: string; subject: string; text: string }) {
  const url = process.env.EMAIL_WEBHOOK_URL;
  if (!url) {
    if (process.env.NODE_ENV === "production") return false;
    console.info(`[email dev] ke ${message.to}: ${message.subject}\n${message.text}`);
    return true;
  }
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.EMAIL_WEBHOOK_TOKEN ?? ""}` },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(15000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
