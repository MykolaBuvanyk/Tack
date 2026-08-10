export const boardKeys = {
  all: ["boards"] as const,
  list: (userId: string) => [...boardKeys.all, "list", userId] as const,
};
