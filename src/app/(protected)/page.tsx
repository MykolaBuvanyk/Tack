import { BoardsPage } from "@/client/modules/boards-page/ui/boards-page";
import { requireUser } from "@/server/auth/require-user";

export default async function BoardsRoute() {
  const user = await requireUser();
  return <BoardsPage currentUserId={user.id} />;
}
