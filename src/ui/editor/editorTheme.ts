import { EditorView } from '@codemirror/view';
import { HIGHLIGHT_CLASS } from './jsonHighlight';

// Fixed, not Figma's variables: the JSON field stays dark in the light theme too, where the
// token colours stand out more.
const COLOR = {
	background: '#1e1e1e',
	surface: '#2c2c2c',
	text: '#ffffff',
	muted: '#b8b8b8',
	gutter: '#8f8f8f',
	literal: '#ffb27a',
	reference: '#8cc8ff',
	colorFunction: '#d3b0ff',
	error: '#ff8f7d',
	selection: '#3f5f8f',
	// Translucent, because an opaque line would hide the selection drawn beneath it.
	activeLine: 'rgba(140, 200, 255, 0.09)',
	occurrence: 'rgba(255, 255, 255, 0.16)',
	match: 'rgba(255, 205, 41, 0.35)',
	currentMatch: '#ffcd29',
	onCurrentMatch: '#1e1e1e',
} as const;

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
	'.cm-content': { padding: '8px 0', caretColor: COLOR.text },
	'.cm-cursor, .cm-dropCursor': { borderLeftColor: COLOR.text },
	[`& > .cm-scroller > ${SELECTION}, &.cm-focused > .cm-scroller > ${SELECTION}`]: { backgroundColor: COLOR.selection },
	'.cm-gutters': { backgroundColor: COLOR.background, color: COLOR.gutter, border: 'none' },
	'.cm-activeLine, .cm-activeLineGutter': { backgroundColor: COLOR.activeLine },
	'.cm-activeLineGutter': { color: COLOR.text },
	'.cm-foldPlaceholder': { backgroundColor: COLOR.surface, border: 'none', color: COLOR.muted },
	'&.cm-focused .cm-matchingBracket, .cm-selectionMatch': { backgroundColor: COLOR.occurrence },
	'&.cm-focused .cm-nonmatchingBracket': { backgroundColor: 'transparent', color: COLOR.error },
	// The search panel is part of the window around the field, so it follows Figma's theme.
	'.cm-panels': { backgroundColor: 'var(--figma-color-bg)', color: 'var(--figma-color-text)' },
	'.cm-panels.cm-panels-top': { borderBottom: 'none' },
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
};

/** The look of the JSON field, the same in Figma's light and dark themes. */
export const editorTheme = EditorView.theme({ ...layout, ...tokens }, { dark: true });
