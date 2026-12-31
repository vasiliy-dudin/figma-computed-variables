import { EditorView } from '@codemirror/view';
import { HIGHLIGHT_CLASS } from './jsonHighlight';

// Fixed, not Figma's variables: the JSON field stays dark in the light theme too, where the
// token colours stand out more.
const COLOR = {
	background: '#1e1e1e',
	surface: '#2c2c2c',
	border: '#4d4d4d',
	text: '#ffffff',
	muted: '#b8b8b8',
	gutter: '#8f8f8f',
	literal: '#ffb27a',
	reference: '#8cc8ff',
	colorFunction: '#d3b0ff',
	error: '#ff8f7d',
	selection: '#3f5f8f',
	activeOption: '#0a6dc2',
	// Translucent, because an opaque line would hide the selection drawn beneath it.
	activeLine: 'rgba(140, 200, 255, 0.09)',
	occurrence: 'rgba(255, 255, 255, 0.16)',
	indentGuide: 'rgba(255, 255, 255, 0.14)',
	match: 'rgba(255, 205, 41, 0.35)',
	currentMatch: '#ffcd29',
	onCurrentMatch: '#1e1e1e',
} as const;

/** Where CodeMirror starts the text of a line. */
const LINE_PADDING_LEFT = '6px';

/** The longest value text and the padding around it. */
const VALUE_COLUMN_MAX_WIDTH = '160px';

/**
 * An invisible fixed background makes the browser wait for the new lines before it shows the text
 * scrolled. Otherwise a fast scroll in a long text runs ahead of CodeMirror and shows an empty field.
 */
const DRAW_BEFORE_SCROLL = 'linear-gradient(transparent, transparent) fixed';

/** The shape of IconChevronRightLarge24, so that the fold arrows match the other icons. */
const CHEVRON_RIGHT =
	"path('M10.1464 16.3536c-.19522-.1953-.19522-.5119 0-.7072L13.7929 12l-3.6465-3.64645c-.19522-.19526-.19522-.51184 0-.7071.1953-.19527.5119-.19527.7072 0l4 3.99995c.1952.1953.1952.5119 0 .7072l-4 4c-.1953.1952-.5119.1952-.7072 0')";

const SELECTION = '.cm-selectionLayer .cm-selectionBackground';

const layout = {
	'&': { color: COLOR.muted },
	'&.cm-focused': { outline: 'none' },
	// The field is the scrolling part alone, because the search panel sits above it.
	// Clipped, because a border radius leaves the scrollbars square and they cover three of the corners.
	'.cm-scroller': {
		clipPath: 'inset(0 round var(--border-radius-12))',
		backgroundColor: COLOR.background,
		colorScheme: 'dark',
	},
	'.cm-content': { padding: '8px 0', caretColor: COLOR.text, background: DRAW_BEFORE_SCROLL },
	'.cm-cursor, .cm-dropCursor': { borderLeftColor: COLOR.text },
	[`& > .cm-scroller > ${SELECTION}, &.cm-focused > .cm-scroller > ${SELECTION}`]: { backgroundColor: COLOR.selection },
	'.cm-gutters': { backgroundColor: COLOR.background, color: COLOR.gutter, border: 'none' },
	'.cm-activeLine, .cm-activeLineGutter': { backgroundColor: COLOR.activeLine },
	'.cm-activeLineGutter': { color: COLOR.text },
	'.cm-indent-guides': {
		backgroundImage: `repeating-linear-gradient(to right, ${COLOR.indentGuide} 0 1px, transparent 1px var(--indent-step))`,
		backgroundPosition: `${LINE_PADDING_LEFT} 0`,
		backgroundSize: 'var(--indent-width) 100%',
		backgroundRepeat: 'no-repeat',
	},
	'.cm-placeholder': { color: COLOR.muted },
	'.cm-foldPlaceholder': { backgroundColor: COLOR.surface, border: 'none', color: COLOR.muted },
	'&.cm-focused .cm-matchingBracket, .cm-selectionMatch': { backgroundColor: COLOR.occurrence },
	'&.cm-focused .cm-nonmatchingBracket': { backgroundColor: 'transparent', color: COLOR.error },
	// The search panel is part of the window around the field, so it follows Figma's theme.
	'.cm-panels': { backgroundColor: 'var(--figma-color-bg)', color: 'var(--figma-color-text)' },
	'.cm-panels.cm-panels-top': { borderBottom: 'none' },
};

