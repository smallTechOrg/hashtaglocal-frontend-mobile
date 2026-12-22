import { sortBySoonest } from '../utils/eventOrder';

const ev = (id: number, start_time: string) => ({ id, start_time });

describe('sortBySoonest', () => {
    it('puts the soonest event first, whatever order the API sent', () => {
        // The jumbled order the live API returned: 31 Jan came before 28 Dec.
        const fromApi = [
            ev(1067, '2026-12-23T16:00:00'),
            ev(893, '2026-12-23T13:30:00'),
            ev(750, '2027-01-31T18:30:00'),
            ev(902, '2026-12-28T13:30:00'),
            ev(842, '2026-12-26T04:30:00'),
        ];

        expect(sortBySoonest(fromApi).map((e) => e.id)).toEqual([893, 1067, 842, 902, 750]);
    });

    it('puts events with an unreadable start time last and breaks ties by id', () => {
        const events = [ev(3, 'not a date'), ev(2, '2026-12-24T10:00:00'), ev(1, '2026-12-24T10:00:00')];

        expect(sortBySoonest(events).map((e) => e.id)).toEqual([1, 2, 3]);
    });

    it('leaves the list it was given unchanged', () => {
        const events = [ev(2, '2026-12-25T10:00:00'), ev(1, '2026-12-24T10:00:00')];

        sortBySoonest(events);

        expect(events.map((e) => e.id)).toEqual([2, 1]);
    });
});
