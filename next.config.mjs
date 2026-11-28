/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Camera is reached only from the server. No user-supplied hosts are proxied.
  images: { unoptimized: true },
  experimental: {
    serverActions: { bodySizeLimit: "1mb" }
  }
};

export default nextConfig;
