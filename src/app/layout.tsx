import type { Metadata } from "next";
import "@fontsource/jost/400.css";
import "@fontsource/jost/500.css";
import "@fontsource/jost/600.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/500-italic.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "Color Analysis · Sinar Fajar Signature",
  // Made by Inaura Research Labs: carried in page metadata only, never in visible text.
  authors: [{ name: "Inaura Research Labs" }],
  creator: "Inaura Research Labs",
  publisher: "Inaura Research Labs",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
