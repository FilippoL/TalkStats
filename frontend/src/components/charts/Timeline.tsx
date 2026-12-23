import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format } from 'date-fns';
import { TimeSeriesDataPoint } from '../../types';

const PATTERNS: Record<string, string> = { hour: 'd MMM HH:mm', day: 'd MMM yy', week: 'd MMM yy', month: 'MMM yy' };

export function Timeline({ data, timeGroup, name }: { data: TimeSeriesDataPoint[]; timeGroup: string; name: string }) {
  const rows = data.map(p => ({ label: format(new Date(p.timestamp), PATTERNS[timeGroup] ?? 'd MMM yy'), value: p.value }));

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={rows} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="rgba(127,150,143,0.25)" />
        <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'rgba(127,150,143,0.6)' }} minTickGap={28} fontSize={12} />
        <YAxis tickLine={false} axisLine={false} width={36} fontSize={12} allowDecimals={false} />
        <Tooltip cursor={{ fill: 'rgba(127,150,143,0.15)' }} wrapperClassName="chart-tip" />
        <Bar dataKey="value" name={name} fill="#17998a" radius={[3, 3, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
