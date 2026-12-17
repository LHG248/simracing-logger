import type { Metadata } from "next";
import { Titillium_Web } from "next/font/google";
import { StoreProvider } from "@/components/store-provider";
import { SiteNav } from "@/components/site-nav";
import "./globals.css";

const main = Titillium_Web({ variable: "--font-main", subsets: ["latin"], weight: ["400", "600", "700", "900"] });

export const metadata: Metadata = {
  title: { default: "Sim-Racing Manager", template: "%s · Sim-Racing Manager" },
  description: "Track your racing game career: wins, poles, grand slams, championships and milestones.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={main.variable}>
      <body>
        <StoreProvider>
          <SiteNav />
          {children}
        </StoreProvider>
      </body>
    </html>
  );
}
