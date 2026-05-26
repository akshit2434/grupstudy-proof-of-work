import type { Metadata } from "next";
import { ConvexClientProvider } from "./convex-client-provider";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://example.com"),
  title: "grupstudy",
  description: "Guest-first shared focus room with ambient presence, timers, notes, desktop companion pet, and a demo sprite pipeline.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "grupstudy",
    description: "Guest-first shared focus room with ambient presence, timers, notes, desktop companion pet, and a demo sprite pipeline.",
    url: "/",
    siteName: "grupstudy",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <ConvexClientProvider>{children}</ConvexClientProvider>
      </body>
    </html>
  );
}
