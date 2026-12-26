import { useState } from "react";
import { QrCode, Star, MessageSquarePlus, XCircle } from "lucide-react";
import { toast } from "sonner";
import { db } from "@/lib/local-db";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatRupees,
  isOrderCancellable,
  type CanteenFeedback,
  type CanteenOrder,
} from "@/lib/canteen";

interface StudentOrdersListProps {
  orders: CanteenOrder[];
  onOpenTicket: (order: CanteenOrder) => void;
  onCancelOrder: (order: CanteenOrder) => Promise<void>;
  cancellingToken: string | null;
}

export function StudentOrdersList({
  orders,
  onOpenTicket,
  onCancelOrder,
  cancellingToken,
}: StudentOrdersListProps) {
  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
        <p className="font-display text-lg font-bold text-foreground">No orders yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Add dishes from the menu and complete UPI payment to get your QR pickup pass.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {orders.map((order) => {
        const cancelled = order.status === "CANCELLED";
        const badgeClass = cancelled
          ? "bg-destructive text-destructive-foreground"
          : order.status === "READY"
            ? "bg-status-ready text-brand-orange-foreground"
            : order.status === "COLLECTED"
              ? "bg-muted text-muted-foreground"
              : "bg-status-preparing text-foreground";
        return (
          <div
            key={order.id}
            className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-sm"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xl font-bold text-foreground">
                  {order.token_number}
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeClass}`}>
                  {order.status}
                </span>
              </div>
              {cancelled && (
                <p className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs font-bold text-destructive">
                  Order Cancelled &amp; Stock Restored
                </p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                {new Date(order.created_at).toLocaleString()}
              </p>
              <ul className="mt-3 space-y-1 text-sm text-foreground">
                {order.items.map((item) => (
                  <li key={item.menu_item_id} className="flex justify-between">
                    <span>
                      {item.name} × {item.quantity}
                    </span>
                    <span className="font-medium">{formatRupees(item.price * item.quantity)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 space-y-2 border-t border-border pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-lg font-extrabold">
                  {formatRupees(order.total_amount)}
                </span>
                <Button type="button" size="sm" onClick={() => onOpenTicket(order)}>
                  <QrCode className="mr-1.5 h-4 w-4" />
                  {cancelled ? "View Order" : "Show QR Pass"}
                </Button>
              </div>
              {isOrderCancellable(order.status) && (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  className="w-full font-bold"
                  disabled={cancellingToken === order.token_number}
                  onClick={() => void onCancelOrder(order)}
                >
                  <XCircle className="mr-1.5 h-4 w-4" />
                  {cancellingToken === order.token_number ? "Cancelling..." : "Cancel Order"}
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface StudentFeedbackSectionProps {
  userId: string;
  rollNumber: string;
  recentToken?: string | undefined;
  feedbackList: CanteenFeedback[];
  onSubmitted: () => void;
}

export function StudentFeedbackSection({
  userId,
  rollNumber,
  recentToken,
  feedbackList,
  onSubmitted,
}: StudentFeedbackSectionProps) {
  const [rating, setRating] = useState(5);
  const [orderToken, setOrderToken] = useState(recentToken ?? "");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1 || rating > 5) {
      toast.error("Please select a 1 to 5 star rating");
      return;
    }
    if (!comment.trim()) {
      toast.error("Please write a short comment about your meal");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await db.from("canteen_feedback").insert({
        user_id: userId,
        roll_number: rollNumber,
        order_token: orderToken.trim() || null,
        rating,
        comment: comment.trim(),
      });
      if (error) throw new Error(error.message);
      toast.success("Thanks for rating KCET Canteen!");
      setComment("");
      onSubmitted();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save feedback");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <MessageSquarePlus className="h-5 w-5 text-brand-orange" />
          <h3 className="font-display text-lg font-extrabold">Rate Today&apos;s Meal</h3>
        </div>

        <div>
          <Label>Your Rating</Label>
          <div className="mt-2 flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                aria-label={`${star} star${star > 1 ? "s" : ""}`}
                className="rounded-lg p-1 transition-transform hover:scale-110"
              >
                <Star
                  className={`h-8 w-8 ${
                    star <= rating
                      ? "fill-brand-orange text-brand-orange"
                      : "text-muted-foreground/40"
                  }`}
                />
              </button>
            ))}
            <span className="ml-2 font-display text-sm font-bold text-foreground">
              {rating} / 5
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="fb-token">Order Token (optional)</Label>
          <Input
            id="fb-token"
            placeholder="#KCET-101"
            value={orderToken}
            onChange={(e) => setOrderToken(e.target.value)}
            className="font-mono"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="fb-comment">Review Comment</Label>
          <Textarea
            id="fb-comment"
            rows={3}
            maxLength={500}
            placeholder="How was the taste, portion size, and pickup speed?"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            required
          />
        </div>

        <Button type="submit" disabled={submitting} className="w-full font-bold">
          {submitting ? "Submitting..." : "Submit Feedback"}
        </Button>
      </form>

      <div className="space-y-3">
        <h3 className="font-display text-lg font-extrabold">Your Past Reviews</h3>
        {feedbackList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
            You haven&apos;t submitted any reviews yet.
          </div>
        ) : (
          feedbackList.map((fb) => (
            <div key={fb.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${
                        i < fb.rating
                          ? "fill-brand-orange text-brand-orange"
                          : "text-muted-foreground/30"
                      }`}
                    />
                  ))}
                </div>
                {fb.order_token && (
                  <span className="font-mono text-xs font-semibold text-brand-purple">
                    {fb.order_token}
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm text-foreground">{fb.comment}</p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {new Date(fb.created_at).toLocaleString()}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}