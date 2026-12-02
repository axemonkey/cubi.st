import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

const puzzle = '3x3x3';
const otherPuzzle = '2x2x2';
const legacy = {
	[puzzle]: [{ time: '00.12.34' }, { time: '01.02.03' }],
	[otherPuzzle]: [{ time: '00.09.87', timestamp: '02/12/2026, 12:00:00' }],
};
const classList = { add() {}, remove() {} };
const timerEl = { classList, focus() {}, tagName: 'BUTTON', textContent: '' };
const fullList = { innerHTML: '' };
const puzzleLabel = { textContent: '' };
const panel = { innerHTML: '', querySelectorAll: () => [] };
const control = { addEventListener() {}, offsetHeight: 0 };
const messages = [];
const callbacks = [];
const inputHandlers = new Map();
const cancelButton = {
	contains: (element) => element === cancelButton,
	addEventListener: (type, handler) =>
		inputHandlers.set(`cancel:${type}`, handler),
};
let loadPage;
let stored;
let failRead;
let failWrite;
let isFullHistory;

globalThis.document = {
	body: { classList },
	addEventListener: (type, handler) => inputHandlers.set(type, handler),
	querySelectorAll: () => [puzzleLabel],
	querySelector(selector) {
		if (selector === '#cancel-button') {
			return cancelButton;
		}
		if (selector === '#times-full-list') {
			return isFullHistory ? fullList : null;
		}
		if (selector === '#times') {
			return isFullHistory ? null : panel;
		}
		return [
			'#times-list',
			'#times-list-outer',
			'#clear-times',
			'#clear-times-for-real',
			'#clear-times-cancel',
		].includes(selector)
			? control
			: null;
	},
};
globalThis.window = {
	location: { search: '' },
	addEventListener(type, handler) {
		if (type === 'load') {
			loadPage = handler;
		}
	},
	clearInterval() {},
	setTimeout(callback) {
		return callbacks.push(callback);
	},
	clearTimeout(id) {
		delete callbacks[id - 1];
	},
};
globalThis.localStorage = {
	getItem() {
		if (failRead) {
			throw new Error('Storage unavailable');
		}
		return stored;
	},
	setItem(_key, value) {
		if (failWrite) {
			throw new Error('Storage quota exceeded');
		}
		stored = value;
	},
};
globalThis.Toastify = ({ text }) => ({
	showToast() {
		messages.push(text);
	},
});

const { timerSettings } = await import('../src/assets/js/modules/settings.js');
const { getTimesForPuzzle, storeTime, deleteTime, clearTimes, initTimesList } =
	await import('../src/assets/js/modules/times.js');
const { escPressed, initTimerInput, spacePressed } =
	await import('../src/assets/js/modules/events.js');
const { initPuzzle } = await import('../src/assets/js/modules/puzzle.js');
const { stopTimer } = await import('../src/assets/js/modules/timer.js');

await import('../src/assets/js/main.js');

beforeEach((context) => {
	context.mock.method(console, 'log', () => {});
	stored = JSON.stringify(legacy);
	failRead = false;
	failWrite = false;
	isFullHistory = false;
	window.location.search = '';
	timerSettings.configObj = { puzzle };
	callbacks.length = 0;
	messages.length = 0;
	inputHandlers.clear();
	Object.assign(timerSettings, {
		puzzle,
		timerEl,
		timesObj: {},
		soundsOn: false,
		timerRunning: false,
		cooldown: false,
	});
	timerEl.textContent = '00.05.67';
});

test('append, delete and clear preserve other puzzles and legacy rows', () => {
	getTimesForPuzzle();
	assert.ok(
		panel.innerHTML.indexOf('00.12.34') < panel.innerHTML.indexOf('01.02.03'),
	);
	assert.match(panel.innerHTML, /00\.37\.19/);

	storeTime();
	const appended = JSON.parse(stored);
	assert.deepEqual(appended[puzzle].slice(0, 2), legacy[puzzle]);
	assert.equal(appended[puzzle][2].time, '00.05.67');
	assert.equal(typeof appended[puzzle][2].timestamp, 'string');
	assert.deepEqual(appended[otherPuzzle], legacy[otherPuzzle]);

	deleteTime({ dataset: { timeindex: '1' } });
	assert.deepEqual(JSON.parse(stored)[puzzle], [
		legacy[puzzle][0],
		appended[puzzle][2],
	]);

	clearTimes();
	assert.deepEqual(JSON.parse(stored), { ...legacy, [puzzle]: [] });
	assert.equal(panel.innerHTML, '');
});

