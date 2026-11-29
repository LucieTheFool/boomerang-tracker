import { useEffect, useState } from 'react';
import { api } from './api';
import type { RecapSummary } from '../core/recap';

interface RecapProps {
  onClose: () => void;
  days: number;
}

export function Recap({ onClose, days }: RecapProps) {
  const [recap, setRecap] = useState<RecapSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    void api.getRecap(days).then(r => { setRecap(r); setLoading(false); });
  }, [days]);

  const copyAsText = () => {
    if (!recap) return;
    const lines: string[] = [];
    lines.push(`This week: ${recap.total} new (${recap.progressStart?.toFixed(0) ?? '?'}% → ${recap.progressEnd?.toFixed(0) ?? '?'}%)`);
    lines.push('');

    for (const cat of recap.byCategory) {
      lines.push(`${cat.category}: ${cat.items.length}`);
      for (const item of cat.items) {
        const prefix = item.manual ? '✓' : '●';
        const loc = item.area ? ` (${item.area})` : '';
        lines.push(`  ${prefix} ${item.id}${loc}`);
      }
      lines.push('');
    }

    if (recap.perDay.length > 0) {
      lines.push('Per day:');
      for (const d of recap.perDay) {
        lines.push(`  ${d.date}: ${d.count}`);
      }
    }

    navigator.clipboard.writeText(lines.join('\n')).catch(err => console.error('copy failed', err));
  };

  if (loading) {
    return (
      <div className="recap-overlay">
        <div className="recap-panel">
          <div className="recap-head">
            <h2>This week</h2>
            <button onClick={onClose} aria-label="Close">×</button>
          </div>
          <div className="recap-body">Loading…</div>
        </div>
      </div>
    );
  }

  if (!recap || recap.total === 0) {
    return (
      <div className="recap-overlay">
        <div className="recap-panel">
          <div className="recap-head">
            <h2>This week</h2>
            <button onClick={onClose} aria-label="Close">×</button>
          </div>
          <div className="recap-body">
            <p className="muted">Nothing collected in the last {days} days.</p>
            <p className="muted small">The change log tracks what you collect. Enable it in Settings → Advanced.</p>
          </div>
        </div>
      </div>
    );
  }

  const delta = recap.progressEnd !== undefined && recap.progressStart !== undefined
    ? (recap.progressEnd - recap.progressStart).toFixed(0)
    : null;

  return (
    <div className="recap-overlay" onClick={onClose}>
      <div className="recap-panel" onClick={e => e.stopPropagation()}>
        <div className="recap-head">
          <h2>This week</h2>
          <button onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="recap-body">
          <div className="recap-headline">
            <strong>{recap.total} new</strong>
            {delta && <span className="muted"> (+{delta}%)</span>}
          </div>

          {recap.perDay.length > 0 && (
            <div className="recap-chart">
              {recap.perDay.map(d => {
                const max = Math.max(...recap.perDay.map(x => x.count));
                const height = (d.count / max) * 100;
                return (
                  <div key={d.date} className="recap-bar" title={`${d.date}: ${d.count}`}>
                    <div className="recap-bar-fill" style={{ height: `${height}%` }} />
                    <span className="recap-bar-label">{d.count}</span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="recap-groups">
            {recap.byCategory.map(cat => (
              <details key={cat.category} open={recap.byCategory.length <= 3}>
                <summary>
                  <strong>{cat.category}</strong> <span className="muted">({cat.items.length})</span>
                </summary>
                <ul>
                  {cat.items.map(item => (
                    <li key={item.id}>
                      {item.manual ? '✓' : '●'} {item.id.split('.')[1] ?? item.id}
                      {item.area && <span className="muted"> ({item.area})</span>}
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>

          <div className="recap-actions">
            <button onClick={copyAsText}>Copy as text</button>
          </div>
        </div>
      </div>
    </div>
  );
}
