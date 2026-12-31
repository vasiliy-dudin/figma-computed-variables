import { h } from 'preact';
import { useMemo } from 'preact/hooks';
import { Text } from '@codemirror/state';
import { Button, IconWarning16 } from '@create-figma-plugin/ui';
import { ValidationError } from '@core/types';
import { repairFor } from '@ui/editor/problemMarks';
import { findPositions, locateError } from '@ui/editor/tokenPositions';
import type { TextRange } from '@ui/editor/tokenPositions';
import { pluralize } from '@ui/pluralize';

interface ErrorDisplayProps {
	errors: ValidationError[];
	jsonText: string;
	/** Whether Apply waits for these errors, or can be tried again as it is. */
	isApplyBlocked: boolean;
	onShowInEditor: (range: TextRange) => void;
	onFix: (range: TextRange, replacement: string) => void;
}

/** Problems in the JSON, or from the last Apply or Import. A click shows the place in the editor. */
export function ErrorDisplay({ errors, jsonText, isApplyBlocked, onShowInEditor, onFix }: ErrorDisplayProps) {
	const positions = findPositions(jsonText);
	const lines = useMemo(() => Text.of(jsonText.split('\n')), [jsonText]);
	const count = pluralize(errors.length, 'problem');

	return (
		<section class="problems">
			<h2 class="problems-heading">{isApplyBlocked ? `Fix ${count} to apply` : count}</h2>
			<ul class="problems-list">
				{errors.map((error, i) => {
					const range = locateError(error, positions, jsonText);
					const repair = range && repairFor(error, range, jsonText);
					const place = describePlace(error, range && lines.lineAt(range.from).number);
					return (
						<li key={i} class="problem-row">
							<button type="button" class="problem" disabled={!range} onClick={() => range && onShowInEditor(range)}>
								<span class="problem-icon"><IconWarning16 /></span>
								<span class="problem-text">
									<span class="problem-message">{error.message}</span>
									{place && <span class="problem-place">{place}</span>}
								</span>
							</button>
							{repair && <Button secondary onClick={() => onFix(range, repair.text)}>{repair.label}</Button>}
						</li>
					);
				})}
			</ul>
		</section>
	);
}

/** Only a place found in the text is named: "figma" and "unknown" stand for no collection at all. */
function describePlace(error: ValidationError, line: number | null): string {
	if (line === null) return '';
	if (error.token === '') return `Line ${line}`;
	return `Line ${line}, ${error.collection}.${error.token}${error.mode ? ` (${error.mode})` : ''}`;
}
