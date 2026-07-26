/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./public/**/*.{html,js}'],
  theme: {
    extend: {
      colors: {
        bg: '#020203',
        panel: '#0a0b0d',
        card: '#101114',
        bdr: '#26282e',
        'bdr-a': '#666c79',
        accent: '#d6dbe5',
        'accent-hover': '#ffffff'
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace']
      }
    }
  },
  plugins: []
}
