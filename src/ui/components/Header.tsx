import { h } from 'preact';
import { useState } from 'preact/hooks';
import { Button, IconChevronDown16 } from '@create-figma-plugin/ui';
import { DocsDropdown } from './DocsDropdown';

const ISSUES_URL = 'https://github.com/vasiliy-dudin/figma-computed-variables/issues';

interface HeaderProps {
	/** Left out while there is no text to search in. */
	onFind?: () => void;
}

/** Row above the editor: search for the text below it, and help, away from the resize corner. */
export function Header({ onFind }: HeaderProps) {
	const [isHelpOpen, setIsHelpOpen] = useState(false);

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
					<DocsDropdown isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
				</div>
				<a class="header-link" href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
					Report an issue
				</a>
			</div>
		</div>
	);
}
