import React, { useMemo } from 'react';
import { View } from 'react-native';
import { CalendarWeekHeader, MonthsCalendar } from './v2/MonthsCalendar';

/**
 * Involucro di compatibilità: dal 12/12/2026 tutti i calendari sono il
 * `MonthsCalendar` v2 (il «Quando?» di Airbnb, Tiziano). Qui restano le prop
 * di prima per chi lo usa ancora così (`home/select-date`,
 * `role/availability-exception`).
 */
export type ScrollableMonthsCalendarProps = {
  selectedDate: string | null; // YYYY-MM-DD
  onSelectDate: (date: string) => void;
  markedDates?: Set<string>;
  /** REG-794: più giorni scelti insieme (eccezioni). Se c'è, vince su `selectedDate`. */
  selectedDates?: Set<string>;
  monthsCount?: number;
  monthsBack?: number;
  /** I giorni passati si possono scegliere (agenda). */
  allowPast?: boolean;
  /** L'intestazione dei giorni la mette chi lo usa (ferma sopra i mesi). */
  hideWeekHeader?: boolean;
  onMeasureSelected?: (centerY: number) => void;
};

export { V2_CALENDAR_WEEKDAYS as CALENDAR_WEEKDAYS } from './v2';

const HEADER_H = 24;

export const ScrollableMonthsCalendar: React.FC<ScrollableMonthsCalendarProps> = ({
  selectedDate,
  onSelectDate,
  markedDates,
  selectedDates,
  monthsCount = 12,
  monthsBack = 0,
  allowPast = false,
  hideWeekHeader = false,
  onMeasureSelected,
}) => {
  const from = useMemo(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() - monthsBack, 1);
  }, [monthsBack]);
  return (
    <View>
      {hideWeekHeader ? null : <CalendarWeekHeader />}
      <MonthsCalendar
        from={from}
        count={monthsBack + monthsCount}
        selection={selectedDates ? { kind: 'multi', values: selectedDates } : { kind: 'single', value: selectedDate }}
        onPress={onSelectDate}
        isDisabled={allowPast ? () => false : undefined}
        marked={markedDates}
        onMeasureSelected={
          onMeasureSelected ? (y) => onMeasureSelected(y + (hideWeekHeader ? 0 : HEADER_H)) : undefined
        }
      />
    </View>
  );
};
