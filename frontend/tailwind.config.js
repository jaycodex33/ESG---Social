/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      boxShadow: {
        'card-sm': '0 1px 3px rgba(10, 60, 45, 0.06), 0 1px 2px rgba(10, 60, 45, 0.04)',
        'card-md': '0 6px 20px -4px rgba(10, 60, 45, 0.14), 0 2px 6px -2px rgba(10, 60, 45, 0.07)',
        'modal': '0 20px 50px -12px rgba(10, 40, 30, 0.25)',
      },
      keyframes: {
        fadeSlideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px) scale(0.96)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        dropdownOpen: {
          '0%': { opacity: '0', transform: 'translateY(-8px) scaleY(0.94)', transformOrigin: 'top center' },
          '100%': { opacity: '1', transform: 'translateY(0) scaleY(1)', transformOrigin: 'top center' },
        },
        progressSlide: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(200%)' },
        },
        rowHighlight: {
          '0%': { backgroundColor: 'rgba(209, 250, 229, 0.95)' },
          '100%': { backgroundColor: 'rgba(236, 253, 245, 0.7)' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        marqueeScroll: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        shimmerSweep: {
          '0%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
          '100%': { backgroundPosition: '0% 50%' },
        },
        barGrow: {
          '0%': { transform: 'scaleY(0.25)', opacity: '0.4' },
          '100%': { transform: 'scaleY(1)', opacity: '1' },
        },
      },
      animation: {
        'fade-slide-up': 'fadeSlideUp 0.44s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'dashboard-enter': 'fadeSlideUp 0.75s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'dropdown-open': 'dropdownOpen 0.36s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'progress-slide': 'progressSlide 3.4s ease-in-out infinite',
        'row-highlight': 'rowHighlight 1.4s ease-out forwards',
        'float-slow': 'floatSlow 5s ease-in-out infinite',
        'marquee-scroll': 'marqueeScroll 28s linear infinite',
        'shimmer-sweep': 'shimmerSweep 8s ease infinite',
        'bar-grow': 'barGrow 1.2s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
    },
  },
  plugins: [],
};
