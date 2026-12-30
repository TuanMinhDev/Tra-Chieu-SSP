import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Mở bằng điện thoại khi chạy dev: trong mạng LAN (http://<IP máy Mac>:3000)
  // hoặc qua link ngrok (`npm run dev:ngrok`)
  allowedDevOrigins: [
    "192.168.*.*",
    "10.*.*.*",
    "172.*.*.*",
    "*.ngrok-free.app",
    "*.ngrok-free.dev",
    "*.ngrok.app",
    "*.ngrok.dev",
    "*.ngrok.io",
    ...(process.env.NGROK_DOMAIN?.trim() ? [process.env.NGROK_DOMAIN.trim()] : []),
  ],
  // Service worker thông báo đẩy: luôn hỏi bản mới, sửa sw.js là máy người dùng nhận ngay
  headers: async () => [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, max-age=0" }] }],
  experimental: {
    optimizePackageImports: ["@mantine/core", "@mantine/hooks", "@tabler/icons-react"],
  },
};

export default nextConfig;
