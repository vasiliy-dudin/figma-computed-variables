import { h } from 'preact';
import { useState } from 'preact/hooks';
import { Button, IconChevronDown16 } from '@create-figma-plugin/ui';
import { DocsDropdown } from './DocsDropdown';

const ISSUES_URL = 'https://github.com/vasiliy-dudin/figma-computed-variables/issues';

/** Row above the editor: help, away from the resize corner. */
export function Header() {
	const [isHelpOpen, setIsHelpOpen] = useState(false);

	return (
		<div class="header">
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
