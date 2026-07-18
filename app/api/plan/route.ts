import { NextRequest } from 'next/server';
import { completeJSON } from '@/lib/llm';
import { buildPlanMessages } from '@/lib/prompts';
import type { PlanRequest, StudyPlan } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let body: PlanRequest;
  try {
    body = (await req.json()) as PlanRequest;
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400);
  }

  const topic = (body.topic ?? '').trim();
  if (!topic) return json({ error: 'A topic is required.' }, 400);
  if (topic.length > 200) return json({ error: 'Topic is too long.' }, 400);

  const cleaned: PlanRequest = {
    topic,
    level: (['beginner', 'intermediate', 'advanced'] as const).includes(body.level)
      ? body.level
      : 'beginner',
    hoursPerWeek: clamp(Number(body.hoursPerWeek) || 5, 1, 60),
    weeks: clamp(Math.round(Number(body.weeks) || 4), 1, 52),
    goal: (body.goal ?? '').trim().slice(0, 300) || undefined,
  };

  try {
    const plan = await completeJSON<StudyPlan>(buildPlanMessages(cleaned), { maxTokens: 3000 });
    // normalize a couple of fields so the UI is safe
    plan.topic = plan.topic || cleaned.topic;
    plan.level = cleaned.level;
    plan.weeks = plan.weeks || cleaned.weeks;
    plan.modules = Array.isArray(plan.modules) ? plan.modules : [];
    return json(plan);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Failed to generate plan.' }, 500);
  }
}

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
