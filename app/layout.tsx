import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Barlow, Barlow_Condensed } from "next/font/google";
import "./globals.css";
import TabBar, { TopLinks } from "@/components/TabBar";
import { IconBolt, LogoMark } from "@/components/Icons";
import { createClient } from "@/lib/supabase/server";

// Fonts are bundled with the site (no extra trip to Google, no text jumping while loading).
const body = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--f-body", display: "swap" });
const head = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--f-head", display: "swap" });

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://fn-rate.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "FNRate · Rate your teammates after the game", template: "%s · FNRate" },
  description: "Rate the people you played with after the game: toxicity, teamwork, comms and skill.",
  openGraph: { siteName: "FNRate", type: "website" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "FNRate", statusBarStyle: "black-translucent" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0c0e1a",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: status } = user ? await supabase.rpc("my_rating_status") : { data: null };
  const left = (status as { left_today?: number } | null)?.left_today;
  const initial = (user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || "?").slice(0, 1).toUpperCase();

  return (
    <html lang="en" className={`${body.variable} ${head.variable}`}>
      <body>
        <header className="top">
          <div className="gut">
            <Link href="/" className="logo" aria-label="FNRate home">
              <span className="mark"><LogoMark /></span>
              <span>FN<em>Rate</em></span>
            </Link>
            <TopLinks />
            <div className="acct">
              {user ? (
                <>
                  {left != null && (
                    <Link href="/search" className={`leftpill${left === 0 ? " zero" : ""}`} title="Ratings left today">
                      <IconBolt />{left}<span className="hide-xs">&nbsp;left today</span>
                    </Link>
                  )}
                  <form action="/auth/signout" method="post">
                    <button className="linkbtn" type="submit">Sign out</button>
                  </form>
                  <span className="avatar" aria-hidden="true">{initial}</span>
                </>
              ) : (
                <Link href="/login" className="btn sm">Sign in</Link>
              )}
            </div>
          </div>
        </header>
        <main className="gut">{children}</main>
        <footer>
          <div className="gut">
            <span>Scores are opinions from other players. Report anything hateful and it gets hidden.</span>
            <span>FNRate is a fan project, not affiliated with or endorsed by Epic Games.</span>
          </div>
        </footer>
        <TabBar />
      </body>
    </html>
  );
}
