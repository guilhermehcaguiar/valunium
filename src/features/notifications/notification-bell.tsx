import { Suspense } from "react";
import { Bell } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { requireUserId } from "@/server/auth";
import { evaluateNotifications, listNotifications } from "@/server/notifications";
import { ensureRecurrenceHorizon } from "@/server/recurrences";
export function NotificationBell() {
  return (
    <Suspense fallback={null}>
      <BellContent />
    </Suspense>
  );
}
async function BellContent() {
  const userId = await requireUserId();
  await connection();
  await ensureRecurrenceHorizon(userId);
  await evaluateNotifications(userId);
  const unread = (await listNotifications(userId)).filter((item) => !item.readAt).length;
  return (
    <Link
      href="/notificacoes"
      aria-label={`Notificações, ${unread} não lidas`}
      className="relative p-2"
    >
      <Bell size={18} />
      {unread > 0 && (
        <span className="bg-gold text-background absolute -top-1 -right-1 rounded-full px-1 text-xs">
          {unread}
        </span>
      )}
    </Link>
  );
}
