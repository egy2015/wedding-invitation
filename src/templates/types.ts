import type { InvitationContent } from "@/features/invitations/content";
import type { Theme } from "./themes";

export type TemplateGuest = {
  name: string;
  partnerName: string | null;
  allowedGuestCount: number;
  rsvpStatus: "attending" | "not_attending" | null;
  attendanceCount: number | null;
  wish: string | null;
};

export type TemplateProps = {
  slug: string;
  content: InvitationContent;
  /** Present when a personal URL or this browser's RSVP cookie matches. */
  guest: TemplateGuest | null;
  token: string | null;
  /** Owner preview of a draft: RSVP is disabled. */
  preview: boolean;
  /** Resolved theme (code defaults + CMS overrides). */
  theme: Theme;
  /** Render already opened, without the cover (archive screenshot). */
  startOpen?: boolean;
};
