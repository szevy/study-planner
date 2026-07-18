import type { Turn } from './llm';
import type { PlanRequest, Module, Level } from './types';

const NO_FAKE_LINKS =
  'Do NOT invent specific URLs or claim exact titles of books/courses you are unsure exist. ' +
  'For resources, describe the TYPE (docs, video course, book, practice site, article) and, in "how", ' +
  'give a search query or where to look (e.g. "search: <query>", "the official documentation"). ';

export function buildPlanMessages(req: PlanRequest): Turn[] {
  const totalHours = Math.max(1, Math.round(req.hoursPerWeek * req.weeks));
  const system = [
    'You are an expert curriculum designer. Produce a realistic, well-sequenced self-study plan.',
    NO_FAKE_LINKS,
    'Return ONLY a JSON object (no prose, no markdown) with EXACTLY this shape:',
    `{
  "topic": string,
  "level": "beginner"|"intermediate"|"advanced",
  "overview": string,
  "totalEstimatedHours": number,
  "weeks": number,
  "prerequisites": string[],
  "modules": [
    {
      "title": string,
      "summary": string,
      "estimatedHours": number,
      "objectives": string[],
      "keyConcepts": string[],
      "resources": [{ "name": string, "type": string, "how": string }],
      "practice": string[]
    }
  ],
  "milestones": string[]
}`,
    'Rules: sequence modules from foundational to advanced; sum of module estimatedHours should be close to the total; ' +
      '4-8 modules is usually right; each module needs 3-6 objectives, 4-8 keyConcepts, 2-4 resources, 2-4 practice items. ' +
      'Tailor depth to the stated level.',
  ].join('\n');

  const user = [
    `Topic: ${req.topic}`,
    `Learner level: ${req.level}`,
    `Time budget: ${req.hoursPerWeek} hours/week for ${req.weeks} weeks (~${totalHours} hours total).`,
    req.goal ? `Goal: ${req.goal}` : '',
    'Design the study plan as JSON.',
  ]
    .filter(Boolean)
    .join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

export function buildTutorialMessages(topic: string, level: Level, module: Module): Turn[] {
  const system = [
    `You are a patient expert tutor teaching a ${level} learner about "${topic}".`,
    'Write a self-contained tutorial LESSON for the given module - actual teaching content, not a list of links.',
    NO_FAKE_LINKS,
    'Format in clean Markdown: a short intro, then a "##" section per key concept with a plain-language ' +
      'explanation and a concrete example (use fenced code blocks where code helps). End with a "## Try it yourself" ' +
      'section of 2-4 exercises and a one-line "## Recap". Keep it focused and practical.',
  ].join('\n');

  const user = [
    `Module: ${module.title}`,
    module.summary ? `Summary: ${module.summary}` : '',
    `Key concepts to teach: ${module.keyConcepts.join(', ')}`,
    `Objectives: ${module.objectives.join('; ')}`,
    'Write the tutorial now.',
  ]
    .filter(Boolean)
    .join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

export function buildCheatSheetMessages(
  topic: string,
  level: Level,
  modules: { title: string; keyConcepts: string[] }[],
): Turn[] {
  const system = [
    `You are creating a dense, printable one-page CHEAT SHEET for "${topic}" (${level} level).`,
    'Output clean Markdown optimized for quick reference: use "##" section headings, tight bullet points, ' +
      'and Markdown tables for facts/syntax/commands where useful. Prefer the most important, high-frequency ' +
      'facts, formulas, syntax, shortcuts, and gotchas. Be terse - it is a reference, not prose. No long paragraphs.',
    NO_FAKE_LINKS,
  ].join('\n');

  const outline = modules
    .map((m) => `- ${m.title}: ${m.keyConcepts.join(', ')}`)
    .join('\n');
  const user = [
    `Build the cheat sheet covering this topic. Organize around these areas:`,
    outline,
    'Write the cheat sheet now.',
  ].join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}
