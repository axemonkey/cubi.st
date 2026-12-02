import { timerSettings } from './settings.js';
import { setupForPuzzle } from './puzzle.js';
import { getAverages, getAveragesHTML } from './averages.js';
import { lz } from './tools.js';
import { readHistory, writeHistory } from './history-storage.js';
import { toasty } from './toasties.js';

const historyState = { hasLoaded: false };

const loadHistory = () => {
	try {
		timerSettings.timesObj = readHistory();
		historyState.hasLoaded = true;
	} catch {
		historyState.hasLoaded = false;
		toasty({ text: 'Solve history could not be loaded.' });
	}
};

const readLatestHistory = (failureMessage) => {
	try {
		return readHistory();
	} catch {
		toasty({ text: failureMessage });
		return null;
	}
};

const commitHistory = (latestHistory, times, failureMessage) => {
	const history = { ...latestHistory, [timerSettings.puzzle]: times };

	try {
		writeHistory(history);
	} catch {
		toasty({ text: failureMessage });
		return false;
	}

	timerSettings.timesObj = history;
	historyState.hasLoaded = true;
	return true;
};

const clearTimesInlinePopup = () => {
	console.log('-----> clearTimesInlinePopup');

	document.querySelector('#clear-times-confirm').classList.remove('hide');
};

const dismissClearTimesInlinePopup = () => {
	document.querySelector('#clear-times-confirm').classList.add('hide');
};

const renderRecentTimes = (newTime) => {
	const timesPanel = document.querySelector('#times');

	if (timesPanel) {
		console.log('getting times');
		const timesArray = timerSettings.timesObj[timerSettings.puzzle] ?? [];

		console.log('TIMESARRAY');
		console.log(timesArray);

		if (timesArray.length === 0) {
			timesPanel.innerHTML = '';
			return;
		}

		let firstTimeToShow = 0;
		let showMoreLink = false;
		if (timesArray.length > timerSettings.timesListLength) {
			firstTimeToShow = timesArray.length - timerSettings.timesListLength;
			showMoreLink = true;
		}

		const listPrefix = `<div id="times-container"><h2>Times for ${timerSettings.puzzle}</h2><button id="clear-times">Clear</button><div id="clear-times-confirm" class="inline-popup hide"><p>Delete all times for ${timerSettings.puzzle}?</p><div class="confirm-buttons-holder"><button id="clear-times-for-real" class="warning-button">Yes, delete them</button><button id="clear-times-cancel">No, keep them</button></div></div><div id="times-list-outer"><ul id="times-list">`;
		let listSuffix = '</ul>';
		if (showMoreLink) {
			listSuffix += `<button id="view-all-button">View all</button>`;
		}
		listSuffix += '</div></div>';

		let listItems = '';
		const timeAdditionalClass = newTime ? ' new' : '';

		for (let i = firstTimeToShow; i < timesArray.length; i++) {
			listItems += '<li><span class="count">';
			listItems += lz(i + 1, 4);
			listItems += `:</span> <span class="time${i === timesArray.length - 1 ? timeAdditionalClass : ''}"`;
			if (timesArray[i].timestamp) {
				listItems += ` title="${timesArray[i].timestamp}"`;
			}
			listItems += `>`;
			listItems += timesArray[i].time;
			listItems += '</span>';
			listItems += `<button class="deleteTime" data-timeindex="${i}">Delete</button>`;
			listItems += '</li>';
		}

		const averages = getAverages(timesArray);
		console.log(averages);
		const averagesHTML = getAveragesHTML(averages);

		timesPanel.innerHTML = listPrefix + listItems + listSuffix + averagesHTML;
		document.querySelector('#times-list-outer').scrollTop =
			document.querySelector('#times-list').offsetHeight;

		if (document.querySelector('#view-all-button')) {
			document
				.querySelector('#view-all-button')
				.addEventListener('click', (event) => {
					event.preventDefault();
					event.target.blur();
					document.location.href = `/times/?puzzle=${timerSettings.puzzle}`;
				});
		}

		document
			.querySelector('#clear-times')
			.addEventListener('click', (event) => {
				event.preventDefault();
				event.target.blur();
				clearTimesInlinePopup();
			});

		document
			.querySelector('#clear-times-for-real')
			.addEventListener('click', (event) => {
				event.preventDefault();
				event.target.blur();
				clearTimes();
			});

		document
			.querySelector('#clear-times-cancel')
			.addEventListener('click', (event) => {
				event.preventDefault();
				event.target.blur();
				dismissClearTimesInlinePopup();
			});
	}
};

