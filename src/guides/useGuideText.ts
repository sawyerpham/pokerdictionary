import { useEffect, useState } from 'react';

/** What the guide editor saved for a guide: `body` is null for the built-in article; undefined while loading. */
export function useGuideText(slug: string) {
  const [got, setGot] = useState<{ slug: string; body: string | null; description?: string }>();
  useEffect(() => {
    let live = true;
    fetch(`/api/guides/${slug}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(
        (v) => live && setGot({ slug, ...v }),
        () => live && setGot({ slug, body: null }), // no server: the built-in guide
      );
    return () => {
      live = false;
    };
  }, [slug]);
  return got?.slug === slug ? got : undefined;
}
