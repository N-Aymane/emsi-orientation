import { FinanceSubmission, evaluateFinance } from '@/lib/games/finance';
import { body, guard, failure } from '@/lib/http';
export async function POST(req: Request) {
  try {
    await guard(req, 30);
    return Response.json(evaluateFinance(await body(req, FinanceSubmission, 8000)));
  } catch (error) {
    return failure(error);
  }
}
