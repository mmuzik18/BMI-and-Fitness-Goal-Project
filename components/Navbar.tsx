"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavbarProps = {
  email?: string;
  onSignOut?: () => void;
};

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/weight", label: "Weight Log" },
  { href: "/goals", label: "Goals" },
  { href: "/workouts", label: "Workouts" },
  { href: "/streak", label: "Streak" },
  { href: "/profile", label: "Profile" },
];

export default function Navbar({ email, onSignOut }: NavbarProps) {
  const pathname = usePathname();

  return (
    <nav className="navbar">
      <div className="nav-inner">
        <Link href="/" className="logo">
          FitTrack
        </Link>

        <ul className="nav-links">
          {links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className={pathname === link.href ? "active" : ""}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="nav-user">
          <span className="nav-email">{email}</span>
          <button className="btn btn-small btn-outline" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </div>
    </nav>
  );
}
