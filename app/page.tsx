'use client';

import { useState } from 'react';
import { Markdown } from './markdown';
import type { Level, Module, StudyPlan } from '@/lib/types';

const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];

export default function Home() {
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState<Level>('beginner');
  const [hours, setHours] = useState(5);
  const [weeks, setWeeks] = useState(4);
  const [goal, setGoal] = useState('');

  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [error, setError] = useState('');

  const [tutorials, setTutorials] = useState<Record<number, { text: string; busy: boolean }>>({});
  const [cheat, setCheat] = useState<{ text: string; busy: boolean } | null>(null);

  async function generatePlan() {
    const t = topic.trim();
    if (!t || loadingPlan) return;
    setError('');
    setPlan(null);
    setTutorials({});
    setCheat(null);
    setLoadingPlan(true);
    // Never let the button get stuck on "Planning…": abort if the model hangs.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120_000);
    try {
      const res = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ topic: t, level, hoursPerWeek: hours, weeks, goal }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to generate plan.');
      setPlan(data as StudyPlan);
    } catch (e) {
      const aborted = e instanceof DOMException && e.name === 'AbortError';
      setError(
        aborted
          ? 'The model took too long. Make sure GROQ_API_KEY is set in .env.local (local models are slow on this machine).'
          : e instanceof Error
            ? e.message
            : 'Something went wrong.',
      );
    } finally {
      clearTimeout(timeout);
      setLoadingPlan(false);
    }
  }

  async function streamInto(url: string, body: unknown, onChunk: (t: string) => void) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok || !res.body) throw new Error(`Request failed (${res.status}).`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      onChunk(decoder.decode(value, { stream: true }));
    }
  }

  async function generateTutorial(idx: number, module: Module) {
    if (!plan || tutorials[idx]?.busy) return;
    setTutorials((s) => ({ ...s, [idx]: { text: '', busy: true } }));
    scrollToId(`tutorial-${idx}`);
    try {
      await streamInto(
        '/api/tutorial',
        { topic: plan.topic, level: plan.level, module },
        (t) => setTutorials((s) => ({ ...s, [idx]: { text: (s[idx]?.text ?? '') + t, busy: true } })),
      );
    } catch (e) {
      setTutorials((s) => ({ ...s, [idx]: { text: (s[idx]?.text ?? '') + `\n\n> ${e instanceof Error ? e.message : 'error'}`, busy: false } }));
      return;
    }
    setTutorials((s) => ({ ...s, [idx]: { text: s[idx]?.text ?? '', busy: false } }));
  }

  async function generateCheatSheet() {
    if (!plan || cheat?.busy) return;
    setCheat({ text: '', busy: true });
    scrollToId('cheatsheet');
    try {
      await streamInto(
        '/api/cheatsheet',
        {
          topic: plan.topic,
          level: plan.level,
          modules: plan.modules.map((m) => ({ title: m.title, keyConcepts: m.keyConcepts })),
        },
        (t) => setCheat((c) => ({ text: (c?.text ?? '') + t, busy: true })),
      );
    } catch (e) {
      setCheat((c) => ({ text: (c?.text ?? '') + `\n\n> ${e instanceof Error ? e.message : 'error'}`, busy: false }));
      return;
    }
    setCheat((c) => ({ text: c?.text ?? '', busy: false }));
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <header className="mb-6 no-print">
        <h1 className="text-2xl font-semibold tracking-tight text-white">Study Planner</h1>
        <p className="text-sm text-slate-400">
          A structured study plan, per-module tutorials, and a printable cheat sheet - for any topic.
        </p>
      </header>

      {/* form */}
      <div className="card no-print space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-200 mb-1">What do you want to learn?</label>
          <input
            className="input"
            placeholder="e.g. React hooks, Bayesian statistics, Mandarin for travel, Rust ownership…"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && generatePlan()}
          />
        </div>
        <div className="grid sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Level</label>
            <select className="input" value={level} onChange={(e) => setLevel(e.target.value as Level)}>
              {LEVELS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Hours / week</label>
            <input className="input" type="number" min={1} max={60} value={hours} onChange={(e) => setHours(Number(e.target.value))} />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Weeks</label>
            <input className="input" type="number" min={1} max={52} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} />
          </div>
          <div className="flex items-end">
            <button className="btn-primary w-full" onClick={generatePlan} disabled={loadingPlan || !topic.trim()}>
              {loadingPlan ? 'Planning…' : 'Generate plan'}
            </button>
          </div>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Goal (optional)</label>
          <input className="input" placeholder="e.g. build a small project, pass an exam, switch careers" value={goal} onChange={(e) => setGoal(e.target.value)} />
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>

      {loadingPlan && !plan && (
        <p className="text-slate-400 text-sm mt-6 no-print">Designing your study plan… (a few seconds on Groq)</p>
      )}

      {plan && (
        <div className="mt-6 space-y-5">
          <PlanHeader plan={plan} onCheatSheet={generateCheatSheet} cheatBusy={cheat?.busy ?? false} />

          {plan.modules.map((m, i) => (
            <ModuleCard
              key={i}
              index={i}
              module={m}
              tutorial={tutorials[i]}
              onTutorial={() => generateTutorial(i, m)}
            />
          ))}

          {plan.milestones?.length > 0 && (
            <div className="card no-print">
              <h3 className="text-white font-medium mb-2">Milestones</h3>
              <ol className="list-decimal pl-5 text-sm text-slate-300 space-y-1">
                {plan.milestones.map((x, i) => <li key={i}>{x}</li>)}
              </ol>
            </div>
          )}

          {cheat && <CheatSheet text={cheat.text} busy={cheat.busy} topic={plan.topic} />}
        </div>
      )}

      <footer className="mt-10 text-xs text-slate-500 no-print">
        Content is AI-generated for study guidance and may contain mistakes - verify important facts against
        primary sources. Runs on free open models (Groq / Ollama).
      </footer>
    </main>
  );
}

