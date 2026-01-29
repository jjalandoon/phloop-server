/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'sunset-orange': '#FF6B35',
        'golden-yellow': '#F7931E',
        'tropical-teal': '#00B4D8',
        'ocean-blue': '#0077B6',
        'palm-green': '#2D6A4F',
        'bamboo': '#8B9556',
        'warm-sand': '#F4E8C1',
        'tropical-night': '#1A2634',
      },
      animation: {
        'wave': 'wave 3s ease-in-out infinite',
        'float-gentle': 'float-gentle 4s ease-in-out infinite',
        'slide-down': 'slide-down 0.3s ease-out',
      },
      keyframes: {
        'wave': {
          '0%, 100%': { transform: 'translateX(0) translateY(0)' },
          '50%': { transform: 'translateX(5px) translateY(-5px)' },
        },
        'float-gentle': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        'slide-down': {
          '0%': { transform: 'translate(-50%, -100%)', opacity: '0' },
          '100%': { transform: 'translate(-50%, 0)', opacity: '1' },
        },
      }
    },
  },
  plugins: [],
}
