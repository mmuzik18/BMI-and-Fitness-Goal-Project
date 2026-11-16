import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./app.css";
import AppShell from "@/components/AppShell";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "BMI & Fitness Goal Tracker",
  description: "Track your weight, goals, and workouts",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={poppins.className}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