function PlanHeader({ plan, onCheatSheet, cheatBusy }: { plan: StudyPlan; onCheatSheet: () => void; cheatBusy: boolean }) {
  return (
    <div className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">{plan.topic}</h2>
          <div className="mt-1 flex flex-wrap gap-2 text-xs">
            <span className="chip">{plan.level}</span>
            <span className="chip">{plan.weeks} weeks</span>
            <span className="chip">~{plan.totalEstimatedHours || '?'} hrs total</span>
            <span className="chip">{plan.modules.length} modules</span>
          </div>
        </div>
        <div className="flex gap-2 no-print">
          <button className="btn-ghost" onClick={() => downloadMd(planToMarkdown(plan), `study-plan-${slug(plan.topic)}.md`)}>
            Download plan (.md)
          </button>
          <button className="btn-primary" onClick={onCheatSheet} disabled={cheatBusy}>
            {cheatBusy ? 'Building…' : 'Generate cheat sheet'}
          </button>
        </div>
      </div>
      {plan.overview && <p className="mt-3 text-sm text-slate-300">{plan.overview}</p>}
      {plan.prerequisites?.length > 0 && (
        <p className="mt-2 text-xs text-slate-400">
          <span className="text-slate-300 font-medium">Prerequisites:</span> {plan.prerequisites.join(' · ')}
        </p>
      )}
    </div>
  );
}

