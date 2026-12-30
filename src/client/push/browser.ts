import { describeDevice } from "@/lib/push";
import { api, type ApiResponse } from "../api";
import type { IPushStatus, PushDevicePayload } from "./push.type";

const SYNCED = "tcssp-push-synced";

/** Trình duyệt này có nhận thông báo đẩy được không. iPhone chỉ được khi mở từ biểu tượng trên màn hình chính (iOS 16.4+) */
export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export function thisDevice() {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return { ...describeDevice(navigator.userAgent, navigator.maxTouchPoints), standalone, supported: pushSupported() };
}

/** Đăng ký đang có của máy này, chưa bật thì null */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

function keyBytes(base64url: string) {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(base64url.length / 4) * 4, "=");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

/** Đăng ký với Google / Apple. Đăng ký cũ dùng khoá khác (app đã đổi khoá) thì bỏ và đăng ký lại */
async function subscribe(publicKey: string): Promise<PushSubscription> {
  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  const { pushManager } = await navigator.serviceWorker.ready;
  const wanted = keyBytes(publicKey);
  const existing = await pushManager.getSubscription();
  if (existing) {
    const used = new Uint8Array(existing.options.applicationServerKey ?? new ArrayBuffer(0));
    if (used.length === wanted.length && used.every((b, i) => b === wanted[i])) return existing;
    await existing.unsubscribe();
  }
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted });
}

function payloadOf(subscription: PushSubscription): PushDevicePayload {
  const { endpoint, keys } = subscription.toJSON();
  return { endpoint: endpoint ?? "", keys: { p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" }, label: thisDevice().label };
}

const saveDevice = (payload: PushDevicePayload) => api.post<ApiResponse<IPushStatus>>("/push/devices", payload);

/** Xin quyền + bật. Phải gọi ngay khi người dùng bấm nút: iPhone chỉ hỏi quyền lúc vừa chạm. false = người dùng không cho */
export async function enableThisDevice(publicKey: string): Promise<boolean> {
  if ((await Notification.requestPermission()) !== "granted") return false;
  await saveDevice(payloadOf(await subscribe(publicKey)));
  return true;
}

/** Tắt trên máy này */
export async function forgetThisDevice() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await api.delete("/push/devices", { data: { endpoint: subscription.endpoint } });
  await subscription.unsubscribe();
}

/**
 * Mở app trên máy đã bật: gửi lại đăng ký hiện tại để máy chủ luôn có địa chỉ mới nhất. Mỗi lần mở app làm một lần.
 * Chỉ cập nhật máy đã là của tôi, không tự bật cho người khác dùng chung trình duyệt.
 */
export async function syncThisDevice() {
  if (!pushSupported() || Notification.permission !== "granted" || sessionStorage.getItem(SYNCED)) return;
  sessionStorage.setItem(SYNCED, "1");
  const subscription = await currentSubscription();
  if (subscription) await saveDevice({ ...payloadOf(subscription), refresh: true });
}

/** SHA-256 của địa chỉ đăng ký — để nhận ra máy này trong danh sách máy đã bật */
export async function endpointHash(endpoint: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
