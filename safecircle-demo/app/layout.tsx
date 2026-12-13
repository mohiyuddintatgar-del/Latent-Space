import "@fontsource-variable/inter";
import "leaflet/dist/leaflet.css";
import "./globals.css";
export const metadata = {
  title: "SafeCircle • Personal safety demo",
  description: "HackIgnite 1.0 · PS04 · Simulated safety coordination",
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B1220",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

