import type { NextRequest } from "next/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { deleteAllUserData } from "@/server/account-deletion";

export async function POST(request: NextRequest) {
  const signingSecret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;
  if (!signingSecret) return new Response("Webhook indisponível", { status: 500 });
  let event;
  try {
    event = await verifyWebhook(request, { signingSecret });
  } catch {
    return new Response("Assinatura inválida", { status: 400 });
  }
  if (event.type === "user.deleted" && event.data.id) await deleteAllUserData(event.data.id);
  return new Response(null, { status: 200 });
}
