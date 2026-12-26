/*
 * Kitap Köşesi — sürükle-bırak.
 * Fare ile: tıklayıp sürükle. Dokunmatik ekranda: kitaba basılı tut (kısa titreşim), sonra sürükle.
 * Pointer Events ile yazıldı; hem masaüstünde hem telefonda çalışır.
 */
(function (root) {
  'use strict';

  function createDrag(opts) {
    const container = opts.container;
    const itemSelector = opts.itemSelector;
    const longPressMs = opts.longPressMs || 260;
    let pending = null;
    let drag = null;
    let suppressClickUntil = 0;
    let scrollRaf = 0;

    function zones() { return (opts.getZones ? opts.getZones() : []).filter(Boolean); }

    function onDown(e) {
      if (drag || pending) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const item = e.target.closest(itemSelector);
      if (!item || !container.contains(item) || item.dataset.dragDisabled === 'true') return;
      pending = { item, id: item.dataset.id, x: e.clientX, y: e.clientY, pointerId: e.pointerId, type: e.pointerType, timer: 0 };
      if (e.pointerType !== 'mouse') {
        item.classList.add('is-pressing');
        pending.timer = setTimeout(() => {
          if (pending) begin(pending.x, pending.y);
        }, longPressMs);
      }
      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    }

    function onMove(e) {
      if (drag) {
        if (e.pointerId !== drag.pointerId) return;
        e.preventDefault();
        moveTo(e.clientX, e.clientY);
        return;
      }
      if (!pending || e.pointerId !== pending.pointerId) return;
      const dist = Math.hypot(e.clientX - pending.x, e.clientY - pending.y);
      if (pending.type === 'mouse') {
        if (dist > 6) {
          begin(pending.x, pending.y);
          moveTo(e.clientX, e.clientY);
        }
      } else if (dist > 10) {
        // parmak basılı tutmadan kaydı: bu bir kaydırma, sürükleme değil
        endListeners();
      }
    }

    function begin(x, y) {
      const p = pending;
      clearTimeout(p.timer);
      p.item.classList.remove('is-pressing');
      let ghost, rect;
      const made = opts.makeGhost ? opts.makeGhost(p.item) : null;
      if (made) {
        ghost = made.el;
        rect = made.rect;
      } else {
        const source = p.item.querySelector('.cover') || p.item;
        rect = source.getBoundingClientRect();
        ghost = source.cloneNode(true);
        ghost.removeAttribute('id');
      }
      ghost.classList.add('drag-ghost');
      Object.assign(ghost.style, {
        position: 'fixed', left: rect.left + 'px', top: rect.top + 'px',
        width: rect.width + 'px', height: rect.height + 'px', margin: '0', zIndex: '9999', pointerEvents: 'none',
      });
      document.body.appendChild(ghost);
      drag = { id: p.id, item: p.item, pointerId: p.pointerId, ghost, rect, offX: x - rect.left, offY: y - rect.top, zone: null, x, y };
      pending = null;
      p.item.classList.add('is-lifted');
      document.body.classList.add('is-dragging');
      if (navigator.vibrate && p.type !== 'mouse') { try { navigator.vibrate(15); } catch (e) { /* yok say */ } }
      if (opts.onStart) opts.onStart(drag.id);
      moveTo(x, y);
      autoScroll();
    }

    function hit(x, y) {
      for (const z of zones()) {
        const r = z.getBoundingClientRect();
        const pad = 18;
        if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) return z;
      }
      return null;
    }

    function moveTo(x, y) {
      drag.x = x; drag.y = y;
      const dx = x - drag.offX - drag.rect.left;
      const dy = y - drag.offY - drag.rect.top;
      const zone = hit(x, y);
      const scale = zone ? 0.82 : 1.08;
      drag.ghost.style.transform = `translate(${dx}px, ${dy}px) rotate(-6deg) scale(${scale})`;
      if (zone !== drag.zone) {
        if (drag.zone) drag.zone.classList.remove('drop-hover');
        if (zone) zone.classList.add('drop-hover');
        drag.zone = zone;
      }
    }

    // kitaplığın kenarına yaklaşınca listeyi kaydır
    function autoScroll() {
      cancelAnimationFrame(scrollRaf);
      const scroller = container.closest('.view-scroll');
      const step = () => {
        if (!drag || !scroller) return;
        const r = scroller.getBoundingClientRect();
        const top = r.top + (opts.getScrollInsetTop ? opts.getScrollInsetTop() : 0);
        const edge = 56;
        let v = 0;
        if (!drag.zone) {
          if (drag.y < top + edge) v = -Math.min(18, Math.ceil((top + edge - drag.y) / 5));
          else if (drag.y > r.bottom - edge) v = Math.min(18, Math.ceil((drag.y - (r.bottom - edge)) / 5));
        }
        if (v) scroller.scrollTop += v;
        scrollRaf = requestAnimationFrame(step);
      };
      scrollRaf = requestAnimationFrame(step);
    }

    function finish(dropped) {
      const d = drag;
      drag = null;
      cancelAnimationFrame(scrollRaf);
      suppressClickUntil = Date.now() + 450;
      document.body.classList.remove('is-dragging');
      if (d.zone) d.zone.classList.remove('drop-hover');
      const g = d.ghost;
      g.style.transition = 'transform .32s cubic-bezier(.2,.8,.3,1), opacity .32s ease';
      if (dropped && d.zone) {
        const zr = d.zone.getBoundingClientRect();
        const tx = zr.left + zr.width / 2 - d.rect.left - d.rect.width / 2;
        const ty = zr.top + zr.height * 0.45 - d.rect.top - d.rect.height / 2;
        g.style.transform = `translate(${tx}px, ${ty}px) rotate(0deg) scale(.35)`;
        g.style.opacity = '0';
      } else {
        g.classList.add('is-returning');
        g.style.transform = 'translate(0px, 0px) rotate(0deg) scale(1)';
      }
      setTimeout(() => {
        g.remove();
        d.item.classList.remove('is-lifted');
      }, 330);
      if (opts.onEnd) opts.onEnd(d.id);
      if (dropped && d.zone && opts.onDrop) opts.onDrop(d.id, d.zone);
    }

    function onUp(e) {
      if (drag && e.pointerId === drag.pointerId) {
        finish(!!drag.zone);
      }
      endListeners();
    }

    function onCancel(e) {
      if (drag && e.pointerId === drag.pointerId) finish(false);
      endListeners();
    }

    function endListeners() {
      if (pending) {
        clearTimeout(pending.timer);
        pending.item.classList.remove('is-pressing');
        pending = null;
      }
      if (drag) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    }

    function cancel() {
      if (drag) finish(false);
      endListeners();
    }

    container.addEventListener('pointerdown', onDown);
    // sürükleme bittikten hemen sonra gelen tıklamayı yut (kitap detayı açılmasın)
    container.addEventListener('click', (e) => {
      if (Date.now() < suppressClickUntil) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    container.addEventListener('contextmenu', (e) => { if (e.target.closest(itemSelector)) e.preventDefault(); });
    container.addEventListener('dragstart', (e) => e.preventDefault());
    // sürüklerken sayfa kaymasın
    document.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag) cancel(); });

    return { cancel, isDragging: () => !!drag };
  }

  root.Drag = { createDrag };
})(typeof self !== 'undefined' ? self : this);
