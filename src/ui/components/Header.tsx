import { h } from 'preact';
import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { Button, IconChevronDown16 } from '@create-figma-plugin/ui';
import { DocsDropdown } from './DocsDropdown';

const ISSUES_URL = 'https://github.com/vasiliy-dudin/figma-computed-variables/issues';

interface HeaderProps {
	children: ComponentChildren;
}

/** Row above the editor: its toolbar, and help, away from the resize corner. */
export function Header({ children }: HeaderProps) {
	const helpRef = useRef<HTMLDivElement>(null);
	const [isHelpOpen, setIsHelpOpen] = useState(false);

	return (
		<div class="header">
			{children}
			<div class="header-help">
				<div ref={helpRef} class="position-relative">
					<Button aria-expanded={isHelpOpen} onClick={() => setIsHelpOpen(!isHelpOpen)} secondary>
						<span class="header-button-label">
							Help
							<IconChevronDown16 />
						</span>
					</Button>
					<DocsDropdown isOpen={isHelpOpen} anchorRef={helpRef} onClose={() => setIsHelpOpen(false)} />
				</div>
				<a class="header-link" href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
					Report an issue
				</a>
			</div>
		</div>
	);
}
