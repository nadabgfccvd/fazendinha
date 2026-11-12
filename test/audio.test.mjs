// Soundtrack tempo follows the world (pure rules).
import test from 'node:test';
import assert from 'node:assert/strict';
import { musicTempo, melodyLevel } from '../src/audio-rules.js';
import { SEASONS } from '../src/seasons.js';

test('every season has a tempo in a comfortable range', () => {
  for (const s of SEASONS) for (const night of [0, 0.5, 1]) {
    const bpm = musicTempo(s, night);
    assert.ok(bpm >= 55 && bpm <= 105, `${s} night=${night}: ${bpm}`);
  }
  assert.ok(musicTempo('summer') > musicTempo('winter'));
  assert.ok(musicTempo('spring') > musicTempo('autumn'));
  assert.equal(musicTempo('nonsense'), 88, 'an unknown season falls back to the default');
});

test('nights are slower and fairs are brighter', () => {
  for (const s of SEASONS) {
    assert.ok(musicTempo(s, 1) < musicTempo(s, 0), `${s}: night must be slower`);
    assert.ok(musicTempo(s, 0, true) > musicTempo(s, 0, false), `${s}: a fair must be livelier`);
  }
  assert.ok(melodyLevel(0) > melodyLevel(1) && melodyLevel(0.5) > 0);
});
