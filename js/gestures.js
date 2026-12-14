import { STORY_WIDTH, STORY_HEIGHT } from './config.js';
import { clampTransform, zoomAroundPoint } from './image.js';

const TAP_MAX_DISTANCE_PX = 8;

export function attachCanvasGestures(
  canvas,
  { getState, onTransformChange, onReset, onEmptyTap }
) {
  const pointers = new Map();
  let moved = false;
  let prevPinchDist = 0;
  let prevPinchMidX = 0;
  let prevPinchMidY = 0;

  function initPinchState() {
    if (pointers.size !== 2) return;
    const [p1, p2] = Array.from(pointers.values());
    prevPinchDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    prevPinchMidX = (p1.x + p2.x) / 2;
    prevPinchMidY = (p1.y + p2.y) / 2;
  }

  function handlePointerDown(event) {
    if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }

    if (typeof canvas.setPointerCapture === 'function') {
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Ignore capture failures on synthetic/unsupported pointers.
      }
    }

    pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
    });

    if (pointers.size === 1) {
      moved = false;
    } else if (pointers.size === 2) {
      moved = true;
      initPinchState();
    }
  }

  function handlePointerMove(event) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;

    const prevX = pointer.x;
    const prevY = pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;

    const state = getState();

    if (pointers.size === 1) {
      const distFromStart = Math.hypot(
        pointer.x - pointer.startX,
        pointer.y - pointer.startY
      );
      if (distFromStart >= TAP_MAX_DISTANCE_PX) {
        moved = true;
      }

      if (!state?.image) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dxStory = (pointer.x - prevX) * (STORY_WIDTH / rect.width);
      const dyStory = (pointer.y - prevY) * (STORY_HEIGHT / rect.height);

      const next = clampTransform(
        state.image,
        state.zoom,
        state.offsetX + dxStory,
        state.offsetY + dyStory
      );
      onTransformChange?.(next);
      return;
    }

    if (pointers.size === 2) {
      moved = true;
      const [p1, p2] = Array.from(pointers.values());
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;

      if (state?.image && prevPinchDist > 0) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const ratio = dist / prevPinchDist;
          const nextZoom = state.zoom * ratio;
          const focalX = ((midX - rect.left) / rect.width) * STORY_WIDTH;
          const focalY = ((midY - rect.top) / rect.height) * STORY_HEIGHT;
          const panDx = (midX - prevPinchMidX) * (STORY_WIDTH / rect.width);
          const panDy = (midY - prevPinchMidY) * (STORY_HEIGHT / rect.height);

          const next = zoomAroundPoint(
            state.image,
            state.zoom,
            state.offsetX + panDx,
            state.offsetY + panDy,
            nextZoom,
            focalX,
            focalY
          );
          onTransformChange?.(next);
        }
      }

      prevPinchDist = dist;
      prevPinchMidX = midX;
      prevPinchMidY = midY;
    }
  }

  function handlePointerEnd(event) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;

    const state = getState();
    const wasSinglePointer = pointers.size === 1;
    const distFromStart = Math.hypot(
      event.clientX - pointer.startX,
      event.clientY - pointer.startY
    );

    if (
      event.type === 'pointerup' &&
      wasSinglePointer &&
      !moved &&
      distFromStart < TAP_MAX_DISTANCE_PX &&
      !state?.image
    ) {
      onEmptyTap?.();
    }

    pointers.delete(event.pointerId);

    if (typeof canvas.releasePointerCapture === 'function') {
      try {
        canvas.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore if capture was already released.
      }
    }

    if (pointers.size === 2) {
      initPinchState();
    } else if (pointers.size === 0) {
      moved = false;
      prevPinchDist = 0;
    }
  }

  function handleWheel(event) {
    const state = getState();
    if (!state?.image) return;

    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    const zoomFactor = Math.exp(-delta * 0.002);
    const nextZoom = state.zoom * zoomFactor;
    const focalX = ((event.clientX - rect.left) / rect.width) * STORY_WIDTH;
    const focalY = ((event.clientY - rect.top) / rect.height) * STORY_HEIGHT;

    const next = zoomAroundPoint(
      state.image,
      state.zoom,
      state.offsetX,
      state.offsetY,
      nextZoom,
      focalX,
      focalY
    );
    onTransformChange?.(next);
  }

  function handleDblClick() {
    const state = getState();
    if (state?.image) {
      onReset?.();
    }
  }

  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerup', handlePointerEnd);
  canvas.addEventListener('pointercancel', handlePointerEnd);
  canvas.addEventListener('wheel', handleWheel, { passive: false });
  canvas.addEventListener('dblclick', handleDblClick);

  return {
    destroy() {
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerEnd);
      canvas.removeEventListener('pointercancel', handlePointerEnd);
      canvas.removeEventListener('wheel', handleWheel);
      canvas.removeEventListener('dblclick', handleDblClick);
      pointers.clear();
    },
  };
}
