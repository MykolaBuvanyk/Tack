import { apiErrorResponseSchema } from "@/contracts/common.schema";

export async function getApiErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const result = apiErrorResponseSchema.safeParse(await response.json());
    return result.success ? result.data.error.message : fallback;
  } catch {
    return fallback;
  }
}
