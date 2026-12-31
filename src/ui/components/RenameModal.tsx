import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Modal, Textbox } from '@create-figma-plugin/ui';
import type { EditorView } from '@codemirror/view';
import type { RefObject } from 'preact';
import { applyRename, countReferences, describeNameProblem, isSameRename, planRename } from '@ui/editor/tokenRename';
import type { RenamePlan, RenameTarget } from '@ui/editor/tokenRename';
import { onPluginMessage, sendToPlugin } from '@ui/messaging';
import { pluralize } from '@ui/pluralize';

interface RenameModalProps {
	/** The token to rename, or null while the window is closed. */
	target: RenameTarget | null;
	jsonText: string;
	viewRef: RefObject<EditorView | null>;
	onClose: () => void;
	onRenamed: (newPath: string) => void;
	/** Figma refused to rename a variable after undo or redo, not from this window. */
	onUndoFailed: (message: string) => void;
}

/** Asks for the new name, renames the variable in Figma, and only then changes the JSON. */
export function RenameModal({ target, jsonText, viewRef, onClose, onRenamed, onUndoFailed }: RenameModalProps) {
	const [newName, setNewName] = useState('');
	const [figmaProblem, setFigmaProblem] = useState<string | null>(null);
	const [isRenaming, setIsRenaming] = useState(false);
	const pendingPlanRef = useRef<RenamePlan | null>(null);

	useEffect(() => {
		setNewName(target?.name ?? '');
		setFigmaProblem(null);
	}, [target]);

	useEffect(() => {
		return onPluginMessage((msg) => {
			if (msg.type !== 'RENAME_SUCCESS' && msg.type !== 'RENAME_ERROR') return;
			const plan = pendingPlanRef.current;
			if (!plan || !isSameRename(plan.rename, msg.rename)) {
				if (msg.type === 'RENAME_ERROR') onUndoFailed(msg.error);
				return;
			}
			pendingPlanRef.current = null;
			setIsRenaming(false);

			if (msg.type === 'RENAME_ERROR') {
				setFigmaProblem(msg.error);
				return;
			}
			if (!viewRef.current) return;
			applyRename(viewRef.current, plan);
			onRenamed(plan.rename.to);
		});
	}, []);

	const problem = target && (describeNameProblem(jsonText, target, newName) ?? figmaProblem);
	const canRename = !isRenaming && !problem && newName !== '' && newName !== target?.name;

	function handleRename(): void {
		const plan = target && canRename ? planRename(jsonText, target, newName) : null;
		if (!plan) return;
		pendingPlanRef.current = plan;
		setIsRenaming(true);
		sendToPlugin({ type: 'RENAME_VARIABLE', rename: plan.rename });
	}

	function handleNameInput(value: string): void {
		setNewName(value);
		setFigmaProblem(null);
	}

	function handleClose(): void {
		// Figma is already renaming: closing now would leave the JSON with the old name.
		if (!isRenaming) onClose();
	}

	return (
		<Modal
			open={target !== null}
			title={`Rename ${target?.path ?? ''}`}
			onCloseButtonClick={handleClose}
			onEscapeKeyDown={handleClose}
			onOverlayClick={handleClose}
		>
			<div class="modal-body">
				<label class="modal-label" for="rename-name">New name</label>
				<Textbox
					id="rename-name"
					value={newName}
					onValueInput={handleNameInput}
					onKeyDown={(event: KeyboardEvent) => event.key === 'Enter' && handleRename()}
				/>
				<p class={problem ? 'modal-hint modal-hint--error' : 'modal-hint'} aria-live="polite">
					{problem || (target && describeEffect(countReferences(jsonText, target)))}
				</p>
				<div class="modal-actions">
					<Button secondary onClick={handleClose}>Cancel</Button>
					<Button onClick={handleRename} disabled={!canRename}>Rename</Button>
				</div>
			</div>
		</Modal>
	);
}

function describeEffect(referenceCount: number): string {
	const updated = referenceCount > 0 ? `${pluralize(referenceCount, 'place')} that use it, and the variable in Figma` : 'the variable in Figma too';
	return `Updates ${updated}. Your layers stay linked.`;
}
