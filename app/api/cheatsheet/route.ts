import { NextRequest } from 'next/server';
import { streamChat } from '@/lib/llm';
import { buildCheatSheetMessages } from '@/lib/prompts';
import type { CheatSheetRequest } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let body: CheatSheetRequest;
  try {
    body = (await req.json()) as CheatSheetRequest;
  } catch {
    return new Response('Invalid JSON body.', { status: 400 });
  }
  if (!body.topic?.trim()) return new Response('A topic is required.', { status: 400 });

  const modules = Array.isArray(body.modules) ? body.modules : [];

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        await streamChat(
          buildCheatSheetMessages(body.topic, body.level, modules),
          (text) => controller.enqueue(encoder.encode(text)),
          { maxTokens: 2200, temperature: 0.4 },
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
