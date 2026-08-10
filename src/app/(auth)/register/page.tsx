import type { Metadata } from "next";

import { RegisterPage } from "@/client/modules/auth-page/ui/register-page";

export const metadata: Metadata = {
  title: "Реєстрація — Tack",
};

export default function RegisterRoute() {
  return <RegisterPage />;
}
