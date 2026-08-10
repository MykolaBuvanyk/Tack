export const noteKeys = {
  all: ["notes"] as const,
  board: (boardId: string) => [...noteKeys.all, "board", boardId] as const,
};
