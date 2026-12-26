import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AdminQrScanner } from "@/components/canteen/AdminQrScanner";
import { encodeOrderQrPayload, type CanteenOrder } from "@/lib/canteen";

const mockOrder: CanteenOrder = {
  id: "order-1",
  token_number: "#KCET-101",
  qr_secret: "secret-xyz",
  roll_number: "23CS045",
  source: "student",
  items: [{ menu_item_id: "m1", name: "Chicken Biryani", price: 110, quantity: 1 }],
  total_amount: 110,
  status: "COLLECTED",
  created_at: new Date().toISOString(),
};

describe("AdminQrScanner mobile & anti-fraud behavior", () => {
  it("renders Start Camera and Stop Camera buttons, verifies QR JSON, and blocks duplicate scans", async () => {
    const seen = new Set<string>();
    const onVerify = vi.fn(async (raw: string) => {
      const parsed = JSON.parse(raw) as { token: string; secret: string };
      if (seen.has(parsed.token)) {
        return {
          outcome: "already_collected" as const,
          message: "ALREADY COLLECTED!",
          order: mockOrder,
        };
      }
      seen.add(parsed.token);
      return {
        outcome: "collected" as const,
        message: `Verified ${parsed.token} — Hand over meal!`,
        order: mockOrder,
      };
    });

    render(<AdminQrScanner onVerify={onVerify} />);

    expect(screen.getByRole("button", { name: /start camera/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /stop camera/i })).toBeDisabled();
    expect(screen.queryByText(/Ready to scan/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    const qrPayload = encodeOrderQrPayload("#KCET-101", "secret-xyz");
    const input = screen.getByPlaceholderText(/#KCET-101/i);

    // First scan -> green success card
    fireEvent.change(input, { target: { value: qrPayload } });
    fireEvent.click(screen.getByRole("button", { name: /verify/i }));
    await waitFor(() =>
      expect(screen.getByText(/Verified #KCET-101 — Hand over meal!/i)).toBeInTheDocument(),
    );

    // Second scan of same order -> red ALREADY COLLECTED! alert
    fireEvent.change(input, { target: { value: qrPayload } });
    fireEvent.click(screen.getByRole("button", { name: /verify/i }));
    await waitFor(() => expect(screen.getByText(/ALREADY COLLECTED!/i)).toBeInTheDocument());
    expect(screen.getByText(/Anti-fraud block/i)).toBeInTheDocument();
  });
});
