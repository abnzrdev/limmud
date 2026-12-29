import { useEffect, useState } from "react";
import { Copy, Minus, Square, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauriRuntime } from "../../lib/tauri";

export function WindowControls() {
  const native = isTauriRuntime();
  const [maximized, setMaximized] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!native) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    const reportError = (reason: unknown) => {
      if (!disposed) setError(String(reason instanceof Error ? reason.message : reason));
    };
    const refresh = async () => {
      try {
        const value = await getCurrentWindow().isMaximized();
        if (!disposed) setMaximized(value);
      } catch (reason) {
        reportError(reason);
      }
    };
    void refresh();
    void getCurrentWindow()
      .onResized(() => {
        void refresh();
      })
      .then((stop) => {
        if (disposed) stop();
        else unlisten = stop;
      })
      .catch(reportError);
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [native]);

  async function act(action: "minimize" | "toggleMaximize" | "close") {
    setError(null);
    try {
      const window = getCurrentWindow();
      await window[action]();
      if (action === "toggleMaximize") setMaximized(await window.isMaximized());
    } catch (reason) {
      setError(String(reason instanceof Error ? reason.message : reason));
    }
  }

  if (!native) return null;
  const maximizeLabel = maximized ? "Restore window" : "Maximize window";
  return (
    <div className="window-controls">
      {error && (
        <span className="window-controls-error" role="alert">
          {error}
        </span>
      )}
      <button
        className="window-control"
        type="button"
        aria-label="Minimize window"
        title="Minimize window"
        onClick={() => {
          void act("minimize");
        }}
      >
        <Minus aria-hidden="true" />
      </button>
      <button
        className="window-control"
        type="button"
        aria-label={maximizeLabel}
        title={maximizeLabel}
        onClick={() => {
          void act("toggleMaximize");
        }}
      >
        {maximized ? <Copy aria-hidden="true" /> : <Square aria-hidden="true" />}
      </button>
      <button
        className="window-control window-control--close"
        type="button"
        aria-label="Close window"
        title="Close window"
        onClick={() => {
          void act("close");
        }}
      >
        <X aria-hidden="true" />
      </button>
    </div>
  );
}
