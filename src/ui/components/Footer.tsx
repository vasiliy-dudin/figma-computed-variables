import { h } from 'preact';
import { pluralize } from '@ui/pluralize';

interface FooterProps {
	tokenCount: number;
	collectionCount: number;
}

/** Status only: a button here would sit next to the corner that resizes the window. */
export function Footer({ tokenCount, collectionCount }: FooterProps) {
	return (
		<div class="footer">
			{tokenCount > 0 && `${pluralize(tokenCount, 'token')}, ${pluralize(collectionCount, 'collection')}`}
		</div>
	);
}
