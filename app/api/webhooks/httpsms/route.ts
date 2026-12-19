export const dynamic = 'force-dynamic';
import { NextResponse } from "next/server";
import { parseMobileMoneySms } from "@/lib/httpsms/parser";
import { executeD1Query } from "@/lib/d1";
import { activateApplication, getPendingApplications } from "@/lib/httpsms/activate";


// (2026-12-19 SECURITY) The webhook previously trusted any unsigned POST, so
// anyone could POST a fake "payment received" SMS and activate their own
// application for free. httpSMS signs every webhook with an HS256 JWT in the
// Authorization header, keyed by the "Signing Key" set in the httpSMS
// dashboard. We verify it when HTTPSMS_WEBHOOK_SECRET is configured; if the
// secret is not set yet the endpoint keeps working but logs a warning so the
// owner can enable signing without breaking live payments.
async function verifyWebhook(req: Request, rawBody: string): Promise<boolean> {
  const secret = process.env.HTTPSMS_WEBHOOK_SECRET || "";
  if (!secret) {
    console.warn("[httpSMS Webhook] HTTPSMS_WEBHOOK_SECRET not set — accepting unsigned webhook");
    return true;
  }
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : auth.trim();
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const b64url = (s: string) =>
      s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=");
    const sig = Uint8Array.from(atob(b64url(sigB64)), (c) => c.charCodeAt(0));
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sig,
      enc.encode(`${headerB64}.${payloadB64}`)
    );
    if (!valid) return false;

    // Reject expired tokens (httpSMS tokens are short-lived).
    const payload = JSON.parse(atob(b64url(payloadB64)));
    if (payload?.exp && Date.now() / 1000 > Number(payload.exp)) return false;
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  return NextResponse.json({
    status: "active",
    service: "Hex Escorts httpSMS Webhook",
    timestamp: new Date().toISOString(),
  });
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    if (!(await verifyWebhook(req, rawBody))) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }
    const body = rawBody ? JSON.parse(rawBody) : {};

    // Extract message fields from httpSMS payload structure
    const data = body?.data || body;
    const content = data?.content;
    const messageId = data?.id || data?.message_id || body?.id || `msg-${Date.now()}`;
    const contact = data?.contact || "";
    const owner = data?.owner || "";

    if (!content) {
      return NextResponse.json({ error: "Missing SMS content" }, { status: 400 });
    }

    console.log(`[httpSMS Webhook] Received SMS: "${content}" from ${contact} to ${owner}`);

    // Parse Mobile Money text
    const parsed = parseMobileMoneySms(content);

    // Generate unique payment ID
    const paymentId = `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const phoneToStore = parsed.normalizedPhone || contact.replace(/\D/g, '').slice(-9) || null;
    const initialStatus = parsed.isPayment ? 'unclaimed' : 'info';

    // Insert into D1 httpsms_payments table regardless of amount so admin sees all messages
    try {
      const insertSql = `
        INSERT OR IGNORE INTO httpsms_payments (
          id, message_id, sender_contact, sender_phone, sender_name,
          amount, currency, transaction_id, raw_content, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
      `;
      await executeD1Query(insertSql, [
        paymentId,
        messageId,
        contact,
        phoneToStore,
        parsed.senderName,
        parsed.amount || 0,
        parsed.currency || 'UGX',
        parsed.transactionId,
        content,
        initialStatus
      ]);
    } catch (dbErr) {
      console.error("[httpSMS Webhook] D1 insert payment error:", dbErr);
    }

    // If not a recognized payment or amount is below 10,000 UGX, keep as recorded
    if (!parsed.isPayment || parsed.amount < 10000) {
      return NextResponse.json({
        success: true,
        processed: true,
        savedToAdmin: true,
        isPayment: parsed.isPayment,
        amount: parsed.amount,
        status: initialStatus,
        message: "SMS recorded in admin panel."
      });
    }

    // Try auto-matching against pending escort applications
    let matchedAppId: string | null = null;
    try {
      const candidates = await getPendingApplications();

      for (const app of candidates) {
        let isMatch = false;

        // Match by Transaction ID
        if (parsed.transactionId && app.transaction_id) {
          const appTx = app.transaction_id.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
          const cleanParsedTx = parsed.transactionId.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
          if (appTx === cleanParsedTx) {
            isMatch = true;
          }
        }

        // Match by Phone number (last 9 digits)
        if (!isMatch && phoneToStore) {
          const appPhone = (app.payment_phone || app.phone || "").replace(/\D/g, '').slice(-9);
          if (appPhone && appPhone === phoneToStore) {
            isMatch = true;
          }
        }

        if (isMatch) {
          matchedAppId = app.id;
          console.log(`[httpSMS Webhook] Match found for application ${app.id} (${app.name})! Activating profile...`);
          await activateApplication(app.id, {
            paymentId,
            amount: parsed.amount,
            transactionId: parsed.transactionId,
            phone: phoneToStore,
            provider: parsed.provider,
          });
          break;
        }
      }
    } catch (matchErr) {
      console.error("[httpSMS Webhook] Error matching application:", matchErr);
    }

    return NextResponse.json({
      success: true,
      processed: true,
      paymentId,
      amount: parsed.amount,
      transactionId: parsed.transactionId,
      senderPhone: phoneToStore,
      matchedApplicationId: matchedAppId,
      message: matchedAppId ? "Payment verified and application activated!" : "Payment recorded as unclaimed and ready to verify.",
    });
  } catch (err: any) {
    console.error("[httpSMS Webhook] Processing error:", err);
    return NextResponse.json({ error: err?.message || "Internal webhook error" }, { status: 500 });
  }
}
