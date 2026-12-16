import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // On some Windows setups Next's dev "static paths" child process fails to
    // start (exit 0xC0000142), crashing every dynamic route. Worker threads
    // run in-process and avoid spawning a separate Node process.
    workerThreads: true,
  },
};

export default nextConfig;