test('a missing key allows the first solve to be saved', () => {
	stored = null;
	getTimesForPuzzle();
	storeTime();
	assert.equal(JSON.parse(stored)[puzzle][0].time, '00.05.67');
});

test('unreadable and invalid history stays intact', () => {
	for (const invalid of ['{', 'null', '{"3x3x3":[{"time":"invalid"}]}']) {
		stored = invalid;
		getTimesForPuzzle();
		storeTime();
		clearTimes();
		assert.equal(stored, invalid);
	}
	failRead = true;
	stored = JSON.stringify(legacy);
	getTimesForPuzzle();
	storeTime();
	assert.deepEqual(JSON.parse(stored), legacy);
	assert.ok(messages.includes('Solve history could not be loaded.'));
});

test('failed mutations preserve history and the timer finishes cooldown', (context) => {
	getTimesForPuzzle();
	const visibleHistory = panel.innerHTML;
	failWrite = true;
	context.mock.method(performance, 'now', () => 5000);
	timerSettings.startTime = 1000;
	timerSettings.timerRunning = true;
	stopTimer();

	assert.equal(timerEl.textContent, '00.04.00');
	assert.deepEqual(JSON.parse(stored), legacy);
	assert.equal(timerSettings.cooldown, true);
	assert.equal(callbacks.length, 1);
	callbacks[0]();
	assert.equal(timerSettings.cooldown, false);
	assert.equal(timerSettings.timerRunning, false);

	deleteTime({ dataset: { timeindex: '0' } });
	clearTimes();
	assert.equal(panel.innerHTML, visibleHistory);
	assert.deepEqual(timerSettings.timesObj, legacy);
	assert.deepEqual(messages, [
		'Solve could not be saved.',
		'Solve could not be deleted.',
		'Solve history could not be cleared.',
	]);

	failWrite = false;
	deleteTime({ dataset: { timeindex: '0' } });
	assert.deepEqual(JSON.parse(stored), {
		...legacy,
		[puzzle]: [legacy[puzzle][1]],
	});
});

test('append preserves newer solves for both puzzles', () => {
	getTimesForPuzzle();
	const newerSolve = { time: '00.08.76' };
	const latest = {
		[puzzle]: [...legacy[puzzle], newerSolve],
		[otherPuzzle]: [...legacy[otherPuzzle], newerSolve],
	};
	stored = JSON.stringify(latest);

	storeTime();

	const updated = JSON.parse(stored);
	assert.deepEqual(updated[puzzle].slice(0, -1), latest[puzzle]);
	assert.equal(updated[puzzle].at(-1).time, '00.05.67');
	assert.deepEqual(updated[otherPuzzle], latest[otherPuzzle]);
});

test('delete rejects a shifted index and refreshes the displayed list', () => {
	getTimesForPuzzle();
	const latest = { ...legacy, [puzzle]: [legacy[puzzle][1]] };
	stored = JSON.stringify(latest);

	deleteTime({ dataset: { timeindex: '0' } });

	assert.deepEqual(JSON.parse(stored), latest);
	assert.doesNotMatch(panel.innerHTML, /00\.12\.34/);
	assert.match(panel.innerHTML, /01\.02\.03/);
	assert.match(messages.at(-1), /try again/);

	deleteTime({ dataset: { timeindex: '0' } });
	assert.deepEqual(JSON.parse(stored)[puzzle], []);
});

test('clear rejects newer solves for this puzzle and preserves edits to other puzzles on retry', () => {
	getTimesForPuzzle();
	const latest = {
		...legacy,
		[puzzle]: [...legacy[puzzle], { time: '00.08.76' }],
	};
	stored = JSON.stringify(latest);

	clearTimes();

	assert.deepEqual(JSON.parse(stored), latest);
	assert.match(panel.innerHTML, /00\.08\.76/);
	assert.match(messages.at(-1), /try again/);

	const otherTimes = [{ time: '00.07.65' }];
	stored = JSON.stringify({ ...latest, [otherPuzzle]: otherTimes });
	clearTimes();
	assert.deepEqual(JSON.parse(stored), {
		[puzzle]: [],
		[otherPuzzle]: otherTimes,
	});
});

test('a mutation cannot overwrite history corrupted after the page loaded', () => {
	getTimesForPuzzle();
	stored = '{';

	storeTime();
	deleteTime({ dataset: { timeindex: '0' } });
	clearTimes();

	assert.equal(stored, '{');
	assert.deepEqual(timerSettings.timesObj, legacy);
});

