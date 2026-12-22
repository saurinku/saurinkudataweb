"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Megaphone, X } from "lucide-react";
import { api } from "@/lib/api";

export interface ActiveAnnouncement {
  id: string;
  title: string;
  body: string;
  tone: "PROMO" | "INFO" | "WARNING" | "OUTAGE";
  displayType: "BANNER" | "OVERLAY" | "SIDE";
  imageUrl: string | null;
  videoUrl: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  hideAfterDismiss: boolean;
}

const TONE_STYLES: Record<
  ActiveAnnouncement["tone"],
  {
    wrap: string;
    border: string;
    icon: string;
    cta: string;
    Icon: typeof Megaphone;
  }
> = {
  PROMO: {
    wrap: "border-emerald-500/25 bg-emerald-500/[0.07]",
    border: "border-emerald-500/30",
    icon: "bg-brand-gradient text-white shadow-md shadow-emerald-600/25",
    cta: "bg-emerald-600 text-white hover:bg-emerald-700",
    Icon: Megaphone,
  },
  INFO: {
    wrap: "border-sky-500/25 bg-sky-500/[0.07]",
    border: "border-sky-500/30",
    icon: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
    cta: "bg-sky-600 text-white hover:bg-sky-700",
    Icon: Megaphone,
  },
  WARNING: {
    wrap: "border-amber-500/30 bg-amber-500/[0.08]",
    border: "border-amber-500/35",
    icon: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
    cta: "bg-amber-600 text-white hover:bg-amber-700",
    Icon: AlertTriangle,
  },
  OUTAGE: {
    wrap: "border-rose-500/30 bg-rose-500/[0.08]",
    border: "border-rose-500/35",
    icon: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
    cta: "bg-rose-600 text-white hover:bg-rose-700",
    Icon: AlertTriangle,
  },
};

/**
 * Share pages (Google Drive, YouTube, Vimeo) are HTML documents, not media
 * files, so <video src> cannot play them. Turn them into embeddable players.
 */
type ResolvedVideo =
  | { embed: true; src: string; player: "drive" | "youtube" | "vimeo" }
  | { embed: false; src: string };

function resolveVideo(url: string): ResolvedVideo {
  const drive =
    url.match(/drive\.google\.com\/file\/d\/([\w-]{10,})/i) ??
    url.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([\w-]{10,})/i);
  if (drive)
    return {
      embed: true,
      player: "drive",
      src: `https://drive.google.com/file/d/${drive[1]}/preview`,
    };

  const youtube = url.match(
    /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{6,})/i,
  );
  if (youtube)
    return { embed: true, player: "youtube", src: `https://www.youtube.com/embed/${youtube[1]}` };

  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeo)
    return { embed: true, player: "vimeo", src: `https://player.vimeo.com/video/${vimeo[1]}` };

  return { embed: false, src: url };
}

type MediaSize = "banner" | "overlay" | "side";

const MEDIA_HEIGHTS: Record<MediaSize, string> = {
  banner: "mt-3 max-h-56",
  overlay: "max-h-64",
  side: "max-h-48",
};

function Media({
  announcement,
  size,
}: {
  announcement: ActiveAnnouncement;
  size: MediaSize;
}) {
  const height = MEDIA_HEIGHTS[size];

  if (announcement.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={announcement.imageUrl}
        alt={announcement.title}
        className={`w-full rounded-xl object-cover ${height}`}
      />
    );
  }
  if (announcement.videoUrl) {
    const video = resolveVideo(announcement.videoUrl);
    if (video.embed) {
      // The player draws its own chrome inside the iframe. Google Drive adds a
      // toolbar above the frame, so a 16:9 box would clip the bottom of the
      // video along with its play/seek controls: give it a taller frame.
      const frame = video.player === "drive" ? "aspect-[4/3] max-w-lg" : "aspect-video max-w-xl";
      return (
        <div
          className={`w-full overflow-hidden rounded-xl border border-border/50 bg-black ${frame}`}
        >
          <iframe
            src={video.src}
            title={announcement.title}
            className="h-full w-full"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
      );
    }
    return (
      <video
        src={video.src}
        controls
        playsInline
        preload="metadata"
        className={`w-full rounded-xl bg-black ${height}`}
      />
    );
  }
  return null;
}

