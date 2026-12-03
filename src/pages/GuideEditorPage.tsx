import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EMBEDS } from '../guides/embeds';
import { GuideMarkdown, toMarkdown } from '../guides/markdown';
import { entryOf, saveGuideLayout, useGuideLayout } from '../guides/catalog';
import type { GuideEntry } from '../guides/catalog';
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

/** Admins and owners edit a guide's text here, built-in or made on /admin/guides; saving publishes it at once. */
export function GuideEditorPage() {
  const { slug } = useParams();
  const me = useAccount((s) => s.me);
  const layout = useGuideLayout((s) => s.layout);
  const loaded = useGuideLayout((s) => s.loaded);
  const guide = entryOf(layout, slug);

  if (me === undefined || (!guide && !loaded)) return null;
  if (!guide || !atLeast(me, 'admin'))
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="text-title-2 mb-1">Guide editor</h1>
        <p className="text-[15px] text-[var(--text-muted)]">{guide ? 'Only owners and admins can edit guides.' : 'There’s no guide with that address.'}</p>
      </main>
    );
  return <Editor key={guide.slug} guide={guide} />;
}

function Editor({ guide }: { guide: GuideEntry }) {
  const saved = useGuideText(guide.slug);
  const navigate = useNavigate();
  const builtin = guide.builtin;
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
  // Open with the saved text, else the built-in article turned into text, else (a new guide) a first heading.
  useEffect(() => {
    if (!saved || (builtin && !original.current)) return;
    load(
      saved.body
        ? { body: saved.body, description: saved.description ?? '', edited: true }
        : builtin
          ? { body: toMarkdown(original.current!), description: builtin.description, edited: false }
          : { body: '## First section\n\n', description: '', edited: false },
    );
  }, [saved, builtin]);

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
      load({ body: toMarkdown(original.current!), description: builtin!.description, edited: false });
      setStatus('Back to the original guide.');
    }
  };

  // A guide made on the site: off its shelf and out of the custom list, and its text cleared.
  const remove = async () => {
    if (!confirm(`Delete “${guide.title}”? This can’t be undone.`)) return;
    setBusy(true);
    const { layout } = useGuideLayout.getState();
    const { [guide.slug]: _, ...titles } = layout.titles;
    const err = await saveGuideLayout({
      shelves: layout.shelves.map((s) => ({ ...s, guides: s.guides.filter((g) => g !== guide.slug) })),
      custom: layout.custom.filter((g) => g !== guide.slug),
      titles,
    });
    await fetch(`/api/admin/guides/${guide.slug}`, { method: 'DELETE' }).catch(() => undefined);
    setBusy(false);
    if (err) return setStatus(err);
    navigate('/admin/guides');
  };

  return (
    <main className="mx-auto w-full max-w-[90rem] flex-1 px-3 py-5 sm:px-4">
      {/* The built-in article, kept out of sight to turn into text. */}
      {builtin && (
        <div ref={original} hidden>
          <builtin.Content />
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="text-title-2 mr-auto">Editing: {guide.title}</h1>
        <Link
          to={`/guides/${guide.slug}`}
          onClick={(e) => dirty && !confirm('Leave without saving?') && e.preventDefault()}
          className={`${BUTTON} bg-[var(--fill)]`}
        >
          View page
        </Link>
        {builtin && start?.edited && (
          <button type="button" disabled={busy} onClick={() => confirm('Throw away your edits and go back to the original guide?') && void send('DELETE')} className={`${BUTTON} bg-[var(--fill)] text-rose-400`}>
            Revert to original
          </button>
        )}
        {!builtin && (
          <button type="button" disabled={busy} onClick={() => void remove()} className={`${BUTTON} bg-[var(--fill)] text-rose-400`}>
            Delete guide
          </button>
        )}
        <button type="button" disabled={busy || !dirty || !body.trim()} onClick={() => void send('PUT')} className={`${BUTTON} bg-[var(--accent)] text-white`}>
          Save
        </button>
      </div>
      <p className="mb-3 min-h-5 text-[14px] text-[var(--text-muted)]">
        {status ?? (dirty ? 'Unsaved changes.' : start?.edited ? 'Showing your saved edit.' : builtin ? 'Showing the original guide.' : 'New guide: write it, then save.')}
      </p>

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
