import { h } from 'preact';
import { useState } from 'preact/hooks';
import { Button, IconChevronDown16 } from '@create-figma-plugin/ui';
import type { ExampleOptions } from '@core/constants';
import { DocsDropdown } from './DocsDropdown';
import { ExampleConfigModal } from './ExampleConfigModal';

const ISSUES_URL = 'https://github.com/vasiliy-dudin/figma-computed-variables/issues';

interface HeaderProps {
	/** Left out while there is no text to search in. */
	onFind?: () => void;
	isEditorEmpty: boolean;
	onLoadExample: (options: ExampleOptions) => void;
}

/** Row above the editor: search for the text below it, and help, away from the resize corner. */
export function Header({ onFind, isEditorEmpty, onLoadExample }: HeaderProps) {
	const [isHelpOpen, setIsHelpOpen] = useState(false);
	const [isExampleOpen, setIsExampleOpen] = useState(false);

	function handleOpenExample(): void {
		setIsHelpOpen(false);
		setIsExampleOpen(true);
	}

	function handleLoadExample(options: ExampleOptions): void {
		setIsExampleOpen(false);
		onLoadExample(options);
	}

	return (
		<div class="header">
			{onFind && <Button onClick={onFind} secondary>Find and replace</Button>}
			<div class="header-help">
				<div class="position-relative">
					<Button onClick={() => setIsHelpOpen(true)} secondary>
						<span class="header-button-label">
							Help
							<IconChevronDown16 />
						</span>
					</Button>
					<DocsDropdown isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} onLoadExample={handleOpenExample} />
				</div>
				<a class="header-link" href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
					Report an issue
				</a>
			</div>
			<ExampleConfigModal
				open={isExampleOpen}
				isReplacing={!isEditorEmpty}
				onClose={() => setIsExampleOpen(false)}
				onConfirm={handleLoadExample}
			/>
		</div>
	);
}
