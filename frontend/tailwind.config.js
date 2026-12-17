/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#052044ff",
          100: "#a21f69ff",
          500: "#3b82f6",
          600: "#2563eb",
          700: "#21293dff",
          800: "#050d27ff",
          900: "#757c8fff",
        },
      },
    },
  },
  plugins: [],
}
