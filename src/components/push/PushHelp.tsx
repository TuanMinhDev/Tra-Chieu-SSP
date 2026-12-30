import { List, Text } from "@mantine/core";
import type { PushDeviceKind } from "@/lib/push";

/** iPhone / iPad mở bằng Safari: phải thêm app vào màn hình chính trước thì mới nhận được thông báo */
export function InstallOnIos() {
  return (
    <div>
      <Text size="sm">iPhone chỉ báo được khi app nằm trên màn hình chính. Làm một lần là xong:</Text>
      <List type="ordered" size="sm" mt="xs" spacing={4}>
        <List.Item>
          Mở trang này bằng <b>Safari</b>, bấm nút <b>Chia sẻ</b>
        </List.Item>
        <List.Item>
          Chọn <b>Thêm vào MH chính</b> → <b>Thêm</b>
        </List.Item>
        <List.Item>
          Mở <b>Trà Chiều</b> từ biểu tượng mới, đăng nhập
        </List.Item>
        <List.Item>
          Vào lại trang này, bấm <b>Bật thông báo</b> → <b>Cho phép</b>
        </List.Item>
      </List>
      <Text size="xs" c="dimmed" mt="xs">
        Cần iOS 16.4 trở lên.
      </Text>
    </div>
  );
}

/** Đã chặn thông báo: trình duyệt không cho hỏi lại, phải bật trong cài đặt của máy */
export function UnblockHelp({ kind }: { kind: PushDeviceKind }) {
  const steps =
    kind === "iphone" || kind === "ipad"
      ? "Mở Cài đặt của máy → Thông báo → Trà Chiều → bật Cho phép thông báo."
      : "Bấm biểu tượng cạnh thanh địa chỉ → Quyền → Thông báo → Cho phép, rồi tải lại trang.";
  return (
    <Text size="sm">
      Bạn đã chặn thông báo trên máy này. {steps}
    </Text>
  );
}
