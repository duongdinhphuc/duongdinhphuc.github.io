# duongdinhphuc.github.io

| Trang | Đường dẫn | Thư mục |
|---|---|---|
| Trang chủ (mục lục) | https://duongdinhphuc.github.io/ | `index.html` |
| Giáng Sinh | https://duongdinhphuc.github.io/christmas/ | `christmas/` |
| Sinh nhật (5/12) | https://duongdinhphuc.github.io/birthday/ | `birthday/` — xem `birthday/README.md` |
| Tết | https://duongdinhphuc.github.io/lunar-new-year/ | `lunar-new-year/` — xem mục Trang Tết và `lunar-new-year/FIREBASE.md` |
| Thiệp cưới online | https://duongdinhphuc.github.io/wedding-invitations/ | `wedding-invitations/` — `index.html` là lưới mẫu, `mau.html?m=<id>` là trang chi tiết (thiệp thật: `mau.html#<dữ liệu>`), `tao.html` là trang tạo thiệp, `cloud.js` lưu thiệp lên Firebase (xem `wedding-invitations/FIREBASE.md`), `templates.js` chứa hình bìa, màu của từng mẫu và cách mã hoá thiệp vào link. Trang tạo và thiệp của khách để `noindex`. |
| Gia phả | https://duongdinhphuc.github.io/family-tree/ | `family-tree/` — `index.html` là giao diện, `app.js` là toàn bộ xử lý: dựng cây, danh sách theo đời, tự lưu nháp vào IndexedDB (ảnh lưu riêng, mỗi ảnh 600×750 JPEG đủ nét để in), xuất/mở file `.giapha` (định dạng riêng: đầu file là lời nhắn đọc được, sau đó là dữ liệu nén gzip, mã hoá AES-GCM, ảnh nhị phân bên trong; mô tả ở đầu phần "Định dạng file .giapha" trong `app.js`, không được đổi chuỗi khoá) — vẫn mở được file `.json` của bản đầu (không dùng Firebase, dữ liệu không rời máy người dùng). `tools.js` + `tools.css` là các công cụ thêm, dùng chung dữ liệu qua `window.GP`: in phả đồ khổ A4–A0 (lưu PDF qua hộp thoại in), lịch giỗ (đổi âm → dương theo thuật toán Hồ Ngọc Đức, tải `.ics` 10 năm), cách xưng hô (miền Bắc), thống kê, thêm nhanh nhiều con, gộp hai file, lịch sử phiên bản (bản chụp trong IndexedDB, kho `hist`), kiểm tra lỗi dữ liệu, lưu cây thành ảnh PNG (vẽ bằng canvas), sách gia phả (phả ký: mỗi người một mục, theo đời, có bảng tra tên; in/lưu PDF khổ A4, A5), sinh nhật trong lịch giỗ, văn khấn ngày giỗ (tự gọi Hiển khảo, Hiển tỷ… theo người đứng khấn), tô đường quan hệ trên cây (từ công cụ xưng hô). Cài được như ứng dụng và dùng không cần mạng: `manifest.webmanifest`, `sw.js` (có mạng thì lấy bản mới, mất mạng dùng bản đã cất), biểu tượng `icon-*.png`. Người có thêm tên húy, tên tự, thụy hiệu (`h`, `tu`, `hieu`). Chi/ngành, bản chỉ xem (`ro` trong file) nằm trong `app.js`. |
| Du lịch vũ trụ | https://duongdinhphuc.github.io/universe/ | `universe/` — cảnh 3D bằng Three.js r180 (lưu sẵn ở `vendor/`, nạp qua importmap, không có bước build). `scene.js` lo renderer, trời sao nền, camera bay, điều khiển kéo/chụm và chuyển giữa 6 tầng tỉ lệ (`levels/earth.js` đúng tỉ lệ thật; `levels/solar.js` thu nhỏ có chủ đích; `levels/deep.js` sinh sao láng giềng, Ngân Hà, nhóm thiên hà, mạng lưới vũ trụ theo thủ tục). `data.js` là số liệu (NASA) và câu chữ 20 điểm dừng, danh sách so sánh kích thước (`COMPARE`) và điểm đến tốc độ ánh sáng (`LIGHT`); hai cảnh riêng `levels/real.js` (Hệ Mặt Trời đúng tỉ lệ thật, hành tinh xếp thẳng hàng, 1 đơn vị = 1/1000 AU) và `levels/compare.js` (so kích thước, 1 đơn vị = bán kính Trái Đất); `fmt.js` định dạng khoảng cách/thời gian ánh sáng; `tour.js`, `dwell.js`, `quality.js` là logic thuần có test (`node --test 'tests/universe/*.test.mjs'`). Ảnh hành tinh ở `tex/` (Solar System Scope, CC BY 4.0; bản `-4k` cho máy tính, bản thường 2K cho điện thoại), ảnh tinh vân (NASA, ESA, CSA, STScI) và hố đen (EHT, CC BY 4.0). Mỗi lần sửa code, tăng số `?v=` trong importmap của `index.html`. Thống kê: `universe/bat-dau-chuyen-di`, `universe/den/<điểm>`, `universe/hoan-thanh-chuyen-di`, `universe/tu-kham-pha`, `universe/cham/<thiên thể>`, `universe/o-lai-*-phut`, `universe/may-yeu`, `universe/khong-3d`, `universe/anh-sang/<điểm>`, `universe/ti-le-that`, `universe/so-kich-thuoc`. |
| Cắm hoa, gói hoa | https://duongdinhphuc.github.io/flower-arranging/ | `flower-arranging/` — bàn luyện cắm bình và gói bó hoa (hoa tươi, hoa sáp), vẽ 2D bằng SVG. `flowers.js` vẽ hoa, lá, bình, hộp, giấy gói, ruy băng, nơ, thiệp; `app.js` là bàn làm: kéo thả, uốn cành, gói 5 bước, gợi ý tỉ lệ/số lẻ/cân đối, hoàn tác, tự lưu nháp vào localStorage (`fa:vase`, `fa:wrap`), lưu ảnh PNG, phụ kiện, dáng cắm có khung và chấm độ khớp, phối màu, thẻ thông tin từng loại hoa (`INFO`), bài tập có đề (`TASKS`, bài đã đạt lưu ở `fa:done`), bộ sưu tập trên máy (`fa:lib`), gửi link xem (tác phẩm nén deflate vào `#v=` của đường dẫn, không cần cơ sở dữ liệu), gửi mẫu cho shop (khách điền tên, số điện thoại, ngày giờ, địa chỉ, ghi chú; tạo tin nhắn kèm danh sách cần chuẩn bị và link `#o=`; shop mở link thấy mẫu, thông tin khách, danh sách và nút in phiếu). Điền `SHOP.zalo` / `SHOP.messenger` trong `app.js` để có nút mở thẳng Zalo/Messenger của shop. Đơn có mã đơn (ngày tháng + 3 ký tự), cỡ Nhỏ/Vừa/Lớn, gửi kèm ảnh PNG khi máy hỗ trợ. Mẫu gợi ý theo dịp, cả hoa tươi và hoa sáp (`PRESETS`, dựng bằng `compose`). Nút Nguyên liệu hiện số lượng, màu từng loại (`matHtml`), cũng hiện trong form gửi shop, trang xem link và trang shop mở đơn. Bấm Hoa sáp tự đổi màu sang tông pastel, bấm lại Hoa tươi trả màu cũ (`recolor`). Chế độ khách `?khach`: ẩn bài tập, chấm điểm, phần học, chỉ hiện món shop bán (điền mã món không bán vào `HIDE`). Trang mở đầu có mã QR dẫn tới `?khach` (`qr.js`, tự tạo, không dùng thư viện ngoài), tải được ảnh QR để in. Mã loại hoa, bình, giấy, ruy băng giữ cố định để sau gắn giá. |
| Hành trình bảy triệu năm (phim 3D) | https://duongdinhphuc.github.io/evolution/ | `evolution/` — phim 6 phút 20 giây dựng bằng Three.js r180 (importmap, không có bước build; mỗi lần sửa code tăng `?v=` trong `index.html`). `data.js` là kịch bản dạng dữ liệu (chương, mốc năm, phụ đề, ghi chú tư liệu, lịch đọc `voice`); `KICH-BAN.md` là kịch bản đầy đủ kèm nguồn tư liệu. `app.js` chạy đồng hồ phim, lấy cảnh từ `chapters/*.js` (mỗi chương một file, môi trường dùng chung ở `envs/`), người dựng bằng `humanoid.js`. Giọng đọc Vbee (giọng Anh Khôi) ở `audio/*.mp3`; `audio/cat-cau.py` tách từng câu ra `voice.js`. Nhạc nền và tiếng môi trường tự tạo bằng Web Audio (`score.js`). `export.js` xuất MP4 1080p ngay trong Chrome (WebCodecs, tự đóng gói MP4), file xuất để ở `evolution/xuat/` (không đưa lên git). Test: `node --test tests/evolution/film.test.mjs`. |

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

## Nhạc trang cưới (`wedding-invitations/nhac/`)

Nén lại sang AAC 96 kbps:

- `canon-hoa-tau.m4a` (thiệp): "Canon in D Major" – Kevin MacLeod (incompetech.com)
- `canon-harp.m4a` (trang chọn mẫu, trang tạo): "Canon in D for Two Harps" – Kevin MacLeod (incompetech.com)

Licensed under Creative Commons: By Attribution 4.0 — https://creativecommons.org/licenses/by/4.0/. Phải giữ dòng ghi tên ở cuối trang.

## Nhạc trang Tết (`lunar-new-year/music.m4a`)

"Tết Nguyên Đán Việt Nam (EDM)" – VPRODMUSIC_Asia_BGM, Pixabay (https://pixabay.com/users/vprodmusic_asia_bgm/). Pixabay Content License, nén lại sang AAC 112 kbps.
