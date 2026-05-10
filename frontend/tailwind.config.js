/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg:           "#faf9f5",
        surface:      "#ffffff",
        "surface-muted": "#f0eee6",
        accent:       "#d97757",
        text:         "#2d2a26",
        "text-muted": "#6b6660",
        border:       "#e5e1d8",
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
}
