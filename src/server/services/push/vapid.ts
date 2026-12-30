import "server-only";
import { generateVAPIDKeys } from "web-push";
import { decryptSecret, encryptSecret } from "../../crypto";
import { prisma } from "../../prisma";

const SETTING = "push.vapid";

export type VapidKeys = { publicKey: string; privateKey: string };
let cached: VapidKeys | null = null;

/** Lưu một dòng "khoá công khai|khoá riêng đã mã hoá" để hai khoá luôn đi cùng cặp */
function parse(value: string): VapidKeys | null {
  const [publicKey, encrypted] = value.split("|");
  const privateKey = encrypted ? decryptSecret(encrypted) : null;
  return publicKey && privateKey ? { publicKey, privateKey } : null;
}

/**
 * Cặp khoá để Google / Apple biết thông báo do app này gửi. App tự tạo lần đầu, không phải thêm biến môi trường.
 * Đổi JWT_SECRET thì khoá riêng không giải mã được nữa: tạo cặp mới, các máy phải bật lại thông báo.
 */
export async function vapidKeys(): Promise<VapidKeys> {
  if (cached) return cached;
  const row = await prisma.appSetting.findUnique({ where: { key: SETTING } });
  const saved = row && parse(row.value);
  if (saved) return (cached = saved);

  const fresh = generateVAPIDKeys();
  const value = `${fresh.publicKey}|${encryptSecret(fresh.privateKey)}`;
  if (row) {
    // Chỉ thay đúng giá trị hỏng vừa đọc, để hai yêu cầu cùng lúc không thay hai lần
    const { count } = await prisma.appSetting.updateMany({ where: { key: SETTING, value: row.value }, data: { value } });
    if (count) await prisma.pushDevice.deleteMany();
  } else {
    await prisma.appSetting.createMany({ data: [{ key: SETTING, value }], skipDuplicates: true });
  }
  const stored = await prisma.appSetting.findUniqueOrThrow({ where: { key: SETTING } });
  const keys = parse(stored.value);
  if (!keys) throw new Error("Không đọc được khoá gửi thông báo đẩy");
  return (cached = keys);
}

/** Người gửi ghi kèm khoá — Apple đòi https: hoặc mailto: */
export function vapidSubject(): string {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return host ? `https://${host}` : "mailto:tra-chieu@example.com";
}
