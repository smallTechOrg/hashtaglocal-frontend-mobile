import { Share } from 'react-native';
//  Opens the native share sheet to share issue information

const WEBSITE_URL = 'https://local.smalltech.in';

/**
 * The link to share for an issue. It points at the backend's share page
 * (/share/issue/{id}), which gives WhatsApp and other apps the issue's own preview
 * (title, description, photo) and sends people who open it on to the issue on the
 * website. The website alone can't do that: it is built ahead of time, so it has no
 * preview for recent issues, and its preview photos expire.
 *
 * Uses the same API address as the rest of the app, so preview builds share staging
 * links and production builds share live ones.
 */
export const issueShareUrl = (
    issueId: number,
    apiBaseUrl: string | undefined = process.env.EXPO_PUBLIC_API_BASE_URL
): string => {
    const base = apiBaseUrl?.trim().replace(/\/+$/, '');
    return base
        ? `${base}/share/issue/${issueId}`
        : `${WEBSITE_URL}/issue/index?id=${issueId}`;
};

export const handleShare = async (issueId?: number, issueType?: string) => {
    try {
        const shareUrl = issueId
            ? issueShareUrl(issueId)
            : `${WEBSITE_URL}/`;
        const shareMessage = issueId && issueType
            ? `Check out this ${issueType} issue: ${shareUrl}`
            : `Check our website: ${shareUrl}`;

        const result = await Share.share({
            message: shareMessage,
            url: shareUrl,
            title: 'Share Issue',
        });

        if (result.action === Share.sharedAction) {
            if (result.activityType) {
                console.log('Shared with:', result.activityType);
            } else {
                console.log('Shared successfully');
            }
        } else if (result.action === Share.dismissedAction) {
            console.log('Share dismissed');
        }
    } catch (error) {
        console.error('Error sharing:', error);
    }
};
