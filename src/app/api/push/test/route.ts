import { ok, route } from "@/server/http";
import { sendTestPush } from "@/server/services/push/devices";
import { requireUser } from "@/server/session";

/** Nút "Gửi thử" */
export const POST = route(async () => ok(await sendTestPush((await requireUser()).id)));
