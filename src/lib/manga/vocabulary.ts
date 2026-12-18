export type NumberedStatus = 1 | 2 | 3 | 4 | 5;

export type RecordedStatus = NumberedStatus | 'ignored';

export type Status = 'new' | RecordedStatus;

export const statusNames: Record<NumberedStatus, string> = {
	1: 'Unfamiliar',
	2: 'Recognized',
	3: 'Familiar',
	4: 'Confident',
	5: 'Known'
};

export function encountered(status: Status): RecordedStatus {
	return status === 'new' ? 1 : status;
}
