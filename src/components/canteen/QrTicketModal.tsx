import { QRCodeSVG } from "qrcode.react";
import { CheckCircle2, Copy, Ticket, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  encodeOrderQrPayload,
  formatRupees,
  isOrderCancellable,
  type CanteenOrder,
} from "@/lib/canteen";

interface QrTicketModalProps {
  order: CanteenOrder | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCancel?: (order: CanteenOrder) => Promise<void>;
  cancelling?: boolean;
}

export function QrTicketModal({
  order,
  open,
  onOpenChange,
  onCancel,
  cancelling = false,
}: QrTicketModalProps) {
  if (!order) return null;

  const qrValue = encodeOrderQrPayload(order.token_number, order.qr_secret);
  const cancelled = order.status === "CANCELLED";

  const copyToken = async () => {
    try {
      await navigator.clipboard.writeText(order.token_number);
      toast.success(`Copied ${order.token_number}`);
    } catch {
      toast.info(`Order Token: ${order.token_number}`);
    }
  };

  const statusLabel = cancelled
    ? "CANCELLED"
    : order.status === "COLLECTED"
      ? "COLLECTED"
      : order.status === "READY"
        ? "READY FOR PICKUP"
        : "PAID · PREPARING";

  const statusStyle = cancelled
    ? "bg-destructive text-destructive-foreground"
    : order.status === "COLLECTED"
      ? "bg-muted text-muted-foreground"
      : order.status === "READY"
        ? "bg-status-ready text-brand-orange-foreground"
        : "bg-status-preparing text-foreground";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm overflow-hidden border-0 bg-kiosk-bg p-4 text-kiosk-foreground sm:rounded-3xl">
        <DialogHeader className="sr-only">
          <DialogTitle>KCET Canteen Pickup Pass {order.token_number}</DialogTitle>
        </DialogHeader>

        <div className="overflow-hidden rounded-2xl bg-card text-card-foreground shadow-2xl">
          <div className="kcet-ticket-header px-5 py-4 text-brand-orange-foreground">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase opacity-90">
                <Ticket className="h-4 w-4" />
                KCET Pickup Pass
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusStyle}`}>
                {statusLabel}
              </span>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <p className="font-mono text-3xl font-bold tracking-tight">{order.token_number}</p>
              <span className="font-mono text-xs opacity-90">{order.roll_number}</span>
            </div>
          </div>

          {cancelled ? (
            <div className="flex flex-col items-center px-5 py-7 text-center" role="status">
              <XCircle className="h-12 w-12 text-destructive" aria-hidden="true" />
              <p className="mt-3 font-display text-lg font-extrabold text-destructive">
                Order Cancelled &amp; Stock Restored
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                This QR pass is invalid and cannot be collected.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center px-5 py-5">
              <div className="rounded-2xl border-2 border-dashed border-border bg-card p-3.5 shadow-inner">
                <QRCodeSVG value={qrValue} size={184} level="M" />
              </div>
              <p className="mt-2.5 text-center text-xs text-muted-foreground">
                Show this QR pass at the KCET Canteen pickup counter
              </p>
            </div>
          )}

          <div className="kcet-ticket-divider mx-0" />

          <div className="space-y-2 px-5 py-4">
            <ul className="space-y-1.5 text-sm">
              {order.items.map((item) => (
                <li key={item.menu_item_id} className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">
                    {item.name} × {item.quantity}
                  </span>
                  <span className="font-semibold">{formatRupees(item.price * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-border pt-2.5">
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                  cancelled ? "text-destructive" : "text-status-veg"
                }`}
              >
                {cancelled ? (
                  <XCircle className="h-4 w-4" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {cancelled ? "Payment cancelled" : "UPI Paid"}
              </span>
              <span className="font-display text-lg font-extrabold">
                {formatRupees(order.total_amount)}
              </span>
            </div>
          </div>
        </div>

        {isOrderCancellable(order.status) && onCancel && (
          <Button
            type="button"
            variant="destructive"
            className="mt-1 w-full font-bold"
            disabled={cancelling}
            onClick={() => void onCancel(order)}
          >
            <XCircle className="mr-1.5 h-4 w-4" />
            {cancelling ? "Cancelling & Restoring Stock..." : "Cancel Order"}
          </Button>
        )}

        <div className="mt-1 flex gap-2">
          <Button type="button" variant="secondary" className="flex-1" onClick={copyToken}>
            <Copy className="mr-1.5 h-4 w-4" />
            Copy Token
          </Button>
          <Button type="button" className="flex-1" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
