import { inviteBoardMemberController } from "@/server/modules/boards/boards.controller";

type InviteRouteContext = Readonly<{
  params: Promise<{ boardId: string }>;
}>;

export async function POST(request: Request, context: InviteRouteContext) {
  const { boardId } = await context.params;
  return inviteBoardMemberController(request, boardId);
}
