"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { createSupabaseBrowserClient } from "@/client/shared/api/supabase-browser";

export function LogoutButton() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [hasError, setHasError] = useState(false);

  async function handleLogout() {
    setIsPending(true);
    setHasError(false);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signOut({ scope: "local" });

      if (error) {
        setHasError(true);
        setIsPending(false);
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch {
      setHasError(true);
      setIsPending(false);
    }
  }

  return (
    <button
      className="secondary-button"
      type="button"
      disabled={isPending}
      onClick={handleLogout}
      title={hasError ? "Не вдалося вийти. Спробуйте ще раз." : undefined}
    >
      {isPending ? "Виходимо…" : hasError ? "Повторити вихід" : "Вийти"}
    </button>
  );
}
