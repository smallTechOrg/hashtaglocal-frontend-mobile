import { ISSUE_TYPES } from "@/constants/issueTypes";
import { EscalationChannel } from "@/models/Issue";
import { issueShareUrl } from "@/utils/Share";

/**
 * The issue locality's WhatsApp complaint line, or null when it has none for this issue type.
 * The backend chooses it (by #locality and issue type); Ops edits the numbers on the Ops Dashboard.
 */
export const whatsAppChannel = (
  channels: EscalationChannel[] | null | undefined
): EscalationChannel | null =>
  // An Indian mobile number as wa.me wants it: 91, then 10 digits starting with 6 to 9.
  channels?.find((c) => c.platform === "WHATSAPP" && /^91[6-9]\d{9}$/.test(c.address)) ?? null;

export interface WhatsAppReport {
  issueId: number;
  issueType: string;
  description?: string;
  locationName?: string;
  lat: number;
  lng: number;
}

const issueTypeLabel = (issueType: string) =>
  ISSUE_TYPES.find((t) => t.id === issueType.toUpperCase())?.label ?? issueType;

/**
 * The complaint text to send. The issue link comes first: WhatsApp previews the first link
 * in a message, and the issue's share page gives that preview the issue's photo. A link is
 * the only way to include the photo, because WhatsApp's click-to-chat carries text only.
 */
export const buildWhatsAppReport = (report: WhatsAppReport): string => {
  const lines = [
    `Civic complaint: ${issueTypeLabel(report.issueType)}`,
    `Photo and details: ${issueShareUrl(report.issueId)}`,
  ];

  const description = report.description?.trim();
  if (description) lines.push("", description);

  lines.push("");
  const locationName = report.locationName?.trim();
  if (locationName && locationName !== "Unknown") {
    lines.push(`Location: ${locationName}`);
  }
  lines.push(
    `Map: https://www.google.com/maps/search/?api=1&query=${report.lat.toFixed(6)},${report.lng.toFixed(6)}`
  );

  lines.push("", "Please look into this. Reported through the #local app.");
  return lines.join("\n");
};

/** A wa.me link that opens a chat with the number, the message already typed. */
export const whatsAppChatUrl = (number: string, message: string): string =>
  `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
