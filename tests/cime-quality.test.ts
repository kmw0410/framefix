import test from 'node:test';
import assert from 'node:assert/strict';
import { CIME_GUEST_MAX_HEIGHT, CIME_MAX_HEIGHT, selectCimeQuality } from '../src/cime/quality';

test('CI.ME stays at 1080p even when a 4K quality is available', () => {
  assert.equal(CIME_MAX_HEIGHT, 1080);
  assert.equal(selectCimeQuality(['2160p60', '1080p60', '720p60']), '1080p60');
  assert.equal(selectCimeQuality(['2160p60', '720p60', '480p']), '720p60');
});

test('CI.ME ignores non-resolution menu entries', () => {
  assert.equal(selectCimeQuality(['Auto', '1080p60', '4K', '720p']), '1080p60');
  assert.equal(selectCimeQuality(['Auto']), undefined);
});

test('CI.ME guests never select above 360p', () => {
  assert.equal(CIME_GUEST_MAX_HEIGHT, 360);
  assert.equal(selectCimeQuality(['1080p60', '720p60', '360p', '160p'], true), '360p');
  assert.equal(selectCimeQuality(['1080p60', '720p60', '480p'], true), undefined);
});
