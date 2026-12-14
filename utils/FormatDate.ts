/** True when an ISO date string already says its zone ("Z", "+05:30", "-0400"). */
const HAS_ZONE = /(?:[zZ]|[+-]\d{2}:?\d{2})$/;

/** Parse a backend date. The backend sends zone-less UTC, so a string without a zone is read as UTC. */
export const parseUtc = (dateString: string): Date =>
    new Date(HAS_ZONE.test(dateString) ? dateString : `${dateString}Z`);

/** "just now / 5m / 3h / 2d" */
export const timeAgo = (dateString?: string): string => {
    if (!dateString) return "";
    const mins = Math.floor((Date.now() - parseUtc(dateString).getTime()) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    return `${Math.floor(hrs / 24)}d`;
};

/** "12 Nov 2026" */
export const formatShortDate = (dateString?: string): string => {
    if (!dateString) return "";
    return parseUtc(dateString).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

export const formatDate = (dateString: string): string => {
    if (!dateString) return "";

    const date = parseUtc(dateString);
    return date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZoneName: 'short',
    }).replace(/,/g, '');
};
  
export const formatEventDate = (dateStr: string): string => {
    if (!dateStr) return "";
    const date = parseUtc(dateStr);
    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
    });
};

export const formatEventTime = (dateStr: string): string => {
    if (!dateStr) return "";
    const date = parseUtc(dateStr);
    return date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata",
    });
};

export const calculateDaysActive = (dateString: string): string => {
    if (!dateString) return "";

    const date = parseUtc(dateString);
    if (isNaN(date.getTime())) return "";

    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "1 day ago";
    return `${diffDays} days ago`;
};
  