// Simulated amiibo scan dialog: grants the amiibo masks by writing to live memory.
// Shows two mask slots with Grant buttons. Checks availability before showing the dialog.
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api } from './api';

interface MaskStatus {
  granted: boolean;
  granting: boolean;
  error?: string;
}

export function AmiiboGrantDialog({ onClose }: { onClose: () => void }) {
  const [available, setAvailable] = useState<{ available: boolean; reason?: string; heldMask?: number } | null>(null);
  const [masks, setMasks] = useState<[MaskStatus, MaskStatus]>([
    { granted: false, granting: false },
    { granted: false, granting: false },
  ]);

  useEffect(() => {
    void api.checkAmiiboGrantAvailable().then(setAvailable);
  }, []);

  const grantMask = async (n: 0 | 1) => {
    setMasks(prev => {
      const next: [MaskStatus, MaskStatus] = [...prev];
      next[n] = { ...next[n], granting: true, error: undefined };
      return next;
    });

    const result = await api.grantAmiiboMask(n);

    setMasks(prev => {
      const next: [MaskStatus, MaskStatus] = [...prev];
      next[n] = {
        granted: result.ok,
        granting: false,
        error: result.ok ? undefined : result.reason,
      };
      return next;
    });
  };

  const maskName = (n: number) => n === 0 ? 'Fairy-Kid Mask' : 'Princess Mask';
  const amiiboName = (n: number) => n === 0 ? 'Young Link amiibo' : 'Young Zelda amiibo';
  const heldMask = available?.heldMask;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-panel border border-line rounded-lg shadow-xl max-w-md w-full mx-4"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-line">
          <h2 className="text-2 font-semibold">Simulated amiibo scan</h2>
          <button
            className="flex items-center justify-center w-6 h-6 rounded transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={16} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 flex flex-col gap-4">
          {!available ? (
            <p className="text-1 text-muted">Checking availability…</p>
          ) : !available.available ? (
            <div className="flex flex-col gap-2">
              <p className="text-1 text-red-400">{available.reason}</p>
              <p className="text-1 text-muted">
                Live tracking must be located and the game must be running to grant amiibo masks.
              </p>
            </div>
          ) : (
            <>
              <p className="text-1 text-muted">
                Scan an amiibo to swap masks. The mask appears straight away without reloading.
              </p>
              {heldMask !== undefined && (
                <p className="text-1">
                  <span className="text-muted">Currently held:</span> <span className="font-medium">{maskName(heldMask)}</span>
                </p>
              )}
              <div className="flex flex-col gap-3">
                {([0, 1] as const).map(n => (
                  <div key={n} className="flex items-center justify-between gap-3 p-3 border border-line rounded-md">
                    <div className="flex-1">
                      <span className="text-1 font-medium">{maskName(n)}</span>
                      {heldMask === n && (
                        <span className="ml-2 text-0 text-muted">● Held</span>
                      )}
                      {masks[n].granted && (
                        <span className="ml-2 text-0 text-green-400">✓ Granted</span>
                      )}
                      {masks[n].error && (
                        <p className="text-0 text-red-400 mt-1">{masks[n].error}</p>
                      )}
                    </div>
                    <button
                      className="px-3 py-1.5 rounded-md text-1 text-bg bg-accent transition-colors duration-150 hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() => void grantMask(n)}
                      disabled={masks[n].granting || masks[n].granted}
                    >
                      {masks[n].granting ? 'Scanning…' : masks[n].granted ? 'Granted' : `Scan ${amiiboName(n)}`}
                    </button>
                  </div>
                ))}
              </div>
              <p className="text-0 text-muted">
                The game saves the change on its next save. Check the mask menu in-game to confirm.
              </p>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end px-4 py-3 border-t border-line">
          <button
            className="px-4 py-2 rounded-md text-1 text-text border border-line transition-colors duration-150 hover:bg-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
