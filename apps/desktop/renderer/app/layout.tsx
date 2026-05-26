import type { Metadata } from "next";
import { ConvexClientProvider } from "./convex-client-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "grupstudy desktop",
  description: "A desktop-first study room workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="desktop-shell">
        <ConvexClientProvider>{children}</ConvexClientProvider>
      </body>
    </html>
  );
}
