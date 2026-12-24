export function BrandMark({ className }: { className?: string }) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.75"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			focusable="false"
			className={className ? `app-brand-mark ${className}` : "app-brand-mark"}
		>
			<path d="M6.2 11.7C6.2 8.4 6.8 5.2 7.8 4.2c.5-.5 1.3.2 2.4 2.1 1.2-.3 2.4-.3 3.6 0 1.1-1.9 1.9-2.6 2.4-2.1 1 1 1.6 4.2 1.6 7.5" />
			<rect
				x="9.3"
				y="8.4"
				width="1.5"
				height="2.4"
				rx="0.75"
				fill="currentColor"
				stroke="none"
			/>
			<rect
				x="13.2"
				y="8.4"
				width="1.5"
				height="2.4"
				rx="0.75"
				fill="currentColor"
				stroke="none"
			/>
			<path
				d="M4.5 11 12 14l-1.3 2.8-7.7-3Z"
				fill="currentColor"
				fillOpacity="0.1"
			/>
			<path
				d="M19.5 11 12 14l1.3 2.8 7.7-3Z"
				fill="currentColor"
				fillOpacity="0.1"
			/>
			<path d="M4.5 14.4v3.4L12 20.8l7.5-3v-3.4" />
		</svg>
	);
}
