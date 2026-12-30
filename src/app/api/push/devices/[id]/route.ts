import { ok, parseId, route } from "@/server/http";
import { removePushDevice } from "@/server/services/push/devices";
import { requireUser } from "@/server/session";

/** Bỏ một máy khỏi danh sách */
export const DELETE = route<{ id: string }>(async (_req, { id }) => {
  await removePushDevice((await requireUser()).id, parseId(id));
  return ok(null);
});
