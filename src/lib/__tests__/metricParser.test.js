import test from 'node:test';
import assert from 'node:assert/strict';
import { formatMetricFrame, parseMetricValue } from '../metricParser.js';

test('parseMetricValue handles decimals, integers, ratios, and non-numeric strings', () => {
  assert.deepEqual(parseMetricValue('98.7%'), { numeric: 98.7, decimals: 1, suffix: '%' });
  assert.deepEqual(parseMetricValue('31 APIs'), { numeric: 31, decimals: 0, suffix: ' APIs' });
  assert.deepEqual(parseMetricValue('3.80 / 4.00'), {
    numeric: 3.8,
    decimals: 2,
    suffix: ' / 4.00',
  });
  assert.equal(parseMetricValue('AES-256-GCM'), null);
});

test('formatMetricFrame formats intermediate and terminal values cleanly', () => {
  const pct = parseMetricValue('98.7%');
  assert.equal(formatMetricFrame(pct, 0), '0.0%');
  assert.equal(formatMetricFrame(pct, 1), '98.7%');

  const gpa = parseMetricValue('3.80 / 4.00');
  assert.equal(formatMetricFrame(gpa, 0.5), '1.90 / 4.00');
  assert.equal(formatMetricFrame(gpa, 1), '3.80 / 4.00');
});
