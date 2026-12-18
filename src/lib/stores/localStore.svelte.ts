import { browser } from '$app/environment';

export function localStore<T>(key: string, initial: T) {
	const serialize = (value: T) => JSON.stringify(value);
	const deserialize = (item: string): T => JSON.parse(item);

	function getInitialValue(): T {
		if (!browser) return initial;
		try {
			const stored = localStorage.getItem(key);
			return stored ? deserialize(stored) : initial;
		} catch {
			return initial;
		}
	}

	function persist(value: T) {
		if (!browser) return;
		try {
			localStorage.setItem(key, serialize(value));
		} catch {
			// Ignore storage quota or privacy-mode errors.
		}
	}

	let state = $state(getInitialValue());

	return {
		get value() {
			return state;
		},
		set(newValue: T) {
			state = newValue;
			persist(state);
		},
		update(updater: (current: T) => T) {
			state = updater(state);
			persist(state);
		}
	};
}
