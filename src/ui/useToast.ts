import { useEffect, useState } from 'preact/hooks';

const TOAST_DURATION_MS = 2000;

export interface ToastState {
	message: string;
	/** Differs for every toast, so that repeating a message restarts its animation. */
	id: number;
}

/** Holds the short message on screen; returns it and the function that shows a new one. */
export function useToast(): [ToastState | null, (message: string) => void] {
	const [toast, setToast] = useState<ToastState | null>(null);

	useEffect(() => {
		if (!toast) return;
		const timer = setTimeout(() => setToast(null), TOAST_DURATION_MS);
		return () => clearTimeout(timer);
	}, [toast]);

	return [toast, message => setToast({ message, id: Date.now() })];
}
