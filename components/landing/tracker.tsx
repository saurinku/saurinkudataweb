"use client";

import { useEffect } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api/v1";

export function LandingTracker() {
  useEffect(() => {
    fetch(`${API_BASE}/settings/landing/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "view" }),
    }).catch(() => {});
  }, []);
  return null;
}

export async function trackLandingEvent(event: "click" | "signup") {
  try {
    await fetch(`${API_BASE}/settings/landing/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event }),
    });
  } catch {
    // ignore tracking errors
  }
}
