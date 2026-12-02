import test from 'node:test';
import assert from 'node:assert/strict';
import { sameSettingValue } from '../src/restore-default.js';

test('restore-default compares setting values the way controls display them', () => {
  assert.ok(sameSettingValue(1.4, 1.4000000000001), 'float noise is not a change');
  assert.ok(sameSettingValue('0.5', 0.5), 'number inputs report strings');
  assert.ok(!sameSettingValue(1, 1.01));
  assert.ok(sameSettingValue('#8CF0DC', '#8cf0dc'), 'color pickers may change hex case');
  assert.ok(!sameSettingValue('#8cf0dc', '#8cf0dd'));
  assert.ok(sameSettingValue([0, 0, 0], [0, 0, 0]));
  assert.ok(!sameSettingValue([0, 1, 0], [0, 0, 0]));
  assert.ok(sameSettingValue(null, null), 'automatic defaults');
  assert.ok(!sameSettingValue(12, null));
  assert.ok(sameSettingValue(false, false));
  assert.ok(!sameSettingValue('true', true), 'select strings are compared to string defaults');
});
