module.exports = {
  content: ['./*.html', './js/*.js'],
  safelist: ['bg-emerald-500','bg-red-500','bg-slate-500','bg-orange-500'],
  theme: { extend: { colors: { brand: {50:'#ecfdf5',100:'#d1fae5',500:'#10b981',600:'#059669',700:'#047857',800:'#065f46',900:'#064e3b',dark:'#042f24'},
    forest: {800:'#064e3b',900:'#022c22',950:'#012018'} } } },
  plugins: [require('@tailwindcss/forms'), require('@tailwindcss/container-queries')],
};
