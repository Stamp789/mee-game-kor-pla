import { toast } from './site-ui';
import './cyber-webgl';

document.querySelectorAll<HTMLElement>('[data-mission-page]').forEach(root => {
  const accentColor = root.dataset.accentColor || '#00f0ff';
  document.dispatchEvent(new CustomEvent('cyber-warp', { detail: { color: accentColor, boost: 2.5 } }));

  const stageImg = root.querySelector<HTMLImageElement>('[data-mission-stage-img]');
  const stageTrigger = root.querySelector<HTMLElement>('[data-mission-zoom]');
  const thumbs = [...root.querySelectorAll<HTMLButtonElement>('[data-mission-thumb]')];
  const lightbox = document.querySelector<HTMLDialogElement>('#shot-lightbox');
  const lightboxImg = lightbox?.querySelector<HTMLImageElement>('[data-lightbox-img]');

  let currentSrc = stageImg?.src || '';

  thumbs.forEach(btn => {
    btn.addEventListener('click', () => {
      const src = btn.dataset.missionThumb;
      if (!src || !stageImg) return;
      currentSrc = src;
      stageImg.src = src;
      thumbs.forEach(b => b.classList.toggle('is-active', b === btn));
      document.dispatchEvent(new CustomEvent('cyber-warp', { detail: { color: accentColor, boost: 4 } }));
    });
  });

  stageTrigger?.addEventListener('click', () => {
    if (!lightbox || !lightboxImg) return;
    lightboxImg.src = currentSrc || stageImg?.src || '';
    lightbox.showModal();
  });

  // Interactive step-by-step install checklist
  const steps = [...root.querySelectorAll<HTMLLIElement>('[data-install-step]')];
  const progressFill = root.querySelector<HTMLElement>('[data-install-progress]');
  const progressLabel = root.querySelector<HTMLElement>('[data-install-label]');
  if (steps.length) {
    const syncProgress = () => {
      const done = steps.filter(li => li.classList.contains('is-done')).length;
      const pct = Math.round((done / steps.length) * 100);
      if (progressFill) progressFill.style.width = `${pct}%`;
      if (progressLabel) {
        progressLabel.textContent =
          done === steps.length
            ? `100% READY TO LAUNCH (${done}/${steps.length})`
            : `CHECKLIST ${done}/${steps.length} (${pct}%) — คลิกแต่ละข้อเพื่อติ๊กผ่าน`;
      }
    };
    steps.forEach((li, idx) => {
      li.addEventListener('click', () => {
        li.classList.toggle('is-done');
        const badge = li.querySelector<HTMLElement>('.step-index');
        if (badge) badge.textContent = li.classList.contains('is-done') ? '✓' : String(idx + 1);
        syncProgress();
      });
    });
    syncProgress();
  }

  // 1-click Copy SHA-256 hash
  const copyHashBtn = root.querySelector<HTMLButtonElement>('[data-copy-hash]');
  copyHashBtn?.addEventListener('click', async () => {
    const hash = copyHashBtn.dataset.copyHash;
    if (!hash) return;
    try {
      await navigator.clipboard.writeText(hash);
      toast('คัดลอกค่า SHA-256 แล้ว');
    } catch {
      toast('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคัดลอกจากช่องด้านล่าง');
    }
  });
});
