import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { PwaRegister } from "@/components/ui/PwaRegister";
import "./globals.css";

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Costumizer",
  description: "Plan it, build it, wear it — a whimsical cosplay planner.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Costumizer",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ff8fc7" },
    { media: "(prefers-color-scheme: dark)", color: "#17102c" },
  ],
};

const THEME_INIT = `try{var t=localStorage.getItem('costumizer.theme');if(t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme:dark)').matches))document.documentElement.setAttribute('data-theme','dark')}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fredoka.variable} ${nunito.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
