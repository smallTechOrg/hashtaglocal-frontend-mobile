import { Share } from 'react-native';
import { handleShare, issueShareUrl } from '../utils/Share';

describe('issueShareUrl', () => {
    it('points at the backend share page so the link gets the issue preview', () => {
        expect(issueShareUrl(1079, 'https://api.smalltech.in/local')).toBe(
            'https://api.smalltech.in/local/share/issue/1079'
        );
    });

    it('uses the staging API in staging builds', () => {
        expect(issueShareUrl(5, 'https://api-staging.smalltech.in/local')).toBe(
            'https://api-staging.smalltech.in/local/share/issue/5'
        );
    });

    it('ignores a trailing slash on the API address', () => {
        expect(issueShareUrl(5, 'https://api.smalltech.in/local/')).toBe(
            'https://api.smalltech.in/local/share/issue/5'
        );
    });

    it('falls back to the website link when no API address is configured', () => {
        expect(issueShareUrl(5, '')).toBe('https://local.smalltech.in/issue/index?id=5');
    });
});

describe('handleShare', () => {
    afterEach(() => jest.restoreAllMocks());

    it('sends the link once, in the message only (iOS shows a separate url as a second link)', async () => {
        const share = jest
            .spyOn(Share, 'share')
            .mockResolvedValue({ action: Share.sharedAction });

        await handleShare(5, 'POTHOLE');

        expect(share).toHaveBeenCalledTimes(1);
        const content = share.mock.calls[0][0] as { message?: string; url?: string };
        expect(content.url).toBeUndefined();
        expect(content.message).toContain(issueShareUrl(5));
        expect(content.message?.match(/https?:\/\//g)).toHaveLength(1);
    });
});
