import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/app";

/** Lets phones and computers install the app: it then opens in its own window, without the browser's bars. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: "Characters and a shared tabletop for fifth-edition fantasy games with your group.",
    id: "/",
    start_url: "/campaigns",
    scope: "/",
    display: "standalone",
    background_color: "#14110f",
    theme_color: "#14110f",
    orientation: "any",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Campaigns", url: "/campaigns", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "My characters", url: "/characters", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
