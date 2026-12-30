import { describe, expect, it } from "vitest";
import { describeDevice, isPushEndpoint } from "@/lib/push";

describe("Địa chỉ nhận thông báo đẩy", () => {
  it("nhận địa chỉ https của Google, Apple, Mozilla, Microsoft", () => {
    for (const url of [
      "https://fcm.googleapis.com/fcm/send/abc",
      "https://web.push.apple.com/QAbc",
      "https://updates.push.services.mozilla.com/wpush/v2/x",
      "https://wns2-sg2p.notify.windows.com/w/?token=x",
    ])
      expect(isPushEndpoint(url), url).toBe(true);
  });
  it("từ chối http, địa chỉ nội bộ, cổng lạ và tên miền giả giống thật", () => {
    for (const url of [
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://127.0.0.1/x",
      "https://fcm.googleapis.com:8443/x",
      "https://fcm.googleapis.com.evil.example/x",
      "https://evilpush.apple.com.example/x",
      "https://user@localhost/x",
      "không phải link",
    ])
      expect(isPushEndpoint(url), url).toBe(false);
  });
});

describe("Nhận ra máy đang dùng", () => {
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1";
  const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15";
  it("iPhone, iPad (tự xưng là Mac), Android, máy tính", () => {
    expect(describeDevice(IPHONE, 5)).toEqual({ kind: "iphone", label: "iPhone", inApp: null });
    expect(describeDevice(MAC, 5).kind).toBe("ipad");
    expect(describeDevice(MAC, 0)).toMatchObject({ kind: "computer", label: "Máy tính" });
    expect(describeDevice("Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/143.0 Mobile Safari/537.36", 5).kind).toBe("android");
  });
  it("đang mở trong Zalo, Facebook", () => {
    expect(describeDevice(`${IPHONE} Zalo iOS/600`, 5).inApp).toBe("Zalo");
    expect(describeDevice(`${IPHONE} [FBAN/FBIOS;FBAV/500]`, 5).inApp).toBe("Facebook");
  });
});
