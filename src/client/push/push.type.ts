import type { pushStatus, sendTestPush } from "@/server/services/push/devices";

export type IPushStatus = Awaited<ReturnType<typeof pushStatus>>;
export type IPushDevice = IPushStatus["devices"][number];
export type IPushTest = Awaited<ReturnType<typeof sendTestPush>>;
export type PushDevicePayload = { endpoint: string; keys: { p256dh: string; auth: string }; label: string; refresh?: boolean };
