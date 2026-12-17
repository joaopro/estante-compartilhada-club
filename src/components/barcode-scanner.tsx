import { useEffect, useRef, useState } from "react";

import { isValidIsbn, normalizeIsbn } from "@/lib/isbn";

/** Live camera view that reports the first book barcode it reads. */
export function BarcodeScanner({ onDetected, continuous = false, enabled = true }: { onDetected: (isbn: string) => void; continuous?: boolean; enabled?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const [error, setError] = useState<string | null>(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const [sound, setSound] = useState(false);
  const [vibration, setVibration] = useState(true);
  const feedbackRef = useRef({ sound, vibration });
  feedbackRef.current = { sound, vibration };
  const [lastCode, setLastCode] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let lastDetected: string | null = null;
    let stop: (() => void) | undefined;

    void (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const video = videoRef.current;
        if (cancelled || !video) return;
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: "environment" } },
          video,
          (result, _error, scannerControls) => {
            const text = result?.getText();
            if (!enabledRef.current || !text || !isValidIsbn(text)) return;
            const isbn = normalizeIsbn(text);
            if (isbn === lastDetected) return;
            lastDetected = isbn;
            if (!continuous) scannerControls.stop();
            setLastCode(isbn);
            if (feedbackRef.current.vibration) navigator.vibrate?.(70);
            if (feedbackRef.current.sound) {
              try {
                const audio = new AudioContext();
                const oscillator = audio.createOscillator();
                const gain = audio.createGain();
                oscillator.frequency.value = 880;
                gain.gain.value = 0.07;
                oscillator.connect(gain);
                gain.connect(audio.destination);
                oscillator.start();
                oscillator.stop(audio.currentTime + 0.1);
                oscillator.onended = () => { void audio.close(); };
              } catch { /* Sound is optional on browsers without audio support. */ }
            }
            onDetectedRef.current(isbn);
          },
        );
        stop = () => controls.stop();
        if (cancelled) controls.stop();
      } catch {
        if (!cancelled) {
          setError(
            "Não consegui abrir a câmera. Libere o acesso à câmera no navegador ou digite o código.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      stop?.();
    };
  }, [continuous]);

  if (error) {
    return (
      <p role="alert" className="rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
        {error}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-xl border-2 border-gold/50 bg-foreground">
        <video ref={videoRef} muted playsInline className="aspect-video w-full object-cover" />
        <div aria-hidden="true" className="scanner-frame pointer-events-none absolute inset-x-8 top-1/4 h-1/2 rounded-lg border-2 border-gold">
          <span className="absolute inset-x-2 top-1/2 h-0.5 bg-rubric shadow-sm" />
        </div>
        <p className="absolute inset-x-0 bottom-0 bg-foreground/80 px-3 py-2 text-center text-xs text-background">
          {lastCode ? `ISBN reconhecido: ${lastCode}` : "Aponte para o código de barras atrás do livro"}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> Som ao reconhecer</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={vibration} onChange={(e) => setVibration(e.target.checked)} /> Vibração</label>
        <span className="text-[10px]">Conforme o suporte do navegador.</span>
      </div>
    </div>
  );
}
