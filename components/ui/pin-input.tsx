"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface PinInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "onChange" | "maxLength"
  > {
  value: string;
  onValueChange: (value: string) => void;
  maxLength?: number;
}

/**
 * PIN field for controlled forms. It uses a plain text input on purpose:
 * browsers do not treat it as a password field, so the password manager
 * does not offer saved emails for the field above it. The digits are hidden
 * with a bullet overlay until the user taps the eye button.
 */
const PinInput = React.forwardRef<HTMLInputElement, PinInputProps>(
  ({ value, onValueChange, maxLength = 4, className, id, placeholder, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false);
    const label = visible ? "Hide PIN" : "Show PIN";

    return (
      <div className="relative">
        <Input
          {...props}
          ref={ref}
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={maxLength}
          value={value}
          placeholder={placeholder}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, maxLength);
            onValueChange(digits);
          }}
          className={cn(
            "pr-12 tracking-[0.35em] placeholder:tracking-normal",
            !visible && "text-transparent caret-transparent selection:bg-transparent",
            className,
          )}
        />
        {!visible && value.length > 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm tracking-[0.35em] text-foreground"
          >
            {"•".repeat(value.length)}
          </span>
        )}
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={label}
          aria-pressed={visible}
          title={label}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    );
  },
);
PinInput.displayName = "PinInput";

export { PinInput };
