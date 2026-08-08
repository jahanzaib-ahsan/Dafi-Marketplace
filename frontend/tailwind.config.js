/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0b0c10",
        panel: "#14151b",
        accent: "#6c5ce7",
      },
    },
  },
  plugins: [],
};
