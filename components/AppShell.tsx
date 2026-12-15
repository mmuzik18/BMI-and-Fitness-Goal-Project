"use client";

// Wraps every page in the Amplify login screen. Once the user is signed in
// it shows the navbar, the page, and the footer.
import { Authenticator } from "@aws-amplify/ui-react";
import "@aws-amplify/ui-react/styles.css";
import "@/lib/client";
import Navbar from "./Navbar";

// Local preview mode, see lib/demo.ts (always false in a production build)
const DEMO = process.env.NODE_ENV === "development" && (process.env.NEXT_PUBLIC_DEMO === "1" || process.env.NEXT_PUBLIC_DEMO === "empty");

// Logo and a one-line pitch above the sign-in form
const loginComponents = {
  Header() {
    return (
      <div className="auth-header">
        <p className="logo logo-dark">
          Fit<span>Track</span>
        </p>
        <p>Log your weight and workouts, and see your progress every time you do.</p>
      </div>
    );
  },
};

function Layout({ email, onSignOut, children }: { email?: string; onSignOut?: () => void; children: React.ReactNode }) {
  return (
    <>
      <Navbar email={email} onSignOut={onSignOut} />
      {DEMO && <div className="demo-banner">Local preview with made-up data. Nothing here is saved.</div>}
      <main className="container">{children}</main>
      <footer className="footer">
        <p>FitTrack · BMI &amp; Fitness Goal Tracker &copy; 2026 Matthew Muzik &amp; Ryan Kirksey</p>
      </footer>
    </>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  if (DEMO) {
    return <Layout email="demo@fittrack.local">{children}</Layout>;
  }

  return (
    <div className="auth-page">
      <Authenticator components={loginComponents}>
        {({ signOut, user }) => (
          <Layout email={user?.signInDetails?.loginId} onSignOut={signOut}>
            {children}
          </Layout>
        )}
      </Authenticator>
    </div>
  );
}
