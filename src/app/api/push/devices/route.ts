import { ok, readJson, route } from "@/server/http";
import { forgetPushDevice, savePushDevice } from "@/server/services/push/devices";
import { pushDeviceSchema, pushEndpointSchema } from "@/server/validators/push";
import { requireSession, requireUser } from "@/server/session";

/** Bật thông báo trên máy này */
export const POST = route(async (req) => {
  const user = await requireUser();
  return ok(await savePushDevice(user.id, await readJson(req, pushDeviceSchema)));
});

/** Tắt trên máy này (cũng gọi lúc đăng xuất, kể cả khi còn phải đổi mật khẩu) */
export const DELETE = route(async (req) => {
  const user = await requireSession();
  await forgetPushDevice(user.id, (await readJson(req, pushEndpointSchema)).endpoint);
  return ok(null);
});
