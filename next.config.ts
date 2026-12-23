import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 아바타 업로드 상한 2MB(서버에서 검사) — 서버 액션 기본 본문 한도 1MB보다 커야 도달한다.
  experimental: { serverActions: { bodySizeLimit: '3mb' } },
};

export default nextConfig;
