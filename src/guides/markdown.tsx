// The guide editor's text format, drawn with the same pieces as the built-in guides. It builds React elements only
// (no raw HTML), and links may only point to web addresses, email or this site.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { EMBEDS } from './embeds';
import { Cite, GuideFormula, GuideH2, GuideH3, GuideNote, GuideOl, GuideP, GuideTable, GuideUl } from './ui';

const SAFE = /^(https?:\/\/|mailto:|\/(?![/\\])|#)/i;
const LINK = 'text-[var(--accent-soft)] hover:underline';
// **bold** | [text](url) | [1] or [1,3] | *italic*
const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^()\s]+(?:\([^()\s]*\))?[^()\s]*)\)|\[(\d+(?:\s*,\s*\d+)*)\]|\*([^*\s][^*]*?)\*/g;

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    const [all, bold, label, url, cite, italic] = m;
    const key = m.index;
    if (bold !== undefined) out.push(<strong key={key}>{inline(bold)}</strong>);
    else if (url !== undefined) {
      if (!SAFE.test(url)) out.push(label);
      else if (url.startsWith('/'))
        out.push(
          <Link key={key} to={url} className={LINK}>
            {inline(label)}
          </Link>,
        );
      else
        out.push(
          <a key={key} href={url} target="_blank" rel="noreferrer" className={LINK}>
            {inline(label)}
          </a>,
        );
    } else if (cite !== undefined) out.push(<Cite key={key} n={cite.split(',').map(Number)} />);
    else out.push(<em key={key}>{inline(italic)}</em>);
    at = m.index + all.length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

export const slugOf = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'section';

/** The "## " headings, for the "On this page" outline. */
export const sectionsOf = (md: string) =>
  md
    .split('\n')
    .filter((l) => l.startsWith('## '))
    .map((l) => ({ id: slugOf(l.slice(3)), title: l.slice(3).trim() }));

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());

export function GuideMarkdown({ source }: { source: string }) {
  const lines = source.replace(/\r/g, '').split('\n');
  const out: ReactNode[] = [];
  let sources = false; // inside "## Sources": list items are what [n] links to
  let i = 0;
  const take = (re: RegExp) => {
    const got: string[] = [];
    while (i < lines.length && re.test(lines[i])) got.push(lines[i++].replace(re, ''));
    return got;
  };
  while (i < lines.length) {
    const line = lines[i];
    const key = i;
    const embed = /^\{\{\s*([a-z0-9-]+)(?::(\d+))?\s*\}\}\s*$/.exec(line);
    if (!line.trim()) i++;
    else if (line.startsWith('## ')) {
      const title = line.slice(3).trim();
      sources = slugOf(title) === 'sources';
      out.push(
        <GuideH2 key={key} id={slugOf(title)}>
          {inline(title)}
        </GuideH2>,
      );
      i++;
    } else if (line.startsWith('### ')) {
      out.push(<GuideH3 key={key}>{inline(line.slice(4))}</GuideH3>);
      i++;
    } else if (embed) {
      const draw = EMBEDS[embed[1]];
      out.push(
        <div key={key}>{draw ? draw(embed[2] ? Number(embed[2]) : undefined) : <p className="mb-4 text-sm text-rose-400">Unknown diagram: {embed[1]}</p>}</div>,
      );
      i++;
    } else if (/^- /.test(line)) {
      out.push(
        <GuideUl key={key}>
          {take(/^- /).map((t, k) => (
            <li key={k}>{inline(t)}</li>
          ))}
        </GuideUl>,
      );
    } else if (/^\d+\. /.test(line)) {
      const items = take(/^\d+\. /);
      out.push(
        sources ? (
          <ol key={key} className="list-decimal space-y-2 pl-6 text-sm leading-relaxed text-[var(--text-muted)]">
            {items.map((t, k) => (
              <li key={k} id={`source-${k + 1}`} className="scroll-mt-20">
                {inline(t)}
              </li>
            ))}
          </ol>
        ) : (
          <GuideOl key={key}>
            {items.map((t, k) => (
              <li key={k}>{inline(t)}</li>
            ))}
          </GuideOl>
        ),
      );
    } else if (line.startsWith('|')) {
      const rows: string[] = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      out.push(
        <GuideTable
          key={key}
          rows={rows
            .filter((r) => !/^\|[\s:|-]+\|$/.test(r.trim()) || !r.includes('-'))
            .map((r) => cells(r).map((c) => <>{inline(c)}</>))}
        />,
      );
    } else if (line.startsWith('> ')) {
      out.push(<GuideNote key={key}>{inline(take(/^> /).join(' '))}</GuideNote>);
    } else if (line.startsWith('= ')) {
      out.push(<GuideFormula key={key}>{line.slice(2)}</GuideFormula>);
      i++;
    } else {
      const text = [line];
      i++;
      while (i < lines.length && lines[i].trim() && !/^(## |### |- |\d+\. |\||> |= |\{\{)/.test(lines[i])) text.push(lines[i++]);
      out.push(<GuideP key={key}>{inline(text.join(' '))}</GuideP>);
    }
  }
  return <>{out}</>;
}

/** A built-in guide, as drawn on the page, back into the editor's format. */
export function toMarkdown(root: Element): string {
  const text = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
    const el = node as Element;
    const inner = () => [...el.childNodes].map(text).join('');
    if (el.tagName === 'SUP') return `[${[...el.querySelectorAll('a')].map((a) => a.textContent).join(',')}]`;
    if (el.tagName === 'STRONG') return `**${inner()}**`;
    if (el.tagName === 'EM') return `*${inner()}*`;
    if (el.tagName === 'A') return `[${inner()}](${el.getAttribute('href')})`;
    return inner();
  };
  const one = (el: Node) => text(el).replace(/\s+/g, ' ').trim();
  const blocks = [...root.children].map((el) => {
    const embed = el.getAttribute('data-embed');
    if (embed) return `{{${embed}${el.getAttribute('data-cite') ? `:${el.getAttribute('data-cite')}` : ''}}}`;
    if (el.tagName === 'H2') return `## ${one(el)}`;
    if (el.tagName === 'H3') return `### ${one(el)}`;
    if (el.tagName === 'UL') return [...el.children].map((li) => `- ${one(li)}`).join('\n');
    if (el.tagName === 'OL') return [...el.children].map((li, k) => `${k + 1}. ${one(li)}`).join('\n');
    const table = el.querySelector('table');
    if (table) {
      const rows = [...table.querySelectorAll('tr')].map((tr) => `| ${[...tr.children].map(one).join(' | ')} |`);
      rows.splice(1, 0, `|${' --- |'.repeat(table.querySelector('tr')!.children.length)}`);
      return rows.join('\n');
    }
    const kind = el.getAttribute('data-md');
    return `${kind === 'note' ? '> ' : kind === 'formula' ? '= ' : ''}${one(el)}`;
  });
  return blocks.join('\n\n') + '\n';
}
