import { EscalationChannel } from '../models/Issue';
import { issueShareUrl } from '../utils/Share';
import {
    buildWhatsAppReport,
    whatsAppChannel,
    whatsAppChatUrl,
} from '../utils/WhatsAppEscalation';

describe('whatsAppChannel', () => {
    const pune: EscalationChannel = {
        id: 1,
        platform: 'WHATSAPP',
        authority: 'PMC',
        address: '919689900002',
    };

    it("picks the city's WhatsApp line from the issue's channels", () => {
        const x: EscalationChannel = { id: 2, platform: 'TWITTER', authority: 'PMC', address: 'PMCPune' };
        expect(whatsAppChannel([x, pune])).toBe(pune);
    });

    it('offers nothing when the issue has no WhatsApp line', () => {
        expect(whatsAppChannel([])).toBeNull();
        expect(whatsAppChannel(null)).toBeNull();
        expect(whatsAppChannel(undefined)).toBeNull();
        expect(
            whatsAppChannel([{ id: 3, platform: 'EMAIL', authority: 'PMC', address: 'a@b.in' }])
        ).toBeNull();
    });

    it('ignores a number wa.me could not open', () => {
        expect(whatsAppChannel([{ ...pune, address: '+91 96899 00002' }])).toBeNull();
        expect(whatsAppChannel([{ ...pune, address: '12345' }])).toBeNull();
        expect(whatsAppChannel([{ ...pune, address: '09689900002' }])).toBeNull();
        // Only Indian mobile numbers: not toll-free (wa.me reads 1800… as a US number), not abroad.
        expect(whatsAppChannel([{ ...pune, address: '18001234567' }])).toBeNull();
        expect(whatsAppChannel([{ ...pune, address: '447911123456' }])).toBeNull();
        expect(whatsAppChannel([{ ...pune, address: '912222660000' }])).toBeNull();
    });
});

describe('buildWhatsAppReport', () => {
    const report = {
        issueId: 42,
        issueType: 'pothole',
        description: 'Deep pothole near the bus stop',
        locationName: 'MG Road',
        lat: 18.5204303,
        lng: 73.8567437,
    };

    it('puts the issue link first, so WhatsApp previews it with the photo', () => {
        const text = buildWhatsAppReport(report);
        const firstLink = text.match(/https?:\/\/\S+/)?.[0];
        expect(firstLink).toBe(issueShareUrl(42));
    });

    it('includes the type, description, location and a map link', () => {
        const text = buildWhatsAppReport(report);
        expect(text).toContain('Potholes & Road Damages');
        expect(text).toContain('Deep pothole near the bus stop');
        expect(text).toContain('Location: MG Road');
        expect(text).toContain(
            'https://www.google.com/maps/search/?api=1&query=18.520430,73.856744'
        );
    });

    it("leaves out an empty description and the backend's 'Unknown' place name", () => {
        const text = buildWhatsAppReport({ ...report, description: '  ', locationName: 'Unknown' });
        expect(text).not.toContain('Location:');
        expect(text).not.toMatch(/\n\n\n/);
    });
});

describe('whatsAppChatUrl', () => {
    it('opens a chat with the number and the message typed in', () => {
        const url = whatsAppChatUrl('919689900002', 'Pothole & debris\nMap: https://x.y/?a=1');
        expect(url.startsWith('https://wa.me/919689900002?text=')).toBe(true);
        expect(decodeURIComponent(url.split('?text=')[1])).toBe(
            'Pothole & debris\nMap: https://x.y/?a=1'
        );
    });
});
