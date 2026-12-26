import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { db } from "@/lib/local-db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isValidRollNumber, normalizeRollNumber, rollNoToEmail } from "@/lib/canteen";
import { registerStudentFn } from "@/lib/canteen.functions";

interface StudentAuthPanelProps {
  onAuthenticated?: () => void;
}

export function StudentAuthPanel({ onAuthenticated }: StudentAuthPanelProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [rollNo, setRollNo] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const registerStudent = useServerFn(registerStudentFn);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRoll = normalizeRollNumber(rollNo);
    if (!isValidRollNumber(cleanRoll)) {
      toast.error("Enter a valid Roll Number (e.g., 26UIT045)");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    setBusy(true);
    try {
      const email = rollNoToEmail(cleanRoll);
      if (mode === "register") {
        await registerStudent({ data: { rollNo: cleanRoll, password } });
      }
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) {
        toast.error(
          mode === "login"
            ? "Invalid Roll Number or password. New student? Switch to Register."
            : error.message,
        );
        return;
      }
      toast.success(mode === "register" ? `Welcome to KCET Canteen, ${cleanRoll}!` : `Signed in as ${cleanRoll}`);
      onAuthenticated?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-extrabold text-foreground">
            {mode === "login" ? "Student Sign In" : "Student Registration"}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Use your KCET Roll Number and password.
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          {mode === "login" ? <KeyRound className="h-5 w-5" /> : <UserCheck className="h-5 w-5" />}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-muted p-1">
        <button
          type="button"
          onClick={() => setMode("login")}
          className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
            mode === "login"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => setMode("register")}
          className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
            mode === "register"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Register
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="kcet-roll">Roll Number</Label>
          <Input
            id="kcet-roll"
            placeholder="e.g., 23CS045"
            value={rollNo}
            onChange={(e) => setRollNo(e.target.value.toUpperCase())}
            autoComplete="username"
            required
            className="font-mono uppercase"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="kcet-password">Password</Label>
          <Input
            id="kcet-password"
            type="password"
            placeholder={mode === "login" ? "Given password" : "Minimum 6 characters"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
            minLength={6}
          />
        </div>

        <Button type="submit" disabled={busy} className="w-full font-bold">
          {busy ? "Please wait..." : mode === "login" ? "Sign In with Roll Number" : "Create Student Account"}
        </Button>
      </form>
    </div>
  );
}