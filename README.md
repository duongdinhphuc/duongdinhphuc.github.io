# duongdinhphuc.github.io

| Trang | Đường dẫn | Thư mục |
|---|---|---|
| Trang chủ (mục lục) | https://duongdinhphuc.github.io/ | `index.html` |
| Giáng Sinh | https://duongdinhphuc.github.io/christmas/ | `christmas/` |
| Sinh nhật (5/12) | https://duongdinhphuc.github.io/birthday/ | `birthday/` — xem `birthday/README.md` |
| Tết | https://duongdinhphuc.github.io/lunar-new-year/ | `lunar-new-year/` — xem mục Trang Tết và `lunar-new-year/FIREBASE.md` |
| Thiệp cưới online | https://duongdinhphuc.github.io/create-wedding-invitations/ | `create-wedding-invitations/` — `index.html` là lưới mẫu, `mau.html?m=<id>` là trang chi tiết (thiệp thật: `mau.html#<dữ liệu>`), `tao.html` là trang tạo thiệp, `cloud.js` lưu thiệp lên Firebase (xem `create-wedding-invitations/FIREBASE.md`), `templates.js` chứa hình bìa, màu của từng mẫu và cách mã hoá thiệp vào link. Trang tạo và thiệp của khách để `noindex`. |

Thêm trang mới: tạo thư mục mới có `index.html` bên trong, rồi thêm một thẻ vào `index.html` ở trang chủ.

Link thiệp cũ dạng `/?to=...&msg=...` được trang chủ tự chuyển sang `/christmas/`.

## Phần dùng chung (`assets/`)

- `theme-init.js`: nạp trong `<head>`, chọn ngày/đêm trước khi trang hiện (6h–18h là ngày, hoặc theo lựa chọn của người xem tới mốc giờ kế tiếp). Thêm lớp ánh sáng **bình minh** (5h–7h) và **hoàng hôn** (17h–19h) trên nền trời (`html[data-phase]`, lớp `.site-tint`).
- `site.css` + `site.js`: nút **← Trang chủ** (trang con), nút **nhạc** và nút **ngày/đêm** (hiệu ứng vòng tròn). Cuối trang gọi `Site.init({...})`, xem chú thích đầu `site.js`.

Trang mới chỉ cần nạp 3 file này và gọi `Site.init({homeHref:'../', music:{start,stop}})`.

Khi sửa file trong `assets/`, tăng số `?v=` ở các thẻ `<link>`/`<script>` của mọi trang để trình duyệt tải bản mới (GitHub Pages cho trình duyệt giữ file cũ khoảng 10 phút).

## Trang Tết (`/lunar-new-year/`)

- Hái lộc (lắc cây) tự mở đúng giao thừa (`TET.start` trong `lunar-new-year/index.html`, 0h 6/2/2027 giờ Việt Nam); luật Firebase cũng chặn tới mốc này (xem `lunar-new-year/FIREBASE.md`).

## Nhạc trang chủ (`music/`)

Đổi theo ngày/đêm, nén lại sang AAC 96 kbps (`.m4a`) cho nhẹ:

- `easy-lemon.m4a` (ban ngày): "Easy Lemon" – Kevin MacLeod (incompetech.com)
- `dreamer.m4a` (ban đêm): "Dreamer" – Kevin MacLeod (incompetech.com)

Licensed under Creative Commons: By Attribution 4.0 — https://creativecommons.org/licenses/by/4.0/

## Nhạc trang cưới (`create-wedding-invitations/nhac/`)

Nén lại sang AAC 96 kbps:

- `canon-hoa-tau.m4a` (thiệp): "Canon in D Major" – Kevin MacLeod (incompetech.com)
- `canon-harp.m4a` (trang chọn mẫu, trang tạo): "Canon in D for Two Harps" – Kevin MacLeod (incompetech.com)

Licensed under Creative Commons: By Attribution 4.0 — https://creativecommons.org/licenses/by/4.0/. Phải giữ dòng ghi tên ở cuối trang.

## Nhạc trang Tết (`lunar-new-year/music.m4a`)

"Tết Nguyên Đán Việt Nam (EDM)" – VPRODMUSIC_Asia_BGM, Pixabay (https://pixabay.com/users/vprodmusic_asia_bgm/). Pixabay Content License, nén lại sang AAC 112 kbps.