test('Escape cancels cooldown before a new solve starts', (context) => {
	getTimesForPuzzle();
	let now = 5000;
	context.mock.method(performance, 'now', () => now);
	const removeClass = context.mock.method(classList, 'remove', () => {});
	Object.assign(timerSettings, {
		countdownDuration: 0,
		focusOn: true,
		startTime: 1000,
		timerRunning: true,
	});

	spacePressed(timerEl);
	assert.equal(timerSettings.cooldown, true);
	escPressed();
	assert.equal(timerSettings.cooldown, false);
	assert.ok(
		removeClass.mock.calls.some(({ arguments: args }) =>
			args.includes('cooldown'),
		),
	);

	spacePressed(timerEl);
	assert.equal(timerEl.textContent, 'Go!');

	const pending = callbacks.splice(0);
	for (const callback of pending) {
		callback?.();
	}
	assert.equal(timerSettings.timerRunning, true);

	now += 1000;
	spacePressed(timerEl);
	assert.equal(JSON.parse(stored)[puzzle].at(-1).time, '00.01.00');
});

test('a wall-clock jump does not change the saved solve duration', (context) => {
	getTimesForPuzzle();
	let elapsedClock = 1000;
	let wallClock = 1_800_000_000_000;
	context.mock.method(performance, 'now', () => elapsedClock);
	context.mock.method(Date, 'now', () => wallClock);
	Object.assign(timerSettings, {
		countdownDuration: 0,
		focusOn: true,
	});

	spacePressed(timerEl);
	elapsedClock += 1234.75;
	wallClock -= 60_000;
	spacePressed(timerEl);

	assert.equal(timerEl.textContent, '00.01.23');
	assert.equal(JSON.parse(stored)[puzzle].at(-1).time, '00.01.23');
});

test('linked puzzle determines both full history and deletion', () => {
	isFullHistory = true;
	window.location.search = '?puzzle=2x2x2';
	initPuzzle();
	initTimesList();

	assert.equal(puzzleLabel.textContent, otherPuzzle);
	assert.match(fullList.innerHTML, /00\.09\.87/);
	assert.doesNotMatch(fullList.innerHTML, /00\.12\.34/);
	deleteTime({ dataset: { timeindex: '0' } });

	assert.deepEqual(JSON.parse(stored), { ...legacy, [otherPuzzle]: [] });
	assert.match(fullList.innerHTML, /No times recorded/);
	assert.deepEqual(timerSettings.configObj, { puzzle });
});

test('missing or invalid history puzzle falls back to the saved preference', () => {
	isFullHistory = true;
	for (const search of ['', '?puzzle=8x8x8', '?puzzle=__proto__']) {
		window.location.search = search;
		initPuzzle();
		initTimesList();

		assert.equal(puzzleLabel.textContent, puzzle);
		assert.match(fullList.innerHTML, /00\.12\.34/);
	}
});

test('the history query does not override the puzzle on home', () => {
	window.location.search = '?puzzle=2x2x2';
	initPuzzle();
	assert.equal(timerSettings.puzzle, puzzle);
});

test('the full history page does not register timer keyboard or touch input', () => {
	isFullHistory = true;
	timerSettings.timerEl = null;
	loadPage();

	assert.equal(inputHandlers.has('keydown'), false);
	assert.equal(inputHandlers.has('touchend'), false);
	assert.equal(inputHandlers.has('cancel:click'), false);
	assert.equal(inputHandlers.has('click'), true);
});

test('touch Cancel leaves history alone, while touching the timer saves the solve', (context) => {
	getTimesForPuzzle();
	initTimerInput();
	let now = 1000;
	context.mock.method(performance, 'now', () => now);
	Object.assign(timerSettings, { countdownDuration: 0, focusOn: true });
	const touchEnd = inputHandlers.get('touchend');
	const preventDefault = context.mock.fn();

	spacePressed(timerEl);
	touchEnd({ target: cancelButton, preventDefault });
	assert.equal(preventDefault.mock.callCount(), 0);
	inputHandlers.get('cancel:click')();
	assert.equal(timerSettings.timerRunning, false);
	assert.deepEqual(JSON.parse(stored), legacy);

	spacePressed(timerEl);
	now += 1230;
	touchEnd({ target: timerEl, preventDefault });
	assert.equal(preventDefault.mock.callCount(), 1);
	assert.equal(JSON.parse(stored)[puzzle].at(-1).time, '00.01.23');
});
