import { timerSettings } from './settings.js';

const isSolve = (solve) =>
	solve &&
	typeof solve.time === 'string' &&
	/^\d{2,}\.[0-5]\d\.\d{2}$/.test(solve.time) &&
	(solve.timestamp === undefined || typeof solve.timestamp === 'string');

const readHistory = () => {
	const stored = localStorage.getItem(timerSettings.timesStorageItem);
	if (stored === null) {
		return {};
	}

	const history = JSON.parse(stored);
	if (
		!history ||
		typeof history !== 'object' ||
		Array.isArray(history) ||
		Object.values(history).some(
			(times) =>
				!Array.isArray(times) || times.some((solve) => !isSolve(solve)),
		)
	) {
		throw new Error('Invalid solve history');
	}

	return history;
};

const writeHistory = (history) => {
	localStorage.setItem(timerSettings.timesStorageItem, JSON.stringify(history));
};

export { readHistory, writeHistory };
