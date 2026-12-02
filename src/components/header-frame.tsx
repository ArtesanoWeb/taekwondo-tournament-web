"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { LOGIN_PATH } from "@/lib/auth";
import { hidesHeaderOnPhone } from "@/lib/phone-screens";

import { LogoutButton } from "./logout-button";
import {
  headerActionsClass,
  headerClass,
  headerRowClass,
  themeToggleClass,
} from "./header-classes";
import { ThemeToggle } from "./theme-toggle";

const logoutIcon = (
  <svg
    aria-hidden
    width={20}
    height={20}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m16 17 5-5-5-5M21 12H9" />
  </svg>
);

const rulesIcon = (
  <svg
    aria-hidden
    width={20}
    height={20}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6.5A2.5 2.5 0 0 0 4 20.5 2.5 2.5 0 0 0 6.5 23H19v-5" />
    <path d="M8 7h7M8 11h5" />
  </svg>
);

/**
 * The site header as it depends on the route: hidden on phones on full-screen views (see
 * `phone-screens`), with the theme toggle everywhere, the way to the rules on the public site, and a
 * logout button on the admin's screens, on phones only (on larger screens the admin menu has it).
 */
const inAdmin = (pathname: string) =>
  pathname.startsWith("/admin") && !pathname.startsWith(LOGIN_PATH);

export function HeaderFrame({ brand }: { brand: ReactNode }) {
  const pathname = usePathname();
  const hidden = hidesHeaderOnPhone(pathname);
  return (
    <header
      className={`${headerClass} print:hidden ${hidden ? "max-sm:hidden" : ""}`}
    >
      <div className={headerRowClass}>
        {brand}
        <div className={headerActionsClass}>
          {!pathname.startsWith("/admin") && (
            <Link
              href="/reglamento"
              aria-label="Reglamento"
              title="Reglamento"
              className={themeToggleClass}
            >
              {rulesIcon}
            </Link>
          )}
          <ThemeToggle className={themeToggleClass} />
          {inAdmin(pathname) && (
            <LogoutButton className="flex size-10 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white active:bg-zinc-700 sm:hidden dark:bg-zinc-100 dark:text-zinc-900 dark:active:bg-zinc-300">
              {logoutIcon}
            </LogoutButton>
          )}
        </div>
      </div>
    </header>
  );
}
