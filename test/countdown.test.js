import assert from 'node:assert/strict';
import { test } from 'node:test';

const cues = [];
let tick;
const classList = { add() {}, remove() {} };

globalThis.document = {
	body: { classList },
	querySelector: (selector) => ({ play: () => cues.push(selector) }),
};
globalThis.window = {
	clearInterval() {
		tick = undefined;
	},
	setInterval(callback) {
		tick = callback;
		return 1;
	},
	setTimeout() {},
};

const { timerSettings } = await import('../src/assets/js/modules/settings.js');
const { startCountdown } =
	await import('../src/assets/js/modules/countdown.js');

for (const elapsed of [15000, 16100]) {
	test(`inspection starts the solve when its callback runs at ${elapsed} ms`, (context) => {
		let now = 1000;
		context.mock.method(performance, 'now', () => now);
		context.mock.method(console, 'log', () => {});
		cues.length = 0;
		Object.assign(timerSettings, {
			countdownDuration: 15,
			focusOn: true,
			soundsOn: true,
			timerEl: { classList, focus() {}, textContent: '' },
		});

		startCountdown();
		now = 15900;
		tick();
		assert.equal(timerSettings.timerEl.textContent, '1');
		assert.equal(timerSettings.timerRunning, false);

		now = 1000 + elapsed;
		tick();
		assert.equal(timerSettings.timerEl.textContent, 'Go!');
		assert.equal(timerSettings.countdownRunning, false);
		assert.equal(timerSettings.timerRunning, true);
		assert.equal(timerSettings.startTime, now);
		assert.equal(tick, undefined);
		assert.deepEqual(cues, [
			'#sounds-startCountdown',
			'#sounds-ping',
			'#sounds-startTimer',
		]);
	});
}
