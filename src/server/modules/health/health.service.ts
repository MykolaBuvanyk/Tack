import "server-only";

import { createSupabaseAdminClient } from "@/server/supabase/admin-client";

export type HealthResult = Readonly<{
  status: "ok";
  database: "reachable";
}>;

export async function checkHealth(): Promise<HealthResult> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("boards")
    .select("id", { count: "exact", head: true });

  if (error) {
    throw new Error("Database health check failed", { cause: error });
  }

  return {
    status: "ok",
    database: "reachable",
  };
}
