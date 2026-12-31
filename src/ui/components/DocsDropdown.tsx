import { h } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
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
	onClose: () => void;
	onLoadExample: () => void;
}

export function DocsDropdown({ isOpen, onClose, onLoadExample }: DocsDropdownProps) {
	const dropdownRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!isOpen) return;

		const handleClickOutside = (e: MouseEvent) => {
			if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
				onClose();
			}
		};

		document.addEventListener('mousedown', handleClickOutside);
		return () => document.removeEventListener('mousedown', handleClickOutside);
	}, [isOpen, onClose]);

	if (!isOpen) return null;

	return (
		<div ref={dropdownRef} class={`${menuStyles.menu} docs-menu`}>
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
