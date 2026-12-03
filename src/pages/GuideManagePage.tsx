import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BUILT_IN, entryOf, saveGuideLayout, useGuideLayout } from '../guides/catalog';
import type { Layout } from '../guides/catalog';
import { atLeast, useAccount } from '../state/account';
import { BUTTON, PANEL } from '../study/ui';

const FIELD = 'min-h-10 rounded-[10px] bg-[var(--bg-third)] px-3 text-[15px] text-[var(--text-primary)]';
const SMALL = 'flex min-h-9 min-w-9 items-center justify-center rounded-[8px] bg-[var(--fill)] px-2 text-[14px] disabled:opacity-30';

/** A new guide's address from its title: "Short-handed play" -> "short-handed-play", made unique. */
function slugFor(title: string, taken: Set<string>) {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'guide';
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** Move item i of a list by d (-1 up, +1 down). */
const moved = <T,>(list: T[], i: number, d: number) => {
  const next = [...list];
  [next[i], next[i + d]] = [next[i + d], next[i]];
  return next;
};

/** Admins and owners arrange the guides: categories (add, rename, reorder, delete), the guides in each (move, reorder,
 *  rename, remove), new guides (written in the guide editor) and hidden built-in guides. Changes go live on Save. */
export function GuideManagePage() {
  const me = useAccount((s) => s.me);
  const saved = useGuideLayout((s) => s.layout);
  const loaded = useGuideLayout((s) => s.loaded);
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Layout>(saved);
  const [status, setStatus] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newGuide, setNewGuide] = useState({ title: '', shelf: 0 });

  useEffect(() => setDraft(saved), [saved]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (me === undefined || !loaded) return null;
  if (!atLeast(me, 'admin'))
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="text-title-2 mb-1">Manage guides</h1>
        <p className="text-[15px] text-[var(--text-muted)]">Only owners and admins can manage guides.</p>
      </main>
    );

  const shelves = draft.shelves;
  const setShelves = (next: Layout['shelves']) => setDraft({ ...draft, shelves: next });
  const placed = new Set(shelves.flatMap((s) => s.guides));
  const hidden = Object.keys(BUILT_IN).filter((g) => !placed.has(g));

  const save = async (layout: Layout | null) => {
    setBusy(true);
    const err = await saveGuideLayout(layout);
    setBusy(false);
    setStatus(err ?? (layout ? 'Saved. It’s live now.' : 'Back to the built-in guides and categories.'));
    return !err;
  };
  const addCategory = () => {
    const title = newCategory.trim();
    if (!title) return;
    if (shelves.some((s) => s.title.toLowerCase() === title.toLowerCase())) return setStatus('There’s already a category with that name.');
    setShelves([...shelves, { title, guides: [] }]);
    setNewCategory('');
  };
  const moveGuide = (from: number, slug: string, to: number) =>
    setShelves(shelves.map((s, k) => ({ ...s, guides: k === to ? [...s.guides.filter((g) => g !== slug), slug] : k === from ? s.guides.filter((g) => g !== slug) : s.guides })));
  const removeGuide = (k: number, slug: string) => {
    if (BUILT_IN[slug]) return setShelves(shelves.map((s, j) => (j === k ? { ...s, guides: s.guides.filter((g) => g !== slug) } : s)));
    if (!confirm(`Delete “${entryOf(draft, slug)?.title}”? Its text is deleted too, for good.`)) return;
    const { [slug]: _, ...titles } = draft.titles;
    void fetch(`/api/admin/guides/${slug}`, { method: 'DELETE' }).catch(() => undefined);
    void save({ shelves: shelves.map((s) => ({ ...s, guides: s.guides.filter((g) => g !== slug) })), custom: draft.custom.filter((g) => g !== slug), titles });
  };
  const rename = (slug: string, title: string) => setDraft({ ...draft, titles: { ...draft.titles, [slug]: title } });
  const createGuide = async () => {
    const title = newGuide.title.trim();
    if (!title || !shelves[newGuide.shelf]) return;
    const slug = slugFor(title, new Set([...Object.keys(BUILT_IN), ...draft.custom]));
    const layout = {
      shelves: shelves.map((s, k) => (k === newGuide.shelf ? { ...s, guides: [...s.guides, slug] } : s)),
      custom: [...draft.custom, slug],
      titles: { ...draft.titles, [slug]: title },
    };
    if (await save(layout)) navigate(`/guides/${slug}/edit`);
  };
  // A blank title goes back to the built-in one (a guide made here keeps its last saved title).
  const tidy = (): Layout => ({
    ...draft,
    titles: Object.fromEntries(
      Object.entries(draft.titles)
        .map(([g, t]) => [g, t.trim() || (BUILT_IN[g] ? '' : saved.titles[g] || g)])
        .filter(([, t]) => t),
    ),
  });

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-3 py-5 sm:px-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="text-title-2 mr-auto">Manage guides</h1>
        <button type="button" disabled={busy} onClick={() => confirm('Go back to the built-in guides and categories? Guides made here won’t be listed anymore.') && void save(null)} className={`${BUTTON} bg-[var(--fill)] text-rose-400`}>
          Reset
        </button>
        <button type="button" disabled={busy || !dirty} onClick={() => void save(tidy())} className={`${BUTTON} bg-[var(--accent)] text-white`}>
          Save
        </button>
      </div>
      <p className="mb-4 min-h-5 text-[14px] text-[var(--text-muted)]">{status ?? (dirty ? 'Unsaved changes.' : 'Categories show in this order in the menu, the footer and the guide list.')}</p>

      <div className="flex flex-col gap-3">
        {shelves.map((shelf, k) => (
          <section key={k} className={PANEL} aria-label={shelf.title || 'Category'}>
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <input aria-label="Category name" value={shelf.title} maxLength={40} onChange={(e) => setShelves(shelves.map((s, j) => (j === k ? { ...s, title: e.target.value } : s)))} className={`${FIELD} mr-auto min-w-0 flex-1 font-semibold`} />
              <button type="button" aria-label="Move category up" disabled={k === 0} onClick={() => setShelves(moved(shelves, k, -1))} className={SMALL}>↑</button>
              <button type="button" aria-label="Move category down" disabled={k === shelves.length - 1} onClick={() => setShelves(moved(shelves, k, 1))} className={SMALL}>↓</button>
              <button type="button" disabled={shelf.guides.length > 0} title={shelf.guides.length ? 'Move or remove its guides first' : undefined} onClick={() => setShelves(shelves.filter((_, j) => j !== k))} className={`${SMALL} text-rose-400`}>
                Delete
              </button>
            </div>
            {!shelf.guides.length && <p className="px-1 text-[14px] text-[var(--text-muted)]">No guides yet. Empty categories don’t show on the site.</p>}
            <ul className="flex flex-col gap-1.5">
              {shelf.guides.map((slug, i) => {
                const g = entryOf(draft, slug);
                if (!g) return null;
                return (
                  <li key={slug} className="flex flex-wrap items-center gap-1.5 rounded-[10px] bg-[var(--bg-main)] p-1.5">
                    <input aria-label="Guide title" value={draft.titles[slug] ?? g.title} maxLength={80} placeholder={g.builtin?.title} onChange={(e) => rename(slug, e.target.value)} className={`${FIELD} min-w-0 flex-1`} />
                    {!g.builtin && <span className="rounded-full bg-[var(--fill)] px-2 py-0.5 text-[12px] text-[var(--text-muted)]">made here</span>}
                    <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => setShelves(shelves.map((s, j) => (j === k ? { ...s, guides: moved(s.guides, i, -1) } : s)))} className={SMALL}>↑</button>
                    <button type="button" aria-label="Move down" disabled={i === shelf.guides.length - 1} onClick={() => setShelves(shelves.map((s, j) => (j === k ? { ...s, guides: moved(s.guides, i, 1) } : s)))} className={SMALL}>↓</button>
                    <select aria-label="Category" value={k} onChange={(e) => moveGuide(k, slug, Number(e.target.value))} className={`${FIELD} max-w-40`}>
                      {shelves.map((s, j) => (
                        <option key={j} value={j}>{s.title || 'Untitled'}</option>
                      ))}
                    </select>
                    <Link to={`/guides/${slug}/edit`} onClick={(e) => dirty && !confirm('Leave without saving?') && e.preventDefault()} className={SMALL}>Edit</Link>
                    <button type="button" onClick={() => removeGuide(k, slug)} className={`${SMALL} text-rose-400`}>{g.builtin ? 'Hide' : 'Delete'}</button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <section className={PANEL} aria-label="Add">
          <h2 className="mb-2 text-[13px] text-[var(--text-muted)]">New category</h2>
          <form className="mb-4 flex gap-1.5" onSubmit={(e) => (e.preventDefault(), addCategory())}>
            <input aria-label="New category name" value={newCategory} maxLength={40} placeholder="e.g. Tournaments" onChange={(e) => setNewCategory(e.target.value)} className={`${FIELD} min-w-0 flex-1`} />
            <button type="submit" disabled={!newCategory.trim()} className={`${BUTTON} bg-[var(--fill)]`}>Add</button>
          </form>
          <h2 className="mb-2 text-[13px] text-[var(--text-muted)]">New guide (saves the page, then opens the editor)</h2>
          <form className="flex flex-wrap gap-1.5" onSubmit={(e) => (e.preventDefault(), void createGuide())}>
            <input aria-label="New guide title" value={newGuide.title} maxLength={80} placeholder="Title" onChange={(e) => setNewGuide({ ...newGuide, title: e.target.value })} className={`${FIELD} min-w-0 flex-1`} />
            <select aria-label="New guide's category" value={newGuide.shelf} onChange={(e) => setNewGuide({ ...newGuide, shelf: Number(e.target.value) })} className={`${FIELD} max-w-48`}>
              {shelves.map((s, j) => (
                <option key={j} value={j}>{s.title || 'Untitled'}</option>
              ))}
            </select>
            <button type="submit" disabled={busy || !newGuide.title.trim() || !shelves.length} className={`${BUTTON} bg-[var(--accent)] text-white`}>Create</button>
          </form>
        </section>

        {hidden.length > 0 && (
          <section className={PANEL} aria-label="Hidden guides">
            <h2 className="mb-2 text-[13px] text-[var(--text-muted)]">Hidden built-in guides</h2>
            <ul className="flex flex-col gap-1.5">
              {hidden.map((slug) => (
                <li key={slug} className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-auto text-[15px]">{entryOf(draft, slug)?.title}</span>
                  <select aria-label="Put back in" value="" onChange={(e) => e.target.value !== '' && setShelves(shelves.map((s, j) => (j === Number(e.target.value) ? { ...s, guides: [...s.guides, slug] } : s)))} className={`${FIELD} max-w-48`}>
                    <option value="">Put back in…</option>
                    {shelves.map((s, j) => (
                      <option key={j} value={j}>{s.title || 'Untitled'}</option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
