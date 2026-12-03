// The guide shelves as the site shows them: the built-in categories (registry.ts) until an admin arranges them on
// /admin/guides, then the layout saved on the server: categories in order, their guides in order, guides made on the
// site (text only, in the guide editor) and renamed titles. A built-in guide on no shelf is hidden.
import { useMemo } from 'react';
import { create } from 'zustand';
import { GUIDES, SHELVES } from './registry';
import type { Guide } from './registry';

export interface Layout {
  shelves: { title: string; guides: string[] }[];
  custom: string[];
  titles: Record<string, string>;
}

export interface GuideEntry {
  slug: string;
  title: string;
  /** The built-in article; undefined for a guide made on the site. */
  builtin?: Guide;
}

export const BUILT_IN: Record<string, Guide> = Object.fromEntries(GUIDES.map((g) => [g.slug, g]));

export const DEFAULT_LAYOUT: Layout = {
  shelves: SHELVES.map((s) => ({ title: s.title, guides: s.items.map((g) => g.slug) })),
  custom: [],
  titles: {},
};

/** A guide by address: built-in or made on the site, shown or hidden; undefined for neither. */
export function entryOf(layout: Layout, slug: string | undefined): GuideEntry | undefined {
  const builtin = slug ? BUILT_IN[slug] : undefined;
  if (!slug || (!builtin && !layout.custom.includes(slug))) return undefined;
  return { slug, title: layout.titles[slug] || builtin?.title || slug, builtin };
}

/** The shelves the site shows: each category's guides that exist, empty categories left out. */
export function shelvesOf(layout: Layout) {
  return layout.shelves
    .map((s) => ({ title: s.title, items: s.guides.map((g) => entryOf(layout, g)).filter((g): g is GuideEntry => !!g) }))
    .filter((s) => s.items.length);
}

export const useGuideLayout = create<{ layout: Layout; loaded: boolean }>(() => ({ layout: DEFAULT_LAYOUT, loaded: false }));

/** Fetch the saved layout (the built-in one stays when there is none or no server). */
export function loadGuideLayout() {
  fetch('/api/guides')
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then(
      (v: { layout: Layout | null }) => useGuideLayout.setState({ layout: v.layout ?? DEFAULT_LAYOUT, loaded: true }),
      () => useGuideLayout.setState({ loaded: true }),
    );
}

/** The shelves the site shows, kept in step with the saved layout. */
export function useShelves() {
  const layout = useGuideLayout((s) => s.layout);
  return useMemo(() => shelvesOf(layout), [layout]);
}

/** Save a layout, or null for the built-in one (admins and owners). Returns why it failed, or undefined when saved. */
export async function saveGuideLayout(layout: Layout | null): Promise<string | undefined> {
  const res = await fetch('/api/admin/guides', {
    method: layout ? 'PUT' : 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: layout ? JSON.stringify(layout) : undefined,
  }).catch(() => undefined);
  if (!res?.ok) {
    const detail = (await res?.json().catch(() => undefined))?.detail;
    return typeof detail === 'string' ? detail : 'That didn’t save. Check you’re still signed in, every name is filled in, and try again.';
  }
  useGuideLayout.setState({ layout: layout ?? DEFAULT_LAYOUT });
  return undefined;
}
