import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Keep eSpeak NG WASM package as a native Node.js require — not bundled by webpack
  serverExternalPackages: ['@echogarden/espeak-ng-emscripten'],
};

export default nextConfig;
