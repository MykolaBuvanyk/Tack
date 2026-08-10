import type { ReactNode } from "react";
import Link from "next/link";

import { LogoutButton } from "@/client/features/auth/logout-button";
import { requireUser } from "@/server/auth/require-user";

type ProtectedLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default async function ProtectedLayout({
  children,
}: ProtectedLayoutProps) {
  const user = await requireUser();

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link className="app-header__brand" href="/">
          Tack
        </Link>
        <div className="app-header__account">
          <span title={user.email}>{user.name}</span>
          <LogoutButton />
        </div>
      </header>
      {children}
    </div>
  );
}
