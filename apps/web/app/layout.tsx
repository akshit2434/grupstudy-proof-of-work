import type { Metadata } from "next";
import { ConvexClientProvider } from "./convex-client-provider";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://example.com"),
  title: "grupstudy",
  description: "Guest-first shared focus rooms with presence, timers, notes, and a tiny desktop companion.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "grupstudy",
    description: "Guest-first shared focus rooms with presence, timers, notes, and a tiny desktop companion.",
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
