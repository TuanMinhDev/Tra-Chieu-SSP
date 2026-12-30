import { ok, route } from "@/server/http";
import { pushStatus } from "@/server/services/push/devices";
import { requireUser } from "@/server/session";

/** Khoá công khai + các máy tôi đã bật thông báo */
export const GET = route(async () => ok(await pushStatus((await requireUser()).id)));
