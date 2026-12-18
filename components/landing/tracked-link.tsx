"use client";

import Link from "next/link";
import { trackLandingEvent } from "./tracker";

interface TrackedLinkProps extends React.ComponentProps<typeof Link> {
  trackEvent?: "click" | "signup";
}

export function TrackedLink({ trackEvent = "click", onClick, ...props }: TrackedLinkProps) {
  return (
    <Link
      {...props}
      onClick={(e) => {
        trackLandingEvent(trackEvent);
        onClick?.(e);
      }}
    />
  );
}
