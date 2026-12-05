module.exports = {
  content: ['./app/**/*.{js,jsx}'],
  theme: { extend: {
    colors: {
      pat: '#2F7A66', lal: '#C2453F', hol: '#F2C94C', mist: '#F6F8F5', ink: '#1F2D2A',
      surface: 'var(--bg-surface)', alt: 'var(--bg-surface-alt)', header: 'var(--bg-header)',
      main: 'var(--text-primary)', sub: 'var(--text-secondary)', inverse: 'var(--text-inverse)',
      line: 'var(--border)', accent: 'var(--accent)', 'accent-soft': 'var(--accent-soft)',
      warn: 'var(--warning)', 'warn-soft': 'var(--warning-soft)', danger: 'var(--danger)', 'danger-soft': 'var(--danger-soft)',
    },
    backgroundImage: { 'accent-grad': 'var(--accent-gradient)' },
  } },
  plugins: [],
};
