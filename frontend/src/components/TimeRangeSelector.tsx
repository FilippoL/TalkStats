import { getTranslations, Language } from '../i18n/translations';

interface TimeRangeSelectorProps {
  timeGroup: string;
  onTimeGroupChange: (group: string) => void;
  startDate?: string;
  endDate?: string;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  lang: Language;
}

export function TimeRangeSelector({
  timeGroup,
  onTimeGroupChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  lang,
}: TimeRangeSelectorProps) {
  const tr = getTranslations(lang);
  
  return (
    <div className="range">
      <label>
        {tr.timeGrouping}
        <select value={timeGroup} onChange={e => onTimeGroupChange(e.target.value)}>
          <option value="hour">{tr.hour}</option>
          <option value="day">{tr.day}</option>
          <option value="week">{tr.week}</option>
          <option value="month">{tr.month}</option>
        </select>
      </label>
      <label>
        {tr.startDate}
        <input type="date" value={startDate || ''} onChange={e => onStartDateChange(e.target.value)} />
      </label>
      <label>
        {tr.endDate}
        <input type="date" value={endDate || ''} onChange={e => onEndDateChange(e.target.value)} />
      </label>
    </div>
  );
}
