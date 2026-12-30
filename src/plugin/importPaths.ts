// Prefix for a placeholder path when a referenced variable cannot be named, e.g. it lives in a
// library not available to this plugin. Guaranteed not to collide with a real dot-path, so the
// existing reference validator reports it as a clear "token not found" error at Apply time
// instead of the value silently vanishing.
const UNRESOLVED_REFERENCE_PREFIX = 'unresolved-variable:';

/** What Import needs to write a reference that leads back to the same variable. */
export interface ImportPaths {
	// Collection names by collection id; library collections are not listed.
	collectionNames: Map<string, string>;
	// How many local variables have each bare dot-path.
	barePathCounts: Map<string, number>;
	localIds: Set<string>;
}

/** Dot-path of a variable without its collection; Figma uses '/' for groups. */
export function toDotPath(variable: Variable): string {
	return variable.name.replace(/\//g, '.');
}

/** Collect the names of the local collections and variables; returns what toReferencePath needs. */
export function buildImportPaths(collections: VariableCollection[], variables: Variable[]): ImportPaths {
	const barePathCounts = new Map<string, number>();
	for (const variable of variables) {
		const path = toDotPath(variable);
		barePathCounts.set(path, (barePathCounts.get(path) ?? 0) + 1);
	}
	return {
		collectionNames: new Map(collections.map(c => [c.id, c.name])),
		barePathCounts,
		localIds: new Set(variables.map(v => v.id)),
	};
}

/** Placeholder for a variable that cannot be named; returns a path the validator will flag. */
export function unresolvedPath(variableId: string): string {
	return `${UNRESOLVED_REFERENCE_PREFIX}${variableId}`;
}

/**
 * Path to write in a {reference} to this variable. Bare when that is enough, and prefixed with the
 * collection when the bare path would lead Apply elsewhere: another collection has the same
 * path, or the path starts with a collection's name and would be read as prefixed by it.
 */
export function toReferencePath(variable: Variable, paths: ImportPaths): string {
	const barePath = toDotPath(variable);
	const collectionName = paths.collectionNames.get(variable.variableCollectionId);
	const sameNamed = paths.barePathCounts.get(barePath) ?? 0;

	if (collectionName === undefined) {
		// A library variable: its bare name must not silently link to a local variable instead.
		// A collection that extends a library one lists the library's variables as its own.
		const isLibraryOnly = !paths.localIds.has(variable.id);
		return isLibraryOnly && sameNamed > 0 ? unresolvedPath(variable.id) : barePath;
	}

	const [firstSegment, ...rest] = barePath.split('.');
	const looksPrefixed = rest.length > 0 && [...paths.collectionNames.values()].includes(firstSegment);
	return sameNamed > 1 || looksPrefixed ? `${collectionName}.${barePath}` : barePath;
}
