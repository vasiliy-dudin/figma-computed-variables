/** Thrown when a token refers back to itself, directly or through other tokens. */
export class CircularDependencyError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'CircularDependencyError';
	}
}
