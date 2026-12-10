import { CardSwarm } from '../components/CardSwarm';

export function HomePage() {
  return (
    <main className="flex-1 pb-16 sm:pb-24">
      <h1 className="px-4 pt-14 text-center font-serif text-[44px] leading-[1.05] tracking-[-0.02em] sm:pt-24 sm:text-[76px]">
        {/* Each word comes into focus in turn, then the art flows in (see index.css). */}
        <span className="word-in">Player,</span> <span className="word-in [animation-delay:0.18s]">meet</span>
        <br />
        <span className="word-in [animation-delay:0.36s]">potential.</span>
      </h1>
      <CardSwarm />

      {/* A dictionary entry for the site's name. Comes into focus a line at a time half a second after the art has met (2.7s). */}
      <dl className="mx-auto w-fit max-w-md px-6 pt-4 text-[15px] leading-relaxed sm:text-[17px]">
        <dt className="font-semibold">
          <span className="word-in [animation-delay:3.2s]">
            the nuts <span className="font-normal text-[var(--text-muted)] italic">noun</span>
          </span>
        </dt>
        <dd className="text-[var(--text-muted)]">
          <span className="word-in [animation-delay:3.38s]">The best possible hand with the cards on the board. Nothing can beat it.</span>
        </dd>
        <dd className="mt-1 text-[var(--text-muted)] italic opacity-70">
          <span className="word-in [animation-delay:3.56s]">“The river paired the board and gave her the nuts.”</span>
        </dd>
      </dl>
    </main>
  );
}
