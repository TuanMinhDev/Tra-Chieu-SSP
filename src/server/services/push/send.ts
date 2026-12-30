import "server-only";
import type { PushDevice } from "@prisma/client";
import { after } from "next/server";
import { sendNotification, type RequestOptions } from "web-push";
import { prisma } from "../../prisma";
import { vapidKeys, vapidSubject } from "./vapid";

export type PushMessage = { title: string; body: string; url: string; tag: string };

type Transport = (device: PushDevice, payload: string, options: RequestOptions) => Promise<unknown>;
const webPush: Transport = (d, payload, options) => sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, options);
let transport = webPush;
/** Cho test: thay chỗ gửi thật bằng hàm giả; null = gửi thật */
export function setPushTransport(fake: Transport | null) {
  transport = fake ?? webPush;
}

const statusOf = (err: unknown) => (err && typeof err === "object" && "statusCode" in err ? Number(err.statusCode) : 0);

/** Gửi tới các máy; máy đã gỡ app / huỷ quyền (404, 410) thì xoá. Trả về số máy nhận được. */
export async function sendToDevices(devices: PushDevice[], message: PushMessage): Promise<number> {
  if (devices.length === 0) return 0;
  const options: RequestOptions = { TTL: 24 * 3600, urgency: "high", timeout: 10_000, vapidDetails: { subject: vapidSubject(), ...(await vapidKeys()) } };
  const payload = JSON.stringify(message);
  const sent: number[] = [];
  const gone: number[] = [];
  await Promise.all(
    devices.map(async (device) => {
      try {
        await transport(device, payload, options);
        sent.push(device.id);
      } catch (err) {
        const status = statusOf(err);
        if (status === 404 || status === 410) gone.push(device.id);
        else console.error(`[push] máy ${device.id} lỗi ${status || ""}`, err instanceof Error ? err.message : err);
      }
    }),
  );
  if (gone.length) await prisma.pushDevice.deleteMany({ where: { id: { in: gone } } });
  if (sent.length) await prisma.pushDevice.updateMany({ where: { id: { in: sent } }, data: { lastSentAt: new Date() } });
  return sent.length;
}

/** Đẩy các thông báo đã lưu. Nghiệp vụ bị huỷ giữa chừng (rollback) thì không còn dòng nào → không gửi. */
async function pushSaved(ids: number[], url?: string) {
  const rows = await prisma.notification.findMany({
    where: { id: { in: ids }, user: { active: true, pushDevices: { some: {} } } },
    include: { bill: { select: { title: true } }, user: { select: { pushDevices: true } } },
  });
  await Promise.all(
    rows.map((n) =>
      sendToDevices(n.user.pushDevices, {
        title: n.bill?.title ?? "Trà Chiều SSP",
        body: n.message,
        url: url ?? (n.billId ? `/bills/${n.billId}` : "/notifications"),
        tag: `notice-${n.id}`,
      }),
    ),
  );
}

/** Ngoài yêu cầu web (việc chạy mỗi giờ) không có after(): chờ chừng này cho transaction xong rồi gửi */
const FALLBACK_DELAY_MS = 3_000;

/**
 * Hẹn gửi sau khi đã trả lời người dùng — lúc đó transaction gọi notify() đã xong, và bấm nút không phải chờ Google / Apple.
 * Lỗi gửi chỉ ghi log, không ảnh hưởng nghiệp vụ.
 */
export function pushAfterCommit(ids: number[], url?: string) {
  if (ids.length === 0) return;
  const run = () => pushSaved(ids, url).catch((err) => console.error("[push]", err));
  try {
    after(run);
  } catch {
    setTimeout(run, FALLBACK_DELAY_MS);
  }
}
