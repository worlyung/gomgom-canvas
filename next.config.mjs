/** @type {import('next').NextConfig} */
import { withBotId } from "botid/next/config";

const nextConfig = {
  devIndicators: false,
  // pdf-parse는 내부 pdf.js 워커를 런타임에 찾으므로 번들 제외
  serverExternalPackages: ["pdf-parse", "@huggingface/transformers", "onnxruntime-node"],
  webpack: (config, {isServer, webpack}) => {
    if (!isServer) {
      // Browser exports only use embedded data URLs and Blob output.
      config.plugins.push(new webpack.IgnorePlugin({
        resourceRegExp: /^node:(fs|https)$/,
        contextRegExp: /[\\/]pptxgenjs[\\/]dist$/,
      }));
    }
    // Ignore canvas module which is required by Konva in Node environments
    config.resolve.alias.canvas = false;
    config.resolve.alias.encoding = false;

    return config;
  },
  images: {
    domains: ["fal.ai", "storage.googleapis.com"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "fal.media",
      },
      {
        protocol: "https",
        hostname: "v3.fal.media",
      },
    ],
  },
};

export default withBotId(nextConfig);
