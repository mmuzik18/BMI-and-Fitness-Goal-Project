import type { Metadata } from "next";
import localFont from "next/font/local";
import "./app.css";
import AppShell from "@/components/AppShell";

// Barlow for the interface, the condensed cut for numbers (weights, BMI, streaks).
// The font files live in app/fonts so nothing is downloaded from Google when the
// dev server starts (that used to slow startup down).
const barlow = localFont({
  src: [
    { path: "./fonts/barlow-400-latin.woff2", weight: "400" },
    { path: "./fonts/barlow-500-latin.woff2", weight: "500" },
    { path: "./fonts/barlow-600-latin.woff2", weight: "600" },
    { path: "./fonts/barlow-700-latin.woff2", weight: "700" },
  ],
  variable: "--font-barlow",
  display: "swap",
});
const barlowCondensed = localFont({
  src: [
    { path: "./fonts/barlow-condensed-500-latin.woff2", weight: "500" },
    { path: "./fonts/barlow-condensed-600-latin.woff2", weight: "600" },
  ],
  variable: "--font-barlow-condensed",
  display: "swap",
});

export const metadata: Metadata = {
  title: "FitTrack · BMI & Fitness Goal Tracker",
  description: "Track your weight, goals, and workouts",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${barlow.variable} ${barlowCondensed.variable}`}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
