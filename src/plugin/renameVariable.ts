import type { TokenRename } from '@core/messages';
import { buildVariableIndex } from '@plugin/variableIndex';

/**
 * Renames a token's variable in place, so that everything linked to it stays linked. Does nothing
 * when the token was never applied. Throws when Figma has another variable with the new name.
 */
export async function renameVariable({ collection: collectionName, from, to }: TokenRename): Promise<void> {
	const collections = await figma.variables.getLocalVariableCollectionsAsync();
	const collection = collections.find(({ name }) => name === collectionName);
	if (!collection) return;

	const index = await buildVariableIndex([collection]);
	const variable = index.findInCollection(collection, toFigmaName(from));
	if (!variable) return;

	const newName = toFigmaName(to);
	if (index.findInCollection(collection, newName)) {
		throw new Error(`Figma already has a variable ${newName} in ${collectionName}. Rename or delete it in Figma first.`);
	}
	variable.name = newName;
}

/** Figma uses '/' for variable groups; token paths use '.'. */
function toFigmaName(tokenPath: string): string {
	return tokenPath.replace(/\./g, '/');
}
