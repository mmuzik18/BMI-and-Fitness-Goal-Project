"use client";

// Wraps every page in the Amplify login screen. Once the user is signed in
// it shows the navbar, the page, and the footer.
import { Authenticator } from "@aws-amplify/ui-react";
import "@aws-amplify/ui-react/styles.css";
import "@/lib/client";
import Navbar from "./Navbar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Authenticator>
      {({ signOut, user }) => (
        <>
          <Navbar email={user?.signInDetails?.loginId} onSignOut={signOut} />
          <main className="container">{children}</main>
          <footer className="footer">
            <p>BMI &amp; Fitness Goal Tracker &copy; 2025 Matthew Muzik &amp; Ryan Kirksey</p>
          </footer>
        </>
      )}
    </Authenticator>
  );
}
