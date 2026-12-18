import { statusNames, type Status } from './vocabulary.ts';
import './status-colours.css';

export function statusName(status: Status) {
	if (status === 'new') return 'New';
	if (status === 'ignored') return 'Ignored';
	return statusNames[status];
}

export function statusClass(status: Status) {
	if (status === 'new') return 'new';
	if (status === 5 || status === 'ignored') return undefined;
	return `status-${status}`;
}
