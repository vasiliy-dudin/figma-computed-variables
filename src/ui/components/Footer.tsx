import { h } from 'preact';
import { IconCheck16 } from '@create-figma-plugin/ui';
import { pluralize } from '@ui/pluralize';

interface FooterProps {
	tokenCount: number;
	collectionCount: number;
	isSaved: boolean;
}

/** Status only: a button here would sit next to the corner that resizes the window. */
export function Footer({ tokenCount, collectionCount, isSaved }: FooterProps) {
	return (
		<div class="footer">
			{tokenCount > 0 && <span>{`${pluralize(tokenCount, 'token')}, ${pluralize(collectionCount, 'collection')}`}</span>}
			{isSaved && (
				<span class="footer-saved">
					<IconCheck16 />
					Saved
				</span>
			)}
		</div>
	);
}
