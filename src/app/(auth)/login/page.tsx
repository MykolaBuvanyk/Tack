import type { Metadata } from "next";

import { LoginPage } from "@/client/modules/auth-page/ui/login-page";

export const metadata: Metadata = {
  title: "Вхід — Tack",
};

type LoginRouteProps = Readonly<{
  searchParams: Promise<{ error?: string }>;
}>;

export default async function LoginRoute({ searchParams }: LoginRouteProps) {
  const { error } = await searchParams;

  return <LoginPage hasCallbackError={error === "auth_callback"} />;
}
