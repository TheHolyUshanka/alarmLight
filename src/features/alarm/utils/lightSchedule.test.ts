import cases from '../../../../tests/fixtures/schedules.json';
import { clampRampDurations } from './lightSchedule';
import { buildArcPaint } from '../components/SleepDial/arcPaint';

test.each(cases)('fade limits for $bedtime to $wakeUp match native scheduling', (row) => {
  expect(clampRampDurations(row.bedtime, row.wakeUp, row.dimDuration, row.brightenDuration)).toEqual({
    dimDuration: row.dim,
    brightenDuration: row.brighten,
  });
});

test('the dial wraps an evening fade over midnight without gaps in the stroke', () => {
  const arc = buildArcPaint({ bedtime: 30, wakeUp: 420 }, 140, 90, 60);
  expect(arc.start).toBe(1380);
  expect(arc.duration).toBe(480);
  for (const [index, slice] of arc.slices.entries()) {
    const [length, gap] = slice.dash.split(' ').map(Number);
    expect(length + gap).toBeCloseTo(2 * Math.PI * 140);
    if (index)
      expect(arc.slices[index - 1].offset - slice.offset).toBeLessThanOrEqual(
        Number(arc.slices[index - 1].dash.split(' ')[0]),
      );
  }
});
