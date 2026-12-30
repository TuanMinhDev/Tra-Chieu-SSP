import { z } from "zod";
import { isPushEndpoint } from "@/lib/push";

const endpoint = z.string().max(2000).refine(isPushEndpoint, "Trình duyệt này không nhận được thông báo");

/** Đăng ký của trình duyệt (PushSubscription). refresh: app tự đồng bộ lúc mở, chỉ cập nhật máy đã bật sẵn */
export const pushDeviceSchema = z.object({
  endpoint,
  keys: z.object({ p256dh: z.string().min(1).max(255), auth: z.string().min(1).max(255) }),
  label: z.string().trim().min(1).max(60),
  refresh: z.boolean().default(false),
});
export type PushDeviceInput = z.output<typeof pushDeviceSchema>;

export const pushEndpointSchema = z.object({ endpoint });