const removeNewClass = () => {
	const timesPanel = document.querySelector('#times');
	const timesEls = timesPanel.querySelectorAll('.time');
	for (const timeEl of timesEls) {
		timeEl.classList.remove('new');
	}
};

const storeTime = () => {
	const failureMessage = 'Solve could not be saved.';
	const latestHistory = readLatestHistory(failureMessage);
	if (!latestHistory) {
		return;
	}

	const time = timerSettings.timerEl.textContent;
	const timestamp = new Date().toLocaleString('en-GB');
	const times = latestHistory[timerSettings.puzzle] ?? [];

	if (
		commitHistory(
			latestHistory,
			[...times, { time, timestamp }],
			failureMessage,
		)
	) {
		renderRecentTimes(true);
	}
};

const renderFullTimes = () => {
	const timesList = document.querySelector('#times-full-list');

	if (timesList) {
		const times = timerSettings.timesObj[timerSettings.puzzle];
		const spans = document.querySelectorAll('.puzzle');

		console.log('-----> initTimesList');

		console.log('\n\n-----> BIG DUMP\n\n');
		console.log(timerSettings.timesObj);
		console.log('\n\n-----> END BIG DUMP\n\n');

		console.log(`timerSettings.puzzle: ${timerSettings.puzzle}`);
		console.log(times);

		for (const span in spans) {
			if (Object.prototype.hasOwnProperty.call(spans, span)) {
				console.log(`span: ${span}`);
				spans[span].textContent = timerSettings.puzzle;
			}
		}

		if (times && times.length > 0) {
			let listItems = '';
			for (let index = times.length - 1; index >= 0; index--) {
				const time = times[index];
				const listEl = `<li><span class="count">${lz(index + 1, 4)}:</span> <span class="time">${time.time}</span> <span class="timestamp">${time.timestamp}</span> <button class="deleteTime" data-timeindex="${index}">Delete</button></li>`;

				listItems += listEl;
			}

			timesList.innerHTML = listItems;
		} else {
			timesList.innerHTML = historyState.hasLoaded
				? '<li>No times recorded</li>'
				: '<li>Solve history could not be loaded.</li>';
		}
	}
};

const getTimesForPuzzle = () => {
	if (!document.querySelector('#times')) {
		return;
	}
	loadHistory();
	renderRecentTimes();
};

const initTimesList = () => {
	if (!document.querySelector('#times-full-list')) {
		return;
	}
	loadHistory();
	renderFullTimes();
};

// Delete buttons refer to positions in the rendered snapshot.
const readHistoryForRemoval = (failureMessage) => {
	const latestHistory = readLatestHistory(failureMessage);
	if (!latestHistory) {
		return null;
	}

	const { puzzle, timesObj } = timerSettings;
	if (
		historyState.hasLoaded &&
		JSON.stringify(timesObj[puzzle] ?? []) ===
			JSON.stringify(latestHistory[puzzle] ?? [])
	) {
		return latestHistory;
	}

	timerSettings.timesObj = latestHistory;
	historyState.hasLoaded = true;
	renderRecentTimes();
	renderFullTimes();
	toasty({
		text: 'Solve history has changed. Check the updated list and try again.',
	});
	return null;
};

const clearTimes = () => {
	const failureMessage = 'Solve history could not be cleared.';
	const latestHistory = readHistoryForRemoval(failureMessage);
	if (latestHistory && commitHistory(latestHistory, [], failureMessage)) {
		setupForPuzzle();
	}
};

const deleteTime = (button) => {
	const index = Number(button.dataset.timeindex);
	const times = timerSettings.timesObj[timerSettings.puzzle] ?? [];

	if (!Number.isSafeInteger(index) || index < 0 || index >= times.length) {
		return;
	}

	const failureMessage = 'Solve could not be deleted.';
	const latestHistory = readHistoryForRemoval(failureMessage);
	if (!latestHistory) {
		return;
	}

	const remaining = latestHistory[timerSettings.puzzle].slice();
	remaining.splice(index, 1);
	if (!commitHistory(latestHistory, remaining, failureMessage)) {
		return;
	}
	renderRecentTimes();
	renderFullTimes();
};

export {
	getTimesForPuzzle,
	deleteTime,
	clearTimes,
	storeTime,
	removeNewClass,
	initTimesList,
};
