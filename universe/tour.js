/* Trạng thái chuyến đi có dẫn đường. Chỉ giữ chỉ số điểm dừng; việc bay do scene.flyTo lo
   (gọi flyTo mới thì chuyến bay cũ bị huỷ, nên bấm "Tiếp" liên tục vẫn tới đúng điểm cuối). */
export function createTour(stops, on) {
  let index = -1, done = false;
  const go = i => {
    index = Math.max(0, Math.min(stops.length - 1, i));
    done = false;
    on.stop(index, stops[index]);
  };
  return {
    get index() { return index; },
    get atEnd() { return index === stops.length - 1; },
    go,
    next() {
      if (index < stops.length - 1) go(index + 1);
      else if (!done) { done = true; on.finish(); }
    },
    prev() { if (index > 0) go(index - 1); },
  };
}
