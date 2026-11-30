// Main window shell: a CSS grid of [sidebar | cards | rails] (the .shell
// rules live in app.css). The two auto tracks are the rails: "can get now"
// and details, each rendered only when it has content, so the grid never
// shows an empty column.
import type { ReactNode } from 'react';

export function Shell({ sidebar, gridControls, cards, canget, side }: {
  sidebar: ReactNode;
  gridControls?: ReactNode;
  cards: ReactNode;
  canget?: ReactNode;
  side?: ReactNode;
}) {
  return (
    <div className="shell">
      {sidebar}
      <main className="grid-wrap scroll-thin" aria-label="Checklist">
        {gridControls}
        {cards}
      </main>
      {canget ? <aside className="canget" aria-label="Can get now" data-guide="canget">{canget}</aside> : null}
      {side ? <aside className="side scroll-thin" aria-label="Details">{side}</aside> : null}
    </div>
  );
}
