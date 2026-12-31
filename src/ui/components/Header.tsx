import { h } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { Button, IconButton, IconChevronDown16, IconClose16 } from '@create-figma-plugin/ui';
import { DocsDropdown } from './DocsDropdown';

const ISSUES_URL = 'https://github.com/vasiliy-dudin/figma-computed-variables/issues';

interface HeaderProps {
	onToggleSearch: () => void;
	isSearchOpen: boolean;
	isEditorEmpty: boolean;
}

/** Row above the editor: search for the text below it, and help, away from the resize corner. */
export function Header({ onToggleSearch, isSearchOpen, isEditorEmpty }: HeaderProps) {
	const helpRef = useRef<HTMLDivElement>(null);
	const [isHelpOpen, setIsHelpOpen] = useState(false);
	// Clearing the text while the panel is open must leave a way to close it.
	const canToggleSearch = !isEditorEmpty || isSearchOpen;

	return (
		<div class="header">
			{canToggleSearch && (
				<Button aria-expanded={isSearchOpen} onClick={onToggleSearch} secondary>Find and replace</Button>
			)}
			{isSearchOpen && (
				<IconButton aria-label="Close find and replace" title="Close" onClick={onToggleSearch}>
					<IconClose16 />
				</IconButton>
			)}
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
