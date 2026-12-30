"use client";

import { useEffect } from "react";
import { syncThisDevice } from "@/client/push/browser";

/** Máy đã bật thông báo: đồng bộ đăng ký với máy chủ khi mở app. Không hiện gì trên màn. */
export function PushSync() {
  useEffect(() => {
    void syncThisDevice().catch(() => undefined);
  }, []);
  return null;
}
