export function getBoardMemberTopic(boardId: string, userId: string) {
  return `board:${boardId}:member:${userId}`;
}
