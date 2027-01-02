import { type DateTimeFormatOptions, useFormatter } from 'next-intl';

const dayFormat = { day: 'numeric', month: 'short' } as const satisfies DateTimeFormatOptions;
const dayWithYear = { ...dayFormat, year: 'numeric' } as const satisfies DateTimeFormatOptions;
const monthFormat = { month: 'short', year: 'numeric' } as const satisfies DateTimeFormatOptions;

export interface Days {
  readonly dayOf: (time: string) => string;
  readonly monthOf: (time: string) => string;
}

export function useDays(): Days {
  const format = useFormatter();
  const yearOf = (time: string | number) => format.dateTime(new Date(time), { year: 'numeric' });
  const thisYear = yearOf(Date.now());
  return {
    dayOf: (time) =>
      format.dateTime(new Date(time), yearOf(time) === thisYear ? dayFormat : dayWithYear),
    monthOf: (time) => format.dateTime(new Date(time), monthFormat),
  };
}
