export const QK = 'fq', NET = /fetch|network|load failed/i;
export const getQ = () => { try { return JSON.parse(localStorage.getItem(QK) || '[]'); } catch { return []; } };
export const putQ = (a) => localStorage.setItem(QK, JSON.stringify(a));
