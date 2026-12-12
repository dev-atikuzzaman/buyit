module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}', './lib/**/*.{js,jsx}'],
  theme: { extend: {
    colors: {
      pat: '#2F7A66', lal: '#C2453F', hol: '#F2C94C', mist: '#F6F8F5', ink: '#1F2D2A',
      navy: '#0D1B2A', 'navy-mid': '#1A2E42', 'navy-light': '#1E3A5F',
      gold: '#F4A300', 'gold-light': '#FFD166',
      surface: 'var(--bg-surface)', alt: 'var(--bg-surface-alt)', header: 'var(--bg-header)',
      main: 'var(--text-primary)', sub: 'var(--text-secondary)', inverse: 'var(--text-inverse)', 'on-accent': 'var(--on-accent)',
      line: 'var(--border)', accent: 'var(--accent)', 'accent-soft': 'var(--accent-soft)',
      warn: 'var(--warning)', 'warn-soft': 'var(--warning-soft)', danger: 'var(--danger)', 'danger-soft': 'var(--danger-soft)',
      success: 'var(--success)', 'success-soft': 'var(--success-soft)',
    },
    backgroundImage: {
      'accent-grad': 'var(--accent-gradient)',
      'navy-grad': 'linear-gradient(135deg,#0D1B2A 0%,#1A2E42 60%,#1E3A5F 100%)',
      'gold-grad': 'linear-gradient(135deg,#F4A300,#E8940A)',
    },
  } },
  plugins: [],
};
