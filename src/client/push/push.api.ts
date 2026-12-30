import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, showError, showSuccess, type ApiError, type ApiResponse } from "../api";
import { currentSubscription, enableThisDevice, endpointHash, forgetThisDevice, thisDevice } from "./browser";
import type { IPushStatus, IPushTest } from "./push.type";

export const GET_PUSH = "push";

const pushUri = {
  status: "/push",
  test: "/push/test",
  device: (id: number) => `/push/devices/${id}`,
};

export const pushApis = {
  status: () => api.get<ApiResponse<IPushStatus>>(pushUri.status),
  test: () => api.post<ApiResponse<IPushTest>>(pushUri.test),
  removeDevice: (id: number) => api.delete<ApiResponse<null>>(pushUri.device(id)),
};

// -- Hooks --

export function useGetPush() {
  return useQuery({ queryKey: [GET_PUSH], queryFn: pushApis.status, select: (r) => r.data.data });
}

type Here = ReturnType<typeof thisDevice> & { permission: NotificationPermission | null; hash: string | null };

/** Máy đang dùng: loại máy, đã cho phép chưa, đã đăng ký chưa. null = đang đọc */
export function useThisDevice() {
  const [here, setHere] = useState<Here | null>(null);
  const read = async () => {
    const device = thisDevice();
    const subscription = await currentSubscription();
    setHere({ ...device, permission: device.supported ? Notification.permission : null, hash: subscription ? await endpointHash(subscription.endpoint) : null });
  };
  useEffect(() => {
    void read();
  }, []);
  return { here, reload: read };
}

/** Lỗi của trình duyệt (không phải lỗi API) cũng hiện thành lời dễ hiểu */
const showPushError = (error: ApiError) =>
  showError("status" in error ? error : ({ message: "Trình duyệt chưa bật được thông báo, bạn thử lại sau nhé" } as ApiError));

export function useEnablePush(publicKey: string | undefined, onDone: () => Promise<void>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => enableThisDevice(publicKey ?? ""),
    onSuccess: async (allowed) => {
      await Promise.all([qc.invalidateQueries({ queryKey: [GET_PUSH] }), onDone()]);
      if (allowed) showSuccess("Đã bật thông báo trên máy này");
    },
    onError: showPushError,
  });
}

export function useDisablePush(onDone: () => Promise<void>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: forgetThisDevice,
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: [GET_PUSH] }), onDone()]);
      showSuccess("Đã tắt thông báo trên máy này");
    },
    onError: showPushError,
  });
}

export function useTestPush() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: pushApis.test,
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: [GET_PUSH] });
      if (r.data.data.sent) showSuccess("Đã gửi, bạn xem thông báo trên máy nhé");
      else showError({ message: "Chưa gửi được tới máy nào. Bạn tắt rồi bật lại thông báo thử xem" } as ApiError);
    },
    onError: showError,
  });
}

export function useRemovePushDevice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: pushApis.removeDevice,
    onSuccess: () => qc.invalidateQueries({ queryKey: [GET_PUSH] }),
    onError: showError,
  });
}