const folding = {
	'.cm-foldGutter .cm-gutterElement': { display: 'flex', alignItems: 'center' },
	// CodeMirror's arrows are characters, which each font draws at its own height.
	'.cm-foldGutter span': { width: '16px', height: '16px', padding: '0', fontSize: '0' },
	'.cm-foldGutter span::before': {
		content: '""',
		display: 'block',
		width: '24px',
		height: '24px',
		// The icon's own empty edges would make the column wider.
		margin: '-4px',
		backgroundColor: 'currentColor',
		clipPath: CHEVRON_RIGHT,
	},
	// The title is the only thing that tells the two arrows apart.
	'.cm-foldGutter span[title="Fold line"]': { transform: 'rotate(90deg)' },
};

const tokens = {
	[`.${HIGHLIGHT_CLASS.name}`]: { color: COLOR.text, fontWeight: 'var(--font-weight-bold)' },
	[`.${HIGHLIGHT_CLASS.service}`]: { color: COLOR.muted },
	[`.${HIGHLIGHT_CLASS.literal}`]: { color: COLOR.literal },
	[`.${HIGHLIGHT_CLASS.reference}`]: { color: COLOR.reference },
	[`.${HIGHLIGHT_CLASS.colorFunction}`]: { color: COLOR.colorFunction },
	'.cm-searchMatch': { backgroundColor: COLOR.match },
	'.cm-searchMatch-selected': { backgroundColor: COLOR.currentMatch },
	// After the token colours, which are hard to read on this yellow.
	'.cm-searchMatch-selected, .cm-searchMatch-selected *': { color: COLOR.onCurrentMatch },
	'.cm-lintRange-error': {
		backgroundImage: 'none',
		textDecoration: `underline wavy ${COLOR.error}`,
		textUnderlineOffset: '3px',
	},
};

const values = {
	// See-through, so that the column hides the text only right under a value.
	'.cm-gutters.cm-gutters-after': { backgroundColor: 'transparent', pointerEvents: 'none' },
	'.cm-value-gutter .cm-gutterElement': { display: 'flex', justifyContent: 'flex-end' },
	'.cm-value-gutter .cm-activeLineGutter': { backgroundColor: 'transparent' },
	// Carries the highlight on under the column, which has none of its own.
	'.cm-activeLine': { boxShadow: `${VALUE_COLUMN_MAX_WIDTH} 0 0 ${COLOR.activeLine}` },
	'.cm-value': {
		display: 'flex',
		minHeight: '1lh',
		alignItems: 'center',
		padding: '0 12px 0 8px',
		backgroundColor: COLOR.background,
		color: COLOR.muted,
		pointerEvents: 'auto',
	},
	'.cm-activeLineGutter .cm-value': { backgroundImage: `linear-gradient(${COLOR.activeLine}, ${COLOR.activeLine})` },
	'.cm-value-missing': { color: COLOR.error },
	'.cm-value-text': { maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
	'.cm-swatch': {
		display: 'inline-block',
		flexShrink: '0',
		width: '12px',
		height: '12px',
		borderRadius: '3px',
		boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.6)',
		background:
			'linear-gradient(var(--swatch-color), var(--swatch-color)), repeating-conic-gradient(#cfcfcf 0 25%, #ffffff 0 50%) 0 0 / 6px 6px',
	},
};

const tooltips = {
	'.cm-tooltip': {
		overflow: 'hidden',
		border: `1px solid ${COLOR.border}`,
		borderRadius: '8px',
		backgroundColor: COLOR.surface,
		color: COLOR.text,
		boxShadow: 'var(--box-shadow-menu)',
	},
	'.cm-tooltip.cm-tooltip-autocomplete > ul': { padding: '4px', maxHeight: '220px', fontFamily: 'var(--font-family)' },
	'.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
		display: 'flex',
		alignItems: 'center',
		gap: '8px',
		padding: '4px 8px',
		borderRadius: '4px',
		lineHeight: 'var(--line-height-base)',
	},
	'.cm-tooltip-autocomplete ul li[aria-selected]': { background: COLOR.activeOption, color: COLOR.text },
	'.cm-completionLabel': { flex: '1' },
	'.cm-completionMatchedText': { textDecoration: 'none', fontWeight: 'var(--font-weight-bold)' },
	'.cm-completionDetail': { marginLeft: '16px', fontStyle: 'normal', color: 'inherit', opacity: '0.75' },
	'.cm-diagnostic': { maxWidth: '360px', padding: '8px 12px', border: 'none', fontFamily: 'var(--font-family)' },
	'.cm-diagnosticAction': {
		display: 'block',
		margin: '8px 0 0',
		padding: '0 8px',
		border: `1px solid ${COLOR.border}`,
		borderRadius: 'var(--border-radius-6)',
		backgroundColor: 'transparent',
	},
};

/** The look of the JSON field, the same in Figma's light and dark themes. */
export const editorTheme = EditorView.theme({ ...layout, ...folding, ...tokens, ...values, ...tooltips }, { dark: true });
