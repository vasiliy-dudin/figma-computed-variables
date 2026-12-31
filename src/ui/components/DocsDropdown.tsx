import { h } from 'preact';
import { useEffect } from 'preact/hooks';
import type { RefObject } from 'preact';
import menuStyles from '@create-figma-plugin/ui/css/menu.module.css';

interface DocLink {
	label: string;
	url: string;
}

const DOC_LINKS: DocLink[] = [
	{ label: 'How to write formulas', url: 'https://vasiliy-dudin.github.io/figma-computed-variables/#expressions' },
	{ label: 'Examples', url: 'https://vasiliy-dudin.github.io/figma-computed-variables/#examples' },
	{ label: 'About the plugin', url: 'https://github.com/vasiliy-dudin/figma-computed-variables' },
];

interface DocsDropdownProps {
	isOpen: boolean;
	/** Holds the Help button and this menu. Clicks inside it do not close the menu: the button does that itself. */
	anchorRef: RefObject<HTMLElement | null>;
	onClose: () => void;
	onLoadExample: () => void;
}

export function DocsDropdown({ isOpen, anchorRef, onClose, onLoadExample }: DocsDropdownProps) {
	useEffect(() => {
		if (!isOpen) return;

		const handleClickOutside = (e: MouseEvent) => {
			if (anchorRef.current && !anchorRef.current.contains(e.target as Node)) {
				onClose();
			}
		};
		const handleEscape = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return;
			onClose();
			// The focused link disappears with the menu, and the keyboard would lose its place.
			if (anchorRef.current?.contains(document.activeElement)) anchorRef.current.querySelector('button')?.focus();
		};

		document.addEventListener('mousedown', handleClickOutside);
		document.addEventListener('keydown', handleEscape);
		return () => {
			document.removeEventListener('mousedown', handleClickOutside);
			document.removeEventListener('keydown', handleEscape);
		};
	}, [isOpen, onClose]);

	if (!isOpen) return null;

	return (
		<div class={`${menuStyles.menu} docs-menu`}>
			{DOC_LINKS.map((link) => (
				<a
					key={link.url}
					href={link.url}
					target="_blank"
					rel="noopener noreferrer"
					class={`${menuStyles.optionValue} docs-menu-link`}
				>
					{link.label}
				</a>
			))}
			<button type="button" class={`${menuStyles.optionValue} docs-menu-link`} onClick={onLoadExample}>
				Load a bigger example…
			</button>
		</div>
	);
}
