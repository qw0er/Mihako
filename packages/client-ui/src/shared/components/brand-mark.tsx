export function BrandMark({ className }: { className?: string }) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 24 24"
			fill="currentColor"
			aria-hidden="true"
			focusable="false"
			className={className ? `app-brand-mark ${className}` : "app-brand-mark"}
		>
			<path
				fillRule="evenodd"
				d="M6 10.1C6 7 6.8 2 8.2 2Q9 2 10.8 4.3Q12 4.1 13.2 4.3Q15 2 15.8 2C17.2 2 18 7 18 10.1L12 12.6Z M9.2 7.3h1.6v2.3H9.2Z M13.2 7.3h1.6v2.3h-1.6Z"
			/>
			<path d="M1 14.8 3.7 10.8 12 14.3 20.3 10.8 23 14.8 20 15.9V19.5L12 22.5 4 19.5V15.9Z" />
		</svg>
	);
}