function Cta({
  announcement,
  tone,
}: {
  announcement: ActiveAnnouncement;
  tone: (typeof TONE_STYLES)[ActiveAnnouncement["tone"]];
}) {
  const { ctaUrl, ctaLabel } = announcement;
  if (!ctaUrl || !ctaLabel) return null;

  const className = `inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${tone.cta}`;

  if (/^https?:\/\//i.test(ctaUrl)) {
    return (
      <a
        href={ctaUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {ctaLabel}
        <ArrowRight className="h-4 w-4" />
      </a>
    );
  }
  return (
    <Link href={ctaUrl} className={className}>
      {ctaLabel}
      <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10"
      title="Close announcement"
      aria-label="Close announcement"
    >
      <X className="h-4 w-4" />
    </button>
  );
}

const DISMISSED_KEY = "saurinku:closed-announcement";

export function AnnouncementBanner() {
  const pathname = usePathname();
  // A closed announcement stays closed for this browser session, so it does
  // not block the dashboard on every reload. The server decides whether it
  // comes back in a new session (hideAfterDismiss) or while it is still live.
  const [dismissedId, setDismissedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      setDismissedId(window.sessionStorage.getItem(DISMISSED_KEY));
    } catch {
      // Private mode or storage blocked: the banner still closes for this view.
    }
  }, []);

  const { data: announcement } = useQuery({
    queryKey: ["announcements", "active"],
    queryFn: async () => {
      const { data } = await api.get("/announcements/active");
      return data.data as ActiveAnnouncement | null;
    },
    staleTime: 60_000,
  });

  const dismiss = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/announcements/${id}/dismiss`);
    },
  });

  if (!announcement || announcement.id === dismissedId) return null;

  const tone = TONE_STYLES[announcement.tone] ?? TONE_STYLES.INFO;
  const Icon = tone.Icon;
  const displayType = announcement.displayType ?? "BANNER";

  const close = () => {
    setDismissedId(announcement.id);
    try {
      window.sessionStorage.setItem(DISMISSED_KEY, announcement.id);
    } catch {
      // Ignore storage errors.
    }
    dismiss.mutate(announcement.id);
  };

  if (displayType === "OVERLAY") {
    // Overlay style: a modal over the dashboard screen only.
    if (pathname !== "/dashboard") return null;

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label={announcement.title}
      >
        <div
          className={`max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border bg-card p-6 shadow-2xl ${tone.border}`}
        >
          <div className="flex items-start gap-4">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone.icon}`}
            >
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold">{announcement.title}</p>
            </div>
            <CloseButton onClose={close} />
          </div>
          <div className="mt-4 space-y-3">
            <Media announcement={announcement} size="overlay" />
            <p className="whitespace-pre-line text-sm text-muted-foreground">
              {announcement.body}
            </p>
            <div className="pt-1">
              <Cta announcement={announcement} tone={tone} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (displayType === "SIDE") {
    // Side style: a floating panel docked to the right edge.
    return (
      <aside
        className={`fixed bottom-6 right-6 z-40 w-[min(24rem,calc(100vw-3rem))] max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border bg-card p-5 shadow-2xl ${tone.border}`}
        aria-label={announcement.title}
      >
        <div className="flex items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone.icon}`}
          >
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">{announcement.title}</p>
          </div>
          <CloseButton onClose={close} />
        </div>
        <div className="mt-3 space-y-3">
          <Media announcement={announcement} size="side" />
          <p className="whitespace-pre-line text-sm text-muted-foreground">
            {announcement.body}
          </p>
          <Cta announcement={announcement} tone={tone} />
        </div>
      </aside>
    );
  }

  // Banner style: a strip at the top of every protected page.
  return (
    <div className={`mb-6 rounded-2xl border p-5 ${tone.wrap}`}>
      <div className="flex items-start gap-4">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone.icon}`}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">{announcement.title}</p>
          <Media announcement={announcement} size="banner" />
          <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
            {announcement.body}
          </p>
          <div className="mt-3">
            <Cta announcement={announcement} tone={tone} />
          </div>
        </div>
        <CloseButton onClose={close} />
      </div>
    </div>
  );
}
