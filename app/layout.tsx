import type { Metadata } from "next";
import "./app.css";
import AppShell from "@/components/AppShell";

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
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
