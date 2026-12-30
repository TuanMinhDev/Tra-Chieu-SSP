import "server-only";
import { createHash } from "node:crypto";
import { badRequest, notFound } from "../../http";
import { prisma } from "../../prisma";
import type { PushDeviceInput } from "../../validators/push";
import { sendToDevices } from "./send";
import { vapidKeys } from "./vapid";

const hashOf = (endpoint: string) => createHash("sha256").update(endpoint).digest("hex");

/** Khoá công khai để trình duyệt đăng ký + các máy tôi đã bật */
export async function pushStatus(userId: number) {
  const { publicKey } = await vapidKeys();
  const devices = await prisma.pushDevice.findMany({ where: { userId }, orderBy: { id: "desc" } });
  return {
    publicKey,
    devices: devices.map((d) => ({ id: d.id, label: d.label, endpointHash: d.endpointHash, createdAt: d.createdAt.toISOString() })),
  };
}

/**
 * Bật trên một máy. Người khác từng bật trên cùng trình duyệt thì máy chuyển sang người đang bật.
 * refresh (app tự đồng bộ lúc mở) chỉ cập nhật máy đã là của người này, không tự bật hộ.
 */
export async function savePushDevice(userId: number, { endpoint, keys, label, refresh }: PushDeviceInput) {
  const endpointHash = hashOf(endpoint);
  const data = { userId, endpoint, p256dh: keys.p256dh, auth: keys.auth, label };
  if (refresh) await prisma.pushDevice.updateMany({ where: { endpointHash, userId }, data });
  else await prisma.pushDevice.upsert({ where: { endpointHash }, create: { ...data, endpointHash }, update: data });
  return pushStatus(userId);
}

/** Tắt trên máy đang dùng, hoặc lúc đăng xuất */
export async function forgetPushDevice(userId: number, endpoint: string) {
  await prisma.pushDevice.deleteMany({ where: { userId, endpointHash: hashOf(endpoint) } });
}

/** Bỏ một máy trong danh sách, vd điện thoại cũ */
export async function removePushDevice(userId: number, id: number) {
  const { count } = await prisma.pushDevice.deleteMany({ where: { userId, id } });
  if (!count) throw notFound("Không tìm thấy máy này");
}

/** Nút "Gửi thử": gửi ngay tới mọi máy của tôi */
export async function sendTestPush(userId: number) {
  const devices = await prisma.pushDevice.findMany({ where: { userId } });
  if (devices.length === 0) throw badRequest("Bạn chưa bật thông báo trên máy nào");
  const sent = await sendToDevices(devices, { title: "Thông báo đã bật", body: "Có hoá đơn mới hay ai trả tiền, app sẽ báo ở đây.", url: "/notifications", tag: "test" });
  return { sent };
}
