import { NextRequest } from 'next/server';
import { streamChat } from '@/lib/llm';
import { buildTutorialMessages } from '@/lib/prompts';
import type { TutorialRequest } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let body: TutorialRequest;
  try {
    body = (await req.json()) as TutorialRequest;
  } catch {
    return new Response('Invalid JSON body.', { status: 400 });
  }
  if (!body.module?.title) return new Response('A module is required.', { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        await streamChat(
          buildTutorialMessages(body.topic, body.level, body.module),
          (text) => controller.enqueue(encoder.encode(text)),
          { maxTokens: 2200, temperature: 0.5 },
        );
      } catch (err) {
        controller.enqueue(
          encoder.encode(`\n\n> Error: ${err instanceof Error ? err.message : 'generation failed'}`),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-cache, no-transform' },
  });
}
