import { useEffect } from 'react';
import { bn } from './format';

export function useBengaliNumerals() {
  useEffect(() => {
    const SKIP = { INPUT: 1, TEXTAREA: 1, SELECT: 1, SCRIPT: 1, STYLE: 1 };
    const walk = (node) => {
      if (!node) return;
      if (node.nodeType === 3) { if (/[0-9]/.test(node.nodeValue)) node.nodeValue = bn(node.nodeValue); return; }
      if (node.nodeType !== 1 || SKIP[node.tagName]) return;
      node.childNodes.forEach(walk);
    };
    walk(document.body);
    const mo = new MutationObserver((muts) => {
      muts.forEach((m) => { m.addedNodes.forEach(walk); if (m.type === 'characterData') walk(m.target); });
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, []);
}
