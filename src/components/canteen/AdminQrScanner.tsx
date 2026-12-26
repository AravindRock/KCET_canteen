import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, CheckCircle2, ShieldAlert, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRupees, type CanteenOrder } from "@/lib/canteen";

export interface ScanOutcome {
  outcome: "collected" | "already_collected" | "invalid" | "cancelled";
  message: string;
  order?: CanteenOrder;
}

interface AdminQrScannerProps {
  onVerify: (rawInput: string) => Promise<ScanOutcome>;
}

export function AdminQrScanner({ onVerify }: AdminQrScannerProps) {
  const [manualInput, setManualInput] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ScanOutcome | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const lastScanRef = useRef<{ text: string; time: number }>({ text: "", time: 0 });
  const inFlightRef = useRef(false);

  const runVerification = async (raw: string) => {
    if (!raw.trim() || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    try {
      const res = await onVerify(raw);
      setResult(res);
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const qr = new Html5Qrcode("kcet-qr-reader");
      scannerRef.current = qr;
      setCameraActive(true);
      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const now = Date.now();
          if (decodedText === lastScanRef.current.text && now - lastScanRef.current.time < 2500) {
            return;
          }
          lastScanRef.current = { text: decodedText, time: now };
          void runVerification(decodedText);
        },
        () => {
          // ignore per-frame decode misses
        },
      );
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `Camera unavailable (${err.message}). Use manual token input below.`
          : "Camera unavailable. Use manual token input below.",
      );
    }
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runVerification(manualInput);
    setManualInput("");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-lg font-extrabold">Supplier QR Scanner</h3>
            <p className="text-xs text-muted-foreground">
              Scan a student&apos;s District-style QR pass or enter the token manually.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={cameraActive}
              onClick={() => void startCamera()}
              className="flex-1 sm:flex-none"
            >
              <Camera className="mr-1.5 h-4 w-4" />
              Start Camera
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={!cameraActive}
              onClick={() => void stopCamera()}
              className="flex-1 sm:flex-none"
            >
              <CameraOff className="mr-1.5 h-4 w-4" />
              Stop Camera
            </Button>
          </div>
        </div>

        <div
          id="kcet-qr-reader"
          className="mx-auto min-h-[200px] w-full max-w-xs overflow-hidden rounded-xl border border-dashed border-border bg-muted/40"
        />

        {cameraError && (
          <p className="rounded-lg bg-accent px-3 py-2 text-xs font-medium text-accent-foreground">
            {cameraError}
          </p>
        )}

        <form onSubmit={handleManualSubmit} className="space-y-2 border-t border-border pt-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase">
            Manual Token or QR JSON Fallback
          </p>
          <div className="flex gap-2">
            <Input
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="e.g., #KCET-101 or paste QR JSON"
              className="font-mono"
            />
            <Button type="submit" disabled={busy || !manualInput.trim()}>
              <ScanLine className="mr-1.5 h-4 w-4" />
              Verify
            </Button>
          </div>
        </form>
      </div>

      {result && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h3 className="font-display text-lg font-extrabold">Verification Result</h3>
          <div
            role="alert"
            className={`mt-4 rounded-2xl border-2 p-5 ${
              result.outcome === "collected"
                ? "border-status-ready bg-status-ready/12"
                : "border-destructive bg-destructive/12"
            }`}
          >
            <div className="flex items-center gap-3">
              {result.outcome === "collected" ? (
                <CheckCircle2 className="h-9 w-9 shrink-0 text-status-ready" />
              ) : (
                <ShieldAlert className="h-9 w-9 shrink-0 text-destructive" />
              )}
              <div>
                <p
                  className={`font-display text-xl font-extrabold ${
                    result.outcome === "collected" ? "text-status-ready" : "text-destructive"
                  }`}
                >
                  {result.message}
                </p>
                {result.outcome === "already_collected" && (
                  <p className="text-xs font-semibold text-destructive">
                    Anti-fraud block: Do NOT hand over food again.
                  </p>
                )}
                {result.outcome === "invalid" && (
                  <p className="text-xs font-semibold text-destructive">
                    Verification failed — check the student&apos;s pass and try again.
                  </p>
                )}
              </div>
            </div>

            {result.order && (
              <div className="mt-4 space-y-2 rounded-xl bg-card p-3.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-lg font-bold">{result.order.token_number}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {result.order.roll_number}
                  </span>
                </div>
                <ul className="space-y-1 border-t border-border pt-2">
                  {result.order.items.map((item) => (
                    <li key={item.menu_item_id} className="flex justify-between">
                      <span>
                        {item.name} × {item.quantity}
                      </span>
                      <span className="font-semibold">
                        {formatRupees(item.price * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex justify-between border-t border-border pt-2 font-bold">
                  <span>Total</span>
                  <span>{formatRupees(result.order.total_amount)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
