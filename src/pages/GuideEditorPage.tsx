import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EMBEDS } from '../guides/embeds';
import { GuideMarkdown, toMarkdown } from '../guides/markdown';
import { GUIDES } from '../guides/registry';
import type { Guide } from '../guides/registry';
import { useGuideText } from '../guides/useGuideText';
import { atLeast, useAccount } from '../state/account';
import { BUTTON, PANEL } from '../study/ui';

const HELP: [string, string][] = [
  ['## Heading', 'a section (listed under "On this page")'],
  ['### Smaller heading', ''],
  ['**bold**   *italic*', ''],
  ['- item', 'bullet list'],
  ['1. item', 'numbered list'],
  ['| A | B |', 'table row; the first row is the header'],
  ['> text', 'highlighted note'],
  ['= text', 'formula box'],
  ['[words](/guides/positions)', 'link (this site or https://)'],
  ['[2] or [1,3]', 'citation to item 2 of the "## Sources" list'],
];

/** Admins and owners edit a guide's text here; saving publishes it at once. */
export function GuideEditorPage() {
  const { slug } = useParams();
  const me = useAccount((s) => s.me);
  const guide = GUIDES.find((g) => g.slug === slug);

  if (me === undefined) return null;
  if (!guide || !atLeast(me, 'admin'))
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="text-title-2 mb-1">Guide editor</h1>
        <p className="text-[15px] text-[var(--text-muted)]">{guide ? 'Only owners and admins can edit guides.' : 'There’s no guide with that address.'}</p>
      </main>
    );
  return <Editor key={guide.slug} guide={guide} />;
}

function Editor({ guide }: { guide: Guide }) {
  const saved = useGuideText(guide.slug);
  const original = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState<{ body: string; description: string; edited: boolean }>();
  const [body, setBody] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<string>();
  const [busy, setBusy] = useState(false);

  const load = (next: { body: string; description: string; edited: boolean }) => {
    setStart(next);
    setBody(next.body);
    setDescription(next.description);
  };
  // Open with the saved text, or with the built-in article turned into text.
  useEffect(() => {
    if (!saved || !original.current) return;
    load(
      saved.body
        ? { body: saved.body, description: saved.description ?? '', edited: true }
        : { body: toMarkdown(original.current), description: guide.description, edited: false },
    );
  }, [saved, guide.description]);

  const dirty = !!start && (body !== start.body || description !== start.description);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const send = async (method: 'PUT' | 'DELETE') => {
    setBusy(true);
    setStatus(undefined);
    const res = await fetch(`/api/admin/guides/${guide.slug}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: method === 'PUT' ? JSON.stringify({ body, description }) : undefined,
    }).catch(() => undefined);
    setBusy(false);
    if (!res?.ok) return setStatus('That didn’t save. Check you’re still signed in and try again.');
    if (method === 'PUT') {
      setStart({ body, description, edited: true });
      setStatus('Saved. It’s live now.');
    } else {
      load({ body: toMarkdown(original.current!), description: guide.description, edited: false });
      setStatus('Back to the original guide.');
    }
  };

  return (
    <main className="mx-auto w-full max-w-[90rem] flex-1 px-3 py-5 sm:px-4">
      {/* The built-in article, kept out of sight to turn into text. */}
      <div ref={original} hidden>
        <guide.Content />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="text-title-2 mr-auto">Editing: {guide.title}</h1>
        <Link
          to={`/guides/${guide.slug}`}
          onClick={(e) => dirty && !confirm('Leave without saving?') && e.preventDefault()}
          className={`${BUTTON} bg-[var(--fill)]`}
        >
          View page
        </Link>
        {start?.edited && (
          <button type="button" disabled={busy} onClick={() => confirm('Throw away your edits and go back to the original guide?') && void send('DELETE')} className={`${BUTTON} bg-[var(--fill)] text-rose-400`}>
            Revert to original
          </button>
        )}
        <button type="button" disabled={busy || !dirty || !body.trim()} onClick={() => void send('PUT')} className={`${BUTTON} bg-[var(--accent)] text-white`}>
          Save
        </button>
      </div>
      <p className="mb-3 min-h-5 text-[14px] text-[var(--text-muted)]">{status ?? (dirty ? 'Unsaved changes.' : start?.edited ? 'Showing your saved edit.' : 'Showing the original guide.')}</p>

      {!start ? (
        <p className="text-[15px] text-[var(--text-muted)]">Loading…</p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label className="flex flex-col gap-1 text-[13px] text-[var(--text-muted)]">
              Line under the title
              <input value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} className="min-h-11 rounded-[10px] bg-[var(--bg-third)] px-3 text-[15px] text-[var(--text-primary)]" />
            </label>
            <textarea
              aria-label="Guide text"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              spellCheck
              className="h-[70vh] w-full resize-y rounded-[10px] bg-[var(--bg-third)] p-3 font-mono text-[13px] leading-relaxed text-[var(--text-primary)] outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
            <details className={`${PANEL} text-[13px]`}>
              <summary className="cursor-pointer font-medium">How to format</summary>
              <ul className="mt-2 space-y-1">
                {HELP.map(([code, what]) => (
                  <li key={code}>
                    <code className="font-mono">{code}</code> <span className="text-[var(--text-muted)]">{what}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2">Diagrams, each on its own line:</p>
              <p className="font-mono text-[var(--text-muted)]">{Object.keys(EMBEDS).map((n) => `{{${n}}}`).join('  ')}</p>
            </details>
          </div>
          <article aria-label="Preview" className="max-h-[calc(70vh+4.5rem)] overflow-y-auto rounded-lg bg-[var(--bg-second)] p-5">
            <h2 className="text-large-title mb-2">{guide.title}</h2>
            <p className="mb-8 text-[var(--text-muted)]">{description}</p>
            <GuideMarkdown source={body} />
          </article>
        </div>
      )}
    </main>
  );
}
