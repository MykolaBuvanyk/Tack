import { useMutation } from "@tanstack/react-query";

import { getApiErrorMessage } from "@/client/shared/api/api-error";
import type { InviteBoardMemberInput } from "@/contracts/board.schema";

async function inviteMemberRequest(
  boardId: string,
  input: InviteBoardMemberInput,
) {
  const response = await fetch(`/api/boards/${boardId}/invite`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не вдалося запросити користувача."),
    );
  }
}

export function useInviteMember(boardId: string) {
  return useMutation({
    mutationFn: (input: InviteBoardMemberInput) =>
      inviteMemberRequest(boardId, input),
  });
}
