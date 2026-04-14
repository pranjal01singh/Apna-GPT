/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      boxShadow: {
        glow: "0 20px 60px -30px rgba(15, 118, 110, 0.45)",
      },
    },
  },
  plugins: [],
};
