import { describe, expect, it } from 'vite-plus/test';
import {
  busDirections,
  directionFor,
  findRecentDeparture,
  findUpcomingBuses,
  getShanghaiClock,
  selectBusEndpoint,
  serviceRunsOnDay,
  upcomingBusesToShow,
} from '~/components/doc/BusTimeTable/data';

const direction = (id: string) => {
  const result = busDirections.find((item) => item.id === id);
  if (!result) throw new Error(`missing test direction: ${id}`);
  return result;
};

const NO_HOLIDAYS = {};

describe('busTimetable', () => {
  it('reads the current clock in Asia/Shanghai', () => {
    expect(getShanghaiClock(new Date('2026-09-26T00:05:30Z'))).toEqual({
      dateKey: '2026-09-26',
      dayOfWeek: 6,
      minutes: 8 * 60 + 5.5,
    });
  });

  it('finds the next departure from the selected stop', () => {
    const upcoming = findUpcomingBuses(
      direction('shapingba-to-science'),
      { dateKey: '2026-09-19', dayOfWeek: 6, minutes: 7 * 60 + 21 },
      NO_HOLIDAYS,
      1,
    );

    expect(
      upcoming.map(({ trip, minutesUntil }) => [trip.id, minutesUntil]),
    ).toEqual([
      ['1', 4],
      ['2', 24],
    ]);
  });

  it('shows two departures only when the next leaves within fifteen minutes', () => {
    const close = findUpcomingBuses(
      direction('shapingba-to-science'),
      {
        dateKey: '2026-09-21',
        dayOfWeek: 1,
        minutes: 7 * 60 + 10,
      },
      NO_HOLIDAYS,
    );
    const later = findUpcomingBuses(
      direction('shapingba-to-science'),
      { dateKey: '2026-09-21', dayOfWeek: 1, minutes: 6 * 60 },
      NO_HOLIDAYS,
    );

    expect(upcomingBusesToShow(close)).toHaveLength(2);
    expect(upcomingBusesToShow(later)).toHaveLength(1);
  });

  it('combines natural weekdays with holiday-cn off-day and adjusted-workday data', () => {
    expect(serviceRunsOnDay('exceptSunday', 6, true)).toBe(false);
    expect(serviceRunsOnDay('weekendAndHolidays', 6, true)).toBe(true);
    expect(serviceRunsOnDay('weekendOnly', 6)).toBe(true);
    expect(serviceRunsOnDay('weekendOnly', 0)).toBe(true);
    expect(serviceRunsOnDay('weekendOnly', 6, true)).toBe(false);
    expect(serviceRunsOnDay('weekendOnly', 0, false)).toBe(false);
    expect(serviceRunsOnDay('weekdayOnly', 0)).toBe(false);

    // Science <-> Engineer runs weekendOnly trips on regular weekends.
    const weekendEngineer = findUpcomingBuses(
      direction('science-to-engineer'),
      { dateKey: '2026-12-19', dayOfWeek: 6, minutes: 7 * 60 },
      NO_HOLIDAYS,
    );
    expect(weekendEngineer.map(({ trip }) => trip.stops[0]?.time)).toEqual([
      '08:05',
      '18:55',
    ]);

    // Adjusted workday (调休补班日, isOffDay: false) on a Sunday runs weekday services.
    expect(serviceRunsOnDay('weekdayOnly', 0, false)).toBe(true);
    expect(serviceRunsOnDay('exceptSunday', 0, false)).toBe(true);
    expect(serviceRunsOnDay('weekendAndHolidays', 0, false)).toBe(false);

    const holidayUpcoming = findUpcomingBuses(
      direction('shapingba-to-science'),
      { dateKey: '2026-09-26', dayOfWeek: 6, minutes: 7 * 60 },
      { '2026-09-26': true },
    );
    expect(holidayUpcoming[0]?.trip.stops[0]?.time).toBe('08:10');

    // Long 8-day holiday still finds the next weekdayOnly departure within 14 days.
    const eightDayHoliday = Object.fromEntries(
      Array.from({ length: 8 }, (_, offset) => [
        `2026-02-${String(15 + offset).padStart(2, '0')}`,
        true,
      ]),
    );
    const afterHoliday = findUpcomingBuses(
      direction('engineer-to-campus-a'),
      { dateKey: '2026-02-15', dayOfWeek: 0, minutes: 7 * 60 },
      eightDayHoliday,
    );
    expect(afterHoliday.length).toBeGreaterThan(0);
    expect(afterHoliday[0]?.dayOffset).toBe(8);
  });

  it('keeps a departure from the last five minutes as a trailing reminder', () => {
    const route = direction('shapingba-to-science');
    const clock = {
      dateKey: '2026-09-21',
      dayOfWeek: 1,
      minutes: 7 * 60 + 25,
    };

    expect(findUpcomingBuses(route, clock, NO_HOLIDAYS)[0]?.trip.id).toBe('2');
    expect(findRecentDeparture(route, clock, NO_HOLIDAYS)?.trip.id).toBe('1');
    expect(
      findRecentDeparture(
        route,
        { ...clock, minutes: 7 * 60 + 25.01 },
        NO_HOLIDAYS,
      ),
    ).toBeNull();
  });

  it('only exposes route pairs that exist in the timetable', () => {
    expect(directionFor('shapingba', 'science')?.id).toBe(
      'shapingba-to-science',
    );
    expect(directionFor('shapingba', 'transient')).toBeNull();
    expect(directionFor('engineer', 'shapingba')?.id).toBe(
      'engineer-to-campus-a',
    );
  });

  it('clears the opposite endpoint when a clicked pair has no route', () => {
    expect(
      selectBusEndpoint(
        { fromId: 'shapingba', toId: 'science' },
        'to',
        'transient',
      ),
    ).toEqual({ fromId: null, toId: 'transient' });
    expect(
      selectBusEndpoint(
        { fromId: 'science', toId: 'transient' },
        'from',
        'shapingba',
      ),
    ).toEqual({ fromId: 'shapingba', toId: null });
  });

  it('keeps the transient route ahead of the engineer route', () => {
    expect(
      busDirections
        .filter(
          ({ id }) =>
            id === 'huxi-to-transient' || id === 'science-to-engineer',
        )
        .map(({ id }) => id),
    ).toEqual(['huxi-to-transient', 'science-to-engineer']);
  });
});
