/* Đếm thời gian người xem ở lại trang, chỉ tính lúc tab đang hiện. Mỗi mốc (giây) báo một lần. */
export function createDwell(marks, onMark, now = () => performance.now()) {
  let acc = 0, since = null;
  const left = marks.slice().sort((a, b) => a - b);
  const total = () => acc + (since == null ? 0 : now() - since);
  return {
    setVisible(v) {
      if (v && since == null) since = now();
      else if (!v && since != null) { acc += now() - since; since = null; }
    },
    tick() {
      const s = total() / 1000;
      while (left.length && s >= left[0]) onMark(left.shift());
    },
  };
}
