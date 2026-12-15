"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavbarProps = {
  email?: string;
  onSignOut?: () => void;
};

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/weight", label: "Weight" },
  { href: "/goals", label: "Goal" },
  { href: "/workouts", label: "Workouts" },
  { href: "/streak", label: "Streak" },
  { href: "/profile", label: "Profile" },
];

export default function Navbar({ email, onSignOut }: NavbarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // close the phone menu after picking a page
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Escape closes the phone menu too
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="navbar">
      <div className="nav-inner">
        <Link href="/" className="logo">
          Fit<span>Track</span>
        </Link>

        <button
          type="button"
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen(!open)}
        >
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
            {open ? (
              <path d="M5 5l12 12M17 5L5 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            ) : (
              <path d="M3 6h16M3 11h16M3 16h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            )}
          </svg>
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        </button>

        <nav id="main-nav" className={"nav-menu" + (open ? " open" : "")} aria-label="Main">
          <ul className="nav-links">
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} aria-current={pathname === link.href ? "page" : undefined} onClick={() => setOpen(false)}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="nav-user">
            <span className="nav-email" title={email}>
              {email}
            </span>
            {onSignOut && (
              <button className="btn btn-small btn-on-dark" onClick={onSignOut}>
                Sign out
              </button>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
