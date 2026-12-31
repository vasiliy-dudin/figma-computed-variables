/** Returns the count with its noun: "1 token", "2 tokens". */
export function pluralize(count: number, noun: string): string {
	return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
