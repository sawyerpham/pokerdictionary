// The site's pages by menu, for the top bar and the footer.
import type { GuideEntry } from '../guides/catalog';
import { PAGES_ABOUT, TOOLS } from '../study/tools';

interface Item {
  id: string;
  to: string;
  title: string;
  premium?: boolean;
  soon?: boolean; // not built yet: shown, but not a link
}
interface Menu {
  label: string;
  sections: { title?: string; items: Item[] }[];
}

const tools = (group: string): Item[] =>
  TOOLS.filter((t) => t.group === group && t.slug !== 'daily').map((t) => ({ id: t.slug, to: `/study/${t.slug}`, title: t.title, premium: t.premium }));

const pages = (...ids: string[]): Item[] => PAGES_ABOUT.filter((p) => ids.includes(p.id));

// Grouped by what you came to do, the way poker study sites lay out their menus. Daily flop is its own link.
export const MENUS: Menu[] = [
  {
    label: 'Play',
    sections: [
      {
        items: [
          { id: 'table', to: '/table', title: 'Bots' },
          { id: 'friend', to: '/play/friend', title: 'Challenge a friend' },
        ],
      },
    ],
  },
  { label: 'Practice', sections: [{ title: 'Preflop', items: tools('Preflop') }, { title: 'Postflop', items: tools('Postflop') }] },
  {
    label: 'Tools',
    sections: [
      { title: 'Solver', items: tools('Solver') },
      { title: 'Calculators', items: pages('evaluator', 'chips') },
    ],
  },
  { label: 'Review', sections: [{ items: tools('Review') }] },
];

/** The Guides menu, one section per category (they're arranged on the site: guides/catalog.ts). */
export const guideMenu = (shelves: { title: string; items: GuideEntry[] }[]): Menu => ({
  label: 'Guides',
  sections: shelves.map((s) => ({ title: s.title, items: s.items.map((g) => ({ id: g.slug, to: `/guides/${g.slug}`, title: g.title })) })),
});
