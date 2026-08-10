import { createBoardController } from "@/server/modules/boards/boards.controller";

export async function POST(request: Request) {
  return createBoardController(request);
}
