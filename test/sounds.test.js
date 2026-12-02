import assert from 'node:assert/strict';
import { test } from 'node:test';

const checkbox = {};
let stored;

globalThis.document = {
	querySelector: (selector) =>
		selector === '#sound-checkbox' ? checkbox : null,
};
globalThis.localStorage = {
	getItem: () => stored,
};

const { timerSettings } = await import('../src/assets/js/modules/settings.js');
const { getConfig } = await import('../src/assets/js/modules/timer-config.js');
const { initSounds } = await import('../src/assets/js/modules/sounds.js');

for (const [storedConfig, expected] of [
	['{"soundsOn":false}', false],
	['{"soundsOn":true}', true],
	[null, true],
	['{"soundsOn":"false"}', true],
]) {
	test(`sound initialises from stored config ${storedConfig}`, (context) => {
		context.mock.method(console, 'log', () => {});
		stored = storedConfig;
		getConfig();
		initSounds();

		assert.equal(timerSettings.soundsOn, expected);
		assert.equal(checkbox.checked, expected);
	});
}
