import test from 'node:test';
import assert from 'node:assert/strict';
import { blankState, normalizeState, validateEvent, dateLabel, timeLabel, filenameFor } from './model.mjs';

test('event validation catches impossible dates and invalid online links', () => {
  const state = { ...blankState(), title: 'Launch', organizer: 'Studio', date: '2026-02-30', startTime: '10:00', venue: 'Hall' };
  assert.equal(validateEvent(state).field, 'date');
  state.date = '2026-12-20'; state.locationType = 'online'; state.onlineLink = 'javascript:alert(1)';
  assert.equal(validateEvent(state).field, 'onlineLink');
  state.onlineLink = 'https://example.org/register';
  assert.equal(validateEvent(state), null);
});

test('agenda row requires both time and title only when used', () => {
  const state = { ...blankState(), title: 'Meetup', organizer: 'Studio', date: '2026-12-20', startTime: '10:00', venue: 'Hall', agenda: [{ id: 'a', time: '', title: '', note: '' }] };
  assert.equal(validateEvent(state), null);
  state.agenda[0].title = 'Welcome';
  assert.equal(validateEvent(state).field, 'agenda');
  state.agenda[0].time = '10:00';
  assert.equal(validateEvent(state), null);
});

test('imports are bounded and date formatting does not shift calendar day', () => {
  const state = normalizeState({ title: 'A'.repeat(500), template: 'unknown', accent: 'red', agenda: Array.from({ length: 60 }, () => ({ title: 'Hello' })) });
  assert.equal(state.title.length, 100);
  assert.equal(state.agenda.length, 40);
  assert.equal(state.template, 'editorial');
  assert.equal(state.accent, '#ff5a1f');
  assert.equal(dateLabel('2026-12-09'), 'December 9, 2026');
  assert.equal(timeLabel('13:05'), '1:05 PM');
  assert.equal(filenameFor('A Night / Together!', 'poster.png'), 'a-night-together-poster.png');
});
