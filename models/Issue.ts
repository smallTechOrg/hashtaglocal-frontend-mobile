import { GovPortalData } from './GovPortalData';
import { User } from './User';
import { Location } from './Location';
import { Media } from './Media';

/**
 * Where the app can send an issue: the city's WhatsApp number (later an X handle or an email),
 * at most one per platform. Ops edits them on the Ops Dashboard (Complaint channels).
 */
export interface EscalationChannel {
  id: number;
  platform: 'WHATSAPP' | 'TWITTER' | 'EMAIL';
  /** The civic body as people know it, e.g. "PMC". */
  authority: string;
  /** WhatsApp: digits with the country code. X: the handle without '@'. Email: the address. */
  address: string;
}

export interface Issue {
  
  user: User;
  location: Location;
  type: string;
  description: string;
  created_at: string;
  media_urls: Media[];
  gov_portal_data: GovPortalData[];
  vote_count: number;
  verify_count: number;
  status: string;
  rank: number;
  /** Only on the issue detail endpoint; empty or missing when the city has none for this type. */
  escalation_channels?: EscalationChannel[] | null;
}
