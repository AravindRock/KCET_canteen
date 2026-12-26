import { ShoppingBag, Minus, Plus, Smartphone, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { formatRupees, type MenuItem } from "@/lib/canteen";
import { MenuItemImage } from "@/components/canteen/MenuItemImage";

export interface CartEntry {
  item: MenuItem;
  quantity: number;
}

interface CartDrawerProps {
  entries: CartEntry[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onIncrement: (item: MenuItem) => void;
  onDecrement: (itemId: string) => void;
  onRemove: (itemId: string) => void;
  onClear: () => void;
  onCompleteUpi: () => void;
  paying: boolean;
  isSignedIn: boolean;
  kiosk?: boolean;
}

export function CartDrawer({
  entries,
  open,
  onOpenChange,
  onIncrement,
  onDecrement,
  onRemove,
  onClear,
  onCompleteUpi,
  paying,
  isSignedIn,
  kiosk = false,
}: CartDrawerProps) {
  const totalCount = entries.reduce((sum, e) => sum + e.quantity, 0);
  const totalPrice = entries.reduce((sum, e) => sum + e.item.price * e.quantity, 0);

  if (totalCount === 0) return null;

  const paymentLabel = paying
    ? kiosk
      ? "Processing Payment..."
      : "Processing UPI Payment..."
    : kiosk
      ? `Complete Payment & Generate QR · ${formatRupees(totalPrice)}`
      : isSignedIn
        ? `Complete UPI Payment · ${formatRupees(totalPrice)}`
        : "Sign In with Roll No to Pay";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <div className="fixed inset-x-0 bottom-4 z-40 mx-auto max-w-2xl px-4">
        <SheetTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between rounded-2xl bg-brand-orange px-5 py-3.5 text-brand-orange-foreground shadow-xl transition-transform hover:scale-[1.01] active:scale-[0.99]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-kiosk-bg/20 font-mono text-sm font-bold">
                {totalCount}
              </span>
              <div className="text-left">
                <p className="text-xs font-semibold opacity-90">
                  {kiosk ? "Kiosk Takeout Box" : "Takeout Box"}
                </p>
                <p className="font-display text-lg leading-tight font-extrabold">
                  {formatRupees(totalPrice)}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-card px-4 py-2 text-sm font-bold text-foreground shadow-sm">
              <ShoppingBag className="h-4 w-4 text-brand-orange" />
              View Box &amp; Pay
            </span>
          </button>
        </SheetTrigger>
      </div>

      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center justify-between pr-6">
            <SheetTitle className="font-display text-xl font-extrabold">
              {kiosk ? "Kiosk Takeout Box" : "Takeout Box"} ({totalCount})
            </SheetTitle>
            <Button type="button" variant="ghost" size="sm" onClick={onClear} disabled={paying}>
              <Trash2 className="mr-1 h-4 w-4" />
              Clear
            </Button>
          </div>
        </SheetHeader>

        <div className="flex-1 space-y-3 overflow-y-auto py-4">
          {entries.map(({ item, quantity }) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <MenuItemImage
                  imageUrl={item.image_url}
                  name={item.name}
                  className="h-12 w-12 shrink-0 rounded-lg"
                />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatRupees(item.price)} each · {item.stock} left
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="h-8 w-8 rounded-lg"
                  onClick={() => onDecrement(item.id)}
                  disabled={paying}
                  aria-label={`Decrease ${item.name}`}
                >
                  <Minus className="h-3.5 w-3.5" />
                </Button>
                <span className="w-6 text-center font-mono text-sm font-bold">{quantity}</span>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="h-8 w-8 rounded-lg"
                  disabled={paying || quantity >= item.stock}
                  onClick={() => onIncrement(item)}
                  aria-label={`Increase ${item.name}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-destructive"
                  onClick={() => onRemove(item.id)}
                  disabled={paying}
                  aria-label={`Remove ${item.name} from box`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex items-center justify-between text-base">
            <span className="font-semibold text-muted-foreground">Total (test mode, no real payment)</span>
            <span className="font-display text-2xl font-extrabold text-foreground">
              {formatRupees(totalPrice)}
            </span>
          </div>
          <Button
            type="button"
            size="lg"
            disabled={paying}
            onClick={onCompleteUpi}
            className="h-auto w-full rounded-xl bg-brand-purple px-3 py-3 text-base font-bold text-brand-purple-foreground hover:bg-brand-purple/90"
          >
            <Smartphone className="mr-2 h-5 w-5 shrink-0" />
            <span className="text-wrap">{paymentLabel}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={paying}
            onClick={() => {
              onClear();
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            One combined token and QR pickup pass is issued for the whole box.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
