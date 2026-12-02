import { timerSettings } from './settings.js';
import { setConfig } from './timer-config.js';
import { toasty } from './toasties.js';

const initSounds = () => {
	const savedPreference = timerSettings.configObj.soundsOn;
	const sounds =
		typeof savedPreference === 'boolean'
			? savedPreference
			: timerSettings.defaults.soundsOn;

	timerSettings.soundsOn = sounds;
	console.log(`timerSettings.soundsOn: ${timerSettings.soundsOn}`);

	if (timerSettings.soundCheckbox) {
		timerSettings.soundCheckbox.checked = sounds;
	}
};

const checkSoundsCheckbox = () => {
	timerSettings.soundsOn = timerSettings.soundCheckbox.checked;
	console.log(`timerSettings.soundsOn: ${timerSettings.soundsOn}`);
	toasty({
		text: `Sounds: ${timerSettings.soundsOn ? 'on' : 'off'}`,
	});
	setConfig();
};

export { initSounds, checkSoundsCheckbox };
