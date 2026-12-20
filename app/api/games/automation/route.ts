import { AutomationSubmission, evaluateAutomation } from '@/lib/games/automation';
import { body, guard, failure } from '@/lib/http';
export async function POST(req: Request) {
  try {
    await guard(req, 30);
    return Response.json(evaluateAutomation(await body(req, AutomationSubmission, 8000)));
  } catch (error) {
    return failure(error);
  }
}
