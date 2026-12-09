import type { MetadataRoute } from "next";

// Lets people add FNRate to their home screen and open it like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FNRate",
    short_name: "FNRate",
    description: "Rate your teammates after the game: toxicity, teamwork, comms and skill.",
    start_url: "/",
    display: "standalone",
    background_color: "#0c0e1a",
    theme_color: "#0c0e1a",
    orientation: "portrait",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
