import type { Metadata, Viewport } from "next";
import ViewTransitions from "@/components/ViewTransitions";
import "./globals.css";

const SITE_NAME = "Arc ©'26";
const DEFAULT_DESCRIPTION =
  "Arc: a multi-disciplinary designer and Awwwards Juror with over 7 years of experience crafting digital products for agencies, studios and startups.";
const OG_ALT =
  "The Arc site on an old white CRT monitor: the home page's VHS tapes, RemyShoots in the middle.";

export const metadata: Metadata = {
  metadataBase: new URL("http://localhost:3000"),
  title: {
    default: SITE_NAME,
    template: `%s — ${SITE_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { url: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { url: "/icon1.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    siteName: SITE_NAME,
    type: "website",
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: OG_ALT,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: OG_ALT,
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const FONT_VARIABLES_CLASS =
  "neuemontreal_705b3d90-module__U6r8ya__variable mono_1ff2e079-module__Y1-KXq__variable display_877b2927-module__pMBHAq__variable bit_76cc551e-module__fPAsiq__variable";

const BW_BOOT_SCRIPT =
  'try{if(localStorage.getItem("bw")==="1")document.documentElement.classList.add("bw")}catch(e){}';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          href="/fonts/NeueBit-Bold.woff2"
          as="font"
          type="font/woff2"
          crossOrigin=""
        />
        <link
          rel="preload"
          href="/fonts/PPNeueMontrealMono-Medium.woff2"
          as="font"
          type="font/woff2"
          crossOrigin=""
        />
        <link
          rel="preload"
          as="image"
          href="/brand/tv-glass-960.avif"
          type="image/avif"
          media="(max-width: 700px)"
          fetchPriority="high"
        />
        <link
          rel="preload"
          as="image"
          href="/brand/tv-glass-1280.webp"
          media="(min-width: 701px) and (max-width: 1024px)"
          fetchPriority="high"
        />
        <link
          rel="preload"
          as="image"
          href="/brand/tv-glass.webp"
          media="(min-width: 1025px)"
          fetchPriority="high"
        />
        <link rel="preload" as="image" href="/brand/logo-rule.svg" />
      </head>
      <body className={FONT_VARIABLES_CLASS}>
        <script dangerouslySetInnerHTML={{ __html: BW_BOOT_SCRIPT }} />
        <ViewTransitions />
        {children}
      </body>
    </html>
  );
}
