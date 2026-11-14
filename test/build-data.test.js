import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tableRows } from '../scripts/build-data.mjs';

test('table cells come back without entities or zero-width spaces', () => {
  const html = `<table>
    <tr><th>Manufacturer</th><th>Brand</th><th>Model</th></tr>
    <tr><td>AMD</td><td>AMD&reg; EPYC&trade;</td><td>4124P\u200b</td></tr>
  </table>`;
  assert.deepEqual(tableRows(html), [['AMD', 'AMD EPYC', '4124P']]);
});
