import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/server/prisma";
import { notify } from "@/server/services/notifications";
import { setPushTransport } from "@/server/services/push/send";
import { adminClient, Client, db, mainRoom, registerUser, type NewUser } from "./support/client";

// Test gửi chạy thẳng code server với chỗ gửi giả, nên không cần khoá thật của app đang chạy
vi.mock("@/server/services/push/vapid", () => ({
  vapidKeys: async () => ({ publicKey: "public", privateKey: "private" }),
  vapidSubject: () => "mailto:test@example.com",
}));

type Sent = { endpoint: string; title: string; body: string; url: string };
let sent: Sent[] = [];
const failing = new Map<string, number>();
const device = (label = "iPhone") => ({ endpoint: `https://web.push.apple.com/${randomUUID()}`, keys: { p256dh: "p", auth: "a" }, label });
const to = (endpoint: string) => sent.filter((s) => s.endpoint === endpoint);

let a: NewUser;
let b: NewUser;
beforeAll(async () => {
  const room = await mainRoom(await adminClient());
  a = await registerUser("Push A", { roomCode: room.joinCode });
  b = await registerUser("Push B", { roomCode: room.joinCode });
  setPushTransport(async (d, payload) => {
    const status = failing.get(d.endpoint);
    if (status) throw Object.assign(new Error("lỗi giả"), { statusCode: status });
    sent.push({ endpoint: d.endpoint, ...JSON.parse(payload) });
  });
});
beforeEach(async () => {
  sent = [];
  failing.clear();
  await db.pushDevice.deleteMany({ where: { userId: { in: [a.id, b.id] } } });
});
afterAll(() => setPushTransport(null));

describe("UC45 Bật thông báo trên máy", () => {
  it("TC45.1 bật, bật lại không thêm dòng, tắt", async () => {
    const phone = device();
    const first = await a.client.post("/push/devices", phone);
    expect(first.status).toBe(200);
    expect(first.data.publicKey).toMatch(/^[\w-]{80,}$/);
    await a.client.post("/push/devices", { ...phone, keys: { p256dh: "p2", auth: "a2" } });
    const { devices } = (await a.client.get("/push")).data;
    expect(devices).toHaveLength(1);
    expect(devices[0].label).toBe("iPhone");
    expect(JSON.stringify(devices)).not.toContain(phone.endpoint);
    expect((await a.client.request("DELETE", "/push/devices", { endpoint: phone.endpoint })).status).toBe(200);
    expect((await a.client.get("/push")).data.devices).toHaveLength(0);
  });

  it("TC45.2 máy dùng chung: người sau bật thì máy thuộc người sau; tự đồng bộ thì không chuyển", async () => {
    const phone = device();
    await a.client.post("/push/devices", phone);
    await b.client.post("/push/devices", { ...phone, refresh: true });
    expect((await b.client.get("/push")).data.devices).toHaveLength(0);
    await b.client.post("/push/devices", phone);
    expect((await a.client.get("/push")).data.devices).toHaveLength(0);
    expect((await b.client.get("/push")).data.devices).toHaveLength(1);
  });

  it("TC45.3 chặn người chưa đăng nhập, địa chỉ lạ, máy của người khác, gửi thử khi chưa bật", async () => {
    expect((await new Client().get("/push")).status).toBe(401);
    expect((await new Client().post("/push/devices", device())).status).toBe(401);
    expect((await a.client.post("/push/devices", { ...device(), endpoint: "https://127.0.0.1/x" })).status).toBe(400);
    const mine = (await a.client.post("/push/devices", device())).data.devices[0];
    expect((await b.client.del(`/push/devices/${mine.id}`)).status).toBe(404);
    expect((await b.client.post("/push/test")).status).toBe(400);
    expect((await a.client.del(`/push/devices/${mine.id}`)).status).toBe(200);
  });
});

describe("UC46 Đẩy thông báo ra máy", () => {
  it("TC46.1 gửi tới mọi máy của người nhận, không gửi người khác; mở đúng trang", async () => {
    const [phone, laptop, other] = [device(), device("Máy tính"), device()];
    await a.client.post("/push/devices", phone);
    await a.client.post("/push/devices", laptop);
    await b.client.post("/push/devices", other);
    await prisma.$transaction((tx) => notify(tx, [a.id], null, "Tới lượt bạn bốc thăm", "/draw"));
    await vi.waitFor(() => expect(sent).toHaveLength(2), 8_000);
    expect(to(phone.endpoint)[0]).toMatchObject({ title: "Trà Chiều SSP", body: "Tới lượt bạn bốc thăm", url: "/draw" });
    expect(to(laptop.endpoint)).toHaveLength(1);
    expect(to(other.endpoint)).toHaveLength(0);
  });

  it("TC46.2 nghiệp vụ bị huỷ giữa chừng thì không gửi; máy đã gỡ app thì tự bỏ, lỗi tạm thời thì giữ", async () => {
    const [phone, gone, busy] = [device(), device(), device()];
    for (const d of [phone, gone, busy]) await a.client.post("/push/devices", d);
    failing.set(gone.endpoint, 410).set(busy.endpoint, 503);
    await prisma
      .$transaction(async (tx) => {
        await notify(tx, [a.id], null, "Không được gửi");
        throw new Error("huỷ");
      })
      .catch(() => undefined);
    await notify(prisma, [a.id], null, "Được gửi");
    await vi.waitFor(async () => expect(await db.pushDevice.count({ where: { userId: a.id } })).toBe(2), 8_000);
    expect(sent.map((s) => s.body)).toEqual(["Được gửi"]);
    expect(sent[0].url).toBe("/notifications");
  });

  it("TC46.3 tài khoản bị khoá thì không gửi", async () => {
    await b.client.post("/push/devices", device());
    await db.user.update({ where: { id: b.id }, data: { active: false } });
    await notify(prisma, [a.id, b.id], null, "Thử khoá");
    await new Promise((r) => setTimeout(r, 4_000));
    await db.user.update({ where: { id: b.id }, data: { active: true } });
    expect(sent).toHaveLength(0);
  });
});
