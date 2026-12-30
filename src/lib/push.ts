/**
 * Máy chủ nhận thông báo đẩy của các trình duyệt (Chrome/Android, Safari/iPhone, Firefox, Edge).
 * App chỉ gửi tới các địa chỉ này, để không ai đăng ký một địa chỉ nội bộ bắt máy chủ gọi tới.
 */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^([\w-]+\.)*push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^([\w-]+\.)+notify\.windows\.com$/];

export function isPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.port && PUSH_HOSTS.some((host) => host.test(url.hostname));
  } catch {
    return false;
  }
}

/** Trình duyệt nằm trong app khác không bật thông báo được */
const IN_APP: [RegExp, string][] = [
  [/Zalo/i, "Zalo"],
  [/FBAN|FBAV|FB_IAB/i, "Facebook"],
  [/Instagram/i, "Instagram"],
  [/musical_ly|BytedanceWebview|TikTok/i, "TikTok"],
];

export type PushDeviceKind = "iphone" | "ipad" | "android" | "computer";

/** Đoán loại máy từ user agent. iPad mới tự xưng là Mac nên phải xem thêm có cảm ứng không. */
export function describeDevice(ua: string, touchPoints: number): { kind: PushDeviceKind; label: string; inApp: string | null } {
  const kind: PushDeviceKind = /iPhone|iPod/i.test(ua)
    ? "iphone"
    : /iPad/i.test(ua) || (/Macintosh/i.test(ua) && touchPoints > 1)
      ? "ipad"
      : /Android/i.test(ua)
        ? "android"
        : "computer";
  const label = { iphone: "iPhone", ipad: "iPad", android: "Android", computer: "Máy tính" }[kind];
  return { kind, label, inApp: IN_APP.find(([re]) => re.test(ua))?.[1] ?? null };
}
