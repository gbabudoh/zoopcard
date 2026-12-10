import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "zoopcard — Social, Safer",
    short_name: "zoopcard",
    description:
      "Create zoops. Build your card-rail. Connect with your community on your terms.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF8F5",
    theme_color: "#E05A3A",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
