/* Đếm lượt xem và thao tác bằng GoatCounter (duongdinhphuc.goatcounter.com).
   Chỉ gửi đường dẫn trang hoặc tên thao tác cố định do code đặt, ví dụ stat('xmas/tao-thiep').
   Không bao giờ gửi ?query, #hash, tiêu đề trang hay bất cứ gì người dùng nhập:
   ở đó có mã thiệp, tên khách, tên cô dâu chú rể.
   Nạp đồng bộ trong <head> để mã của trang gọi được stat() ngay khi tải. Chỉ chạy trên web thật. */
(function () {
  var on = location.hostname === 'duongdinhphuc.github.io' && !navigator.webdriver, done = {};
  function send(p, ev, t) {
    if (!on) return;
    var r = '';
    if (!ev) try { var u = new URL(document.referrer); r = u.origin + u.pathname } catch (e) {}
    new Image().src = 'https://duongdinhphuc.goatcounter.com/count?p=' + encodeURIComponent(p) +
      (ev ? '&e=true' : '&r=' + encodeURIComponent(r)) + (t ? '&t=' + encodeURIComponent(t) : '') + '&s=' + screen.width +
      '&rnd=' + Math.random().toString(36).slice(2, 7);
  }
  /* stat(tên, once, title): đếm một thao tác. once = true: mỗi lần mở trang chỉ đếm tên đó một lần.
     title: tên hiển thị trong thống kê, cũng phải do code đặt (ví dụ tên kỹ thuật), không lấy từ người dùng. */
  window.stat = function (name, once, title) {
    if (once) { if (done[name]) return; done[name] = 1 }
    send(name, true, title);
  };
  send(location.pathname);
})();
