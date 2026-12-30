"use client";

import { ActionIcon, Button, Card, Group, Stack, Text } from "@mantine/core";
import { IconBell, IconBellRinging, IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useDisablePush, useEnablePush, useGetPush, useRemovePushDevice, useTestPush, useThisDevice } from "@/client/push/push.api";
import { formatDateTime } from "@/lib/date";
import { InstallOnIos, UnblockHelp } from "./PushHelp";

/** Thẻ bật thông báo ra màn hình điện thoại (kể cả khi đã tắt app) ở đầu trang Thông báo */
export function PushCard() {
  const status = useGetPush().data;
  const { here, reload } = useThisDevice();
  const enable = useEnablePush(status?.publicKey, reload);
  const disable = useDisablePush(reload);
  const test = useTestPush();
  const remove = useRemovePushDevice();
  if (!here || !status) return null;

  const isOn = here.hash !== null && status.devices.some((d) => d.endpointHash === here.hash);
  const others = status.devices.filter((d) => d.endpointHash !== here.hash);
  const isIos = here.kind === "iphone" || here.kind === "ipad";

  let content: ReactNode;
  if (here.inApp) {
    content = (
      <Text size="sm">
        Bạn đang mở trong {here.inApp} nên chưa bật được. Bấm <b>⋯</b> ở góc màn hình → <b>Mở bằng trình duyệt</b>.
      </Text>
    );
  } else if (isIos && !here.standalone) content = <InstallOnIos />;
  else if (!here.supported) content = <Text size="sm">Trình duyệt này chưa nhận được thông báo. {isIos ? "Cần iOS 16.4 trở lên." : "Bạn mở app bằng Chrome nhé."}</Text>;
  else if (here.permission === "denied") content = <UnblockHelp kind={here.kind} />;
  else if (isOn) {
    content = (
      <Group gap="xs">
        <Button size="sm" variant="light" loading={test.isPending} onClick={() => test.mutate()}>
          Gửi thử
        </Button>
        <Button size="sm" variant="subtle" color="gray" loading={disable.isPending} onClick={() => disable.mutate()}>
          Tắt trên máy này
        </Button>
      </Group>
    );
  } else {
    content = (
      <Button leftSection={<IconBell size={18} />} loading={enable.isPending} onClick={() => enable.mutate()}>
        Bật thông báo
      </Button>
    );
  }

  return (
    <Card padding="md">
      <Stack gap="sm">
        <Group gap="sm" wrap="nowrap" align="flex-start">
          <IconBellRinging size={22} color="var(--mantine-color-brand-6)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <Text fw={700}>{isOn ? "Máy này đang nhận thông báo" : "Báo ra màn hình điện thoại"}</Text>
            <Text size="sm" c="dimmed">
              Có hoá đơn mới, ai trả tiền hay nhắc bạn là máy báo ngay, kể cả khi đã tắt app.
            </Text>
          </div>
        </Group>
        {content}
        {others.length > 0 && (
          <Stack gap={4}>
            <Text size="xs" c="dimmed">
              Máy khác đã bật
            </Text>
            {others.map((d) => (
              <Group key={d.id} justify="space-between" wrap="nowrap">
                <Text size="sm">
                  {d.label}{" "}
                  <Text span size="xs" c="dimmed">
                    · bật {formatDateTime(d.createdAt)}
                  </Text>
                </Text>
                <ActionIcon variant="subtle" color="gray" aria-label={`Bỏ ${d.label}`} loading={remove.isPending && remove.variables === d.id} onClick={() => remove.mutate(d.id)}>
                  <IconX size={16} />
                </ActionIcon>
              </Group>
            ))}
          </Stack>
        )}
      </Stack>
    </Card>
  );
}