function ModuleCard({
  index,
  module,
  tutorial,
  onTutorial,
}: {
  index: number;
  module: Module;
  tutorial?: { text: string; busy: boolean };
  onTutorial: () => void;
}) {
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-white font-medium">
          <span className="text-brand-300">{index + 1}.</span> {module.title}
          {module.estimatedHours ? <span className="text-slate-500 text-sm font-normal"> · ~{module.estimatedHours} hrs</span> : null}
        </h3>
        <button className="btn-ghost no-print shrink-0" onClick={onTutorial} disabled={tutorial?.busy}>
          {tutorial?.busy ? 'Writing…' : tutorial ? 'Regenerate tutorial' : 'Generate tutorial'}
        </button>
      </div>
      {module.summary && <p className="mt-1 text-sm text-slate-400">{module.summary}</p>}

      <div className="mt-3 grid sm:grid-cols-2 gap-4 text-sm">
        {module.objectives?.length > 0 && (
          <Section title="Objectives">
            <ul className="list-disc pl-5 text-slate-300 space-y-0.5">{module.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul>
          </Section>
        )}
        {module.practice?.length > 0 && (
          <Section title="Practice">
            <ul className="list-disc pl-5 text-slate-300 space-y-0.5">{module.practice.map((o, i) => <li key={i}>{o}</li>)}</ul>
          </Section>
        )}
      </div>

      {module.keyConcepts?.length > 0 && (
        <div className="mt-3">
          <div className="text-xs text-slate-400 mb-1">Key concepts</div>
          <div className="flex flex-wrap gap-1.5">
            {module.keyConcepts.map((c, i) => <span key={i} className="chip">{c}</span>)}
          </div>
        </div>
      )}

      {module.resources?.length > 0 && (
        <div className="mt-3">
          <div className="text-xs text-slate-400 mb-1">Suggested resources</div>
          <ul className="text-sm text-slate-300 space-y-0.5">
            {module.resources.map((r, i) => (
              <li key={i}>
                <span className="text-slate-200">{r.name}</span>{' '}
                <span className="text-slate-500">[{r.type}]</span>
                {r.how ? <span className="text-slate-400"> - {r.how}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      )}

      {tutorial && (
        <div id={`tutorial-${index}`} className="mt-4 border-t border-white/10 pt-3 scroll-mt-4">
          <Markdown text={tutorial.text || (tutorial.busy ? 'Generating…' : '')} />
          {tutorial.busy && <span className="text-brand-300">▌</span>}
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-slate-400 mb-1">{title}</div>
      {children}
    </div>
  );
}

function CheatSheet({ text, busy, topic }: { text: string; busy: boolean; topic: string }) {
  return (
    <div id="cheatsheet" className="card print-area scroll-mt-4">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h3 className="text-white font-medium">Cheat sheet - {topic}</h3>
        <div className="flex gap-2 no-print">
          <button className="btn-ghost" onClick={() => navigator.clipboard?.writeText(text)}>Copy</button>
          <button className="btn-ghost" onClick={() => downloadMd(text, `cheatsheet-${slug(topic)}.md`)}>Download (.md)</button>
          <button className="btn-ghost" onClick={() => window.print()}>Print / PDF</button>
        </div>
      </div>
      <Markdown text={text || (busy ? 'Generating…' : '')} />
      {busy && <span className="text-brand-300">▌</span>}
    </div>
  );
}

/* helpers */
function scrollToId(id: string) {
  if (typeof window === 'undefined') return;
  // wait a tick for the element to mount, then bring it into view
  setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
}
function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'topic';
}
function downloadMd(text: string, filename: string) {
  const blob = new Blob([text], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
function planToMarkdown(p: StudyPlan): string {
  const lines: string[] = [`# Study plan: ${p.topic}`, ''];
  lines.push(`**Level:** ${p.level} · **${p.weeks} weeks** · ~${p.totalEstimatedHours} hrs total`, '');
  if (p.overview) lines.push(p.overview, '');
  if (p.prerequisites?.length) lines.push(`**Prerequisites:** ${p.prerequisites.join(', ')}`, '');
  p.modules.forEach((m, i) => {
    lines.push(`## ${i + 1}. ${m.title}${m.estimatedHours ? ` (~${m.estimatedHours} hrs)` : ''}`);
    if (m.summary) lines.push(m.summary);
    if (m.objectives?.length) lines.push('', '**Objectives:**', ...m.objectives.map((o) => `- ${o}`));
    if (m.keyConcepts?.length) lines.push('', `**Key concepts:** ${m.keyConcepts.join(', ')}`);
    if (m.resources?.length)
      lines.push('', '**Resources:**', ...m.resources.map((r) => `- ${r.name} [${r.type}]${r.how ? ` - ${r.how}` : ''}`));
    if (m.practice?.length) lines.push('', '**Practice:**', ...m.practice.map((o) => `- ${o}`));
    lines.push('');
  });
  if (p.milestones?.length) lines.push('## Milestones', ...p.milestones.map((x, i) => `${i + 1}. ${x}`), '');
  return lines.join('\n');
}
