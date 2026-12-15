# /universe/ — Du lịch vũ trụ online

Ngày: 2026-12-15 · Trạng thái: đã được duyệt hướng, chờ duyệt tài liệu

## Ý định

Một trang trên duongdinhphuc.github.io để **bất kỳ ai, kể cả người không rành thiên văn**, mở ra là thấy đẹp, thư giãn và biết thêm chút ít về vũ trụ. Chủ site muốn trang **thật trực quan, sinh động, và cho thấy vũ trụ bao la rộng lớn đến mức nào**.

Cảm giác cần đạt: "mình bé nhỏ quá", nhưng nhẹ nhàng, không đáng sợ, không như sách giáo khoa.

## Mục tiêu

- Mở trang là thấy đẹp ngay, không cần đọc hướng dẫn.
- Một **chuyến đi có dẫn đường** từ Trái Đất ra tận rìa vũ trụ quan sát được. Mỗi điểm dừng có một thẻ ngắn bằng tiếng Việt.
- **Cảm nhận được khoảng cách**: luôn thấy mình đang cách Trái Đất bao xa, và ánh sáng phải đi mất bao lâu để tới đây.
- **Tự khám phá** được bất cứ lúc nào: xoay, phóng to, chạm vào một thiên thể để bay tới.
- Chạy mượt trên điện thoại tầm trung.

## Không làm

- Mô phỏng thiên văn chính xác (quỹ đạo theo ngày giờ thật, bản đồ sao để ngắm ngoài trời).
- Tài khoản, lưu tiến trình, bình luận, chia sẻ vị trí.
- Thuyết minh bằng giọng đọc.
- Ngôn ngữ khác ngoài tiếng Việt.

## Điều phải tránh (làm được vẫn coi là hỏng)

- Đứng hình hoặc nóng máy trên điện thoại, tải lâu mà màn hình trắng.
- Chữ dày như sách giáo khoa, nhiều số khó hiểu.
- Hiểu sai về khoảng cách, ví dụ để các hành tinh trông như sát nhau mà không nói rõ là đã thu nhỏ.
- Có chữ Hán ở bất cứ đâu (quy định chung của site).

## Ràng buộc

- Site tĩnh trên GitHub Pages, HTML/JS thuần, không có bước build. Mỗi trang là một thư mục riêng.
- Dùng chung theo quy ước của site:
  - `../assets/theme-init.js`, `site.css` và `site.js` (`Site.init({ homeHref: '../', music })`, cho nút quay về, nhạc và ngày/đêm).
  - `/assets/stats.js` trong `<head>`, với các sự kiện `window.stat?.('universe/…')` mang tên cố định. Không gửi nội dung người dùng nhập.
  - Ảnh xem trước 1200×630 ở `universe/og-image.jpg`, đủ các thẻ og/twitter như `family-tree/index.html`.
  - Một ô mới ở trang chủ (`index.html`), cùng kiểu với các ô khác.
- Chỉ commit khi chủ site bảo.

## Các cách đã cân nhắc

1. **Bầu trời 2D vẽ bằng canvas** (giống nền trang chủ): nhẹ, nhưng không có cảm giác bay qua không gian, không thể hiện được chiều sâu và độ bao la. Loại.
2. **Nhúng trang có sẵn (NASA Eyes…) bằng iframe**: đẹp, nhưng không phải sản phẩm của site, không có tiếng Việt, nặng và không điều khiển được. Loại.
3. **3D thật với Three.js**, lưu thẳng thư viện vào repo, chia vũ trụ thành nhiều **tầng tỉ lệ** và chuyển mượt giữa các tầng. **Đã chọn.** Đây là cách duy nhất cho cảm giác bay xuyên không gian. Thư viện khoảng 150 KB khi nén, chấp nhận được.

## Thiết kế

### Màn mở đầu
- Trái Đất xoay chậm giữa trời sao, có mây và vệt sáng bình minh ở mép.
- Tên trang: **"Du lịch vũ trụ"**, một dòng mời gọi, và nút **"🚀 Bắt đầu chuyến đi"**.
- Nút phụ **"Tự khám phá"**.

### Tầng tỉ lệ
Số thực không biểu diễn nổi cùng lúc cả km lẫn tỷ năm ánh sáng, nên mỗi tầng là một cảnh riêng với đơn vị riêng. Chuyển tầng bằng hiệu ứng "kéo lùi ra xa": tầng cũ thu nhỏ thành một chấm, tầng mới hiện dần.

| Tầng | Nội dung | Đơn vị khoảng cách hiện trên màn hình |
|---|---|---|
| 1. Trái Đất – Mặt Trăng | Trái Đất, Mặt Trăng, Trạm vũ trụ ISS (một chấm sáng) | km |
| 2. Hệ Mặt Trời | Mặt Trời, 8 hành tinh, Sao Diêm Vương, vành đai tiểu hành tinh, vành đai Kuiper | triệu km / AU |
| 3. Láng giềng sao | Mặt Trời thành một ngôi sao, Proxima Centauri, Alpha Centauri, Sirius, vài sao sáng | năm ánh sáng |
| 4. Ngân Hà | Thiên hà xoắn ốc bằng hàng trăm nghìn hạt sáng, đánh dấu "Bạn ở đây" | nghìn năm ánh sáng |
| 5. Nhóm Địa phương | Ngân Hà, Andromeda, Tam Giác, Mây Magellan | triệu năm ánh sáng |
| 6. Mạng lưới vũ trụ | Các sợi thiên hà, rìa vũ trụ quan sát được | tỷ năm ánh sáng |

Ở tầng 2, khoảng cách giữa các hành tinh được **thu nhỏ có chủ đích**. Lần đầu vào tầng này luôn có một dòng nói rõ điều đó, kèm phép so sánh thật, ví dụ: "Nếu Trái Đất là hạt đậu, Sao Mộc cách đó 4 sân bóng đá."

### Thanh khoảng cách (luôn hiện)
- Góc màn hình hiện **"Cách Trái Đất: …"** theo đơn vị của tầng đang xem.
- Kèm **"Ánh sáng đi mất: …"** (1,3 giây → 8 phút → 4,2 năm → 2,5 triệu năm…). Đây là sợi chỉ chính để cảm nhận độ bao la.
- Một thước đo nhỏ cho biết **1 cm trên màn hình bằng bao xa**.

### Chuyến đi có dẫn đường
Khoảng 15 điểm dừng, theo thứ tự:

Trái Đất → Mặt Trăng → Mặt Trời → Sao Thủy → Sao Kim → Sao Hỏa → Sao Mộc → Sao Thổ → Sao Thiên Vương → Sao Hải Vương → Sao Diêm Vương → Voyager 1 (vật xa nhất con người từng gửi đi) → Proxima Centauri → Ngân Hà nhìn từ xa → Andromeda → rìa vũ trụ quan sát được.

Kết thúc bằng một cú lùi về Trái Đất, với dòng chữ khép lại kiểu "Mọi điều bạn từng biết đều ở trên chấm xanh nhỏ này".

- Mỗi điểm dừng:
  - Camera bay tới trong 3–6 giây. Khi đổi tầng thì bay lâu hơn để cảm nhận độ xa.
  - Thẻ thông tin: tên, 2–3 câu dễ hiểu, và tối đa 3 con số có so sánh đời thường (một ngày ở đó dài bao lâu, đứng ở đó bạn nặng bao nhiêu, ánh sáng tới mất bao lâu).
- Điều khiển:
  - Nút "‹ Trước", "Tiếp ›", "⏸ Tự chạy".
  - Phím ← → và phím cách.
  - Thanh tiến trình gồm các chấm, chạm vào một chấm để nhảy tới điểm đó.
  - Nút ✕ để thoát sang tự khám phá ngay tại chỗ.

### Tự khám phá
- Kéo để xoay, cuộn chuột hoặc chụm hai ngón để phóng to thu nhỏ. Phóng xa quá ngưỡng thì tự sang tầng lớn hơn, phóng gần một thiên thể thì về tầng nhỏ hơn.
- Chạm một thiên thể: bay tới và hiện thẻ của nó.
- Menu "Đi tới…" liệt kê mọi điểm.

### Sinh động
- Hành tinh tự quay và có ảnh bề mặt. Sao Thổ có vành, Trái Đất có mây và mặt tối có ánh đèn thành phố.
- Mặt Trời phát sáng và có quầng.
- Sao lấp lánh nhẹ. Bay nhanh thì sao kéo thành vệt.
- Hạt bụi trôi chậm ở tiền cảnh để có chiều sâu.

### Nhạc
- Nhạc nền không gian tự tổng hợp bằng Web Audio (nền trầm, chuông xa), cắm vào `Site.init({ music })` giống trang gia phả.
- Không dùng file nhạc.

### Hiệu năng và máy yếu
- Ảnh bề mặt hành tinh dùng bản 1K, chỉ tải khi sắp tới gần. Trong lúc chờ ảnh thì hiện màu trơn.
- Tự hạ độ phân giải khi khung hình chậm (đo FPS), giảm số hạt trên điện thoại.
- `prefers-reduced-motion`: chuyển cảnh mờ dần thay cho bay, tắt vệt sao.
- Không có WebGL: hiện một trang tĩnh đẹp kèm danh sách các điểm dừng dạng thẻ.
- Tab ẩn thì dừng vẽ.

### Thống kê người dùng

Dùng hệ thống thống kê sẵn có của site: `/assets/stats.js` gửi lên GoatCounter, và báo cáo gửi qua Gmail lúc 9h mỗi sáng (`~/.goatcounter-report/report.py`, nằm ngoài repo). Không thêm dịch vụ mới.

**Biết được gì về người dùng (ẩn danh, không biết là ai):**
- Số lượt mở trang `/universe/`.
- Họ đến từ đâu: Zalo, Facebook, Google, hay từ trang chủ của site.
- Họ dùng điện thoại hay máy tính (theo cỡ màn hình), trình duyệt, hệ điều hành, quốc gia.

Đúng quy định chung của site: chỉ gửi đường dẫn trang và tên thao tác cố định do code đặt, không gửi tên, không gửi gì người dùng nhập, không dùng cookie theo dõi. Trang này không có ô nhập nào nên rủi ro rất thấp.

**Họ làm gì trên trang** (tên cố định, mỗi lần mở trang chỉ đếm một lần):

| Sự kiện | Ý nghĩa | Trả lời câu hỏi |
|---|---|---|
| `universe/bat-dau-chuyen-di` | Bấm "Bắt đầu chuyến đi" | Bao nhiêu người thử chuyến đi |
| `universe/den/<điểm>` (16 điểm: `trai-dat`, `mat-trang`, `mat-troi`, …, `ria-vu-tru`) | Tới một điểm dừng | Người xem bỏ ngang ở đâu (phễu) |
| `universe/hoan-thanh-chuyen-di` | Tới điểm cuối và quay về Trái Đất | Bao nhiêu người đi hết |
| `universe/tu-kham-pha` | Vào chế độ tự khám phá | Ai thích tự lái hơn đi theo dẫn |
| `universe/cham` (title = mã thiên thể, ví dụ `sao-tho`) | Chạm vào một thiên thể khi tự khám phá | Thiên thể nào được tò mò nhất |
| `universe/o-lai-1-phut`, `-3-phut`, `-10-phut` | Trang còn mở và đang hiện sau từng mốc | Người xem có ở lại thư giãn không |
| `universe/may-yeu` | Trang phải tự hạ chất lượng hình | Có nhiều người dùng máy yếu không |
| `universe/khong-3d` | Máy không có WebGL, phải dùng bản thẻ tĩnh | Bản dự phòng có cần làm kỹ không |

Mốc thời gian chỉ tính lúc tab đang hiện: đồng hồ dừng khi tab ẩn.

**Trong báo cáo email hằng ngày** có thêm mục **"🌌 Du lịch vũ trụ"**:
- Lượt mở trang, và nguồn truy cập riêng của trang nếu GoatCounter cho lấy theo từng trang. Nếu không lấy được thì chỉ có số lượt, nguồn chung vẫn nằm ở phần tổng của báo cáo.
- **Phễu chuyến đi**: bắt đầu → từng điểm theo đúng thứ tự → hoàn thành, kèm phần trăm so với lượt bắt đầu.
- Tự khám phá, các mốc ở lại, máy yếu, không 3D.
- Bảng "Thiên thể được chạm nhiều nhất", lấy từ `universe/cham` theo title, làm giống bảng kỹ thuật cầu lông.

Việc sửa `report.py` nằm ngoài repo và là một phần của kế hoạch làm.

### Ảnh và nguồn
- Ảnh bề mặt lấy của Solar System Scope (CC BY 4.0). Ghi nguồn ở chân trang và trong README.
- Số liệu (bán kính, khoảng cách, chu kỳ) theo NASA, ghi thẳng vào code, có chú thích nguồn.

## Các quyết định nhỏ đã chốt (đề xuất của người viết, chủ site có thể đổi)
- Tên hiển thị **"Du lịch vũ trụ"**, tiêu đề tab "Du lịch vũ trụ 🌌".
- Trang **luôn tối**, nút ngày/đêm không đổi giao diện vũ trụ (nếu `Site.init` không có tuỳ chọn ẩn nút thì thêm tuỳ chọn đó vào `site.js`).
- Ảnh bề mặt lưu ở `universe/tex/`, định dạng JPG hoặc WebP, bản 1K (Trái Đất có thể dùng 2K).
- Voyager 1 nằm ở rìa tầng 2, khoảng 165 AU, kèm câu "đã bay gần 50 năm".
- Ô ở trang chủ dùng một ảnh tĩnh chụp từ chính cảnh trong trang, kiểu giống ô Gia phả.

## Những phần để người làm tự quyết
- Phiên bản Three.js: bản ES module mới nhất, lưu vào `universe/vendor/`. Chỉ dùng những phần cần thiết (OrbitControls hoặc tự viết điều khiển).
- Bố cục file trong `universe/`: `index.html`, `app.js`, phần dữ liệu các điểm dừng, các module theo tầng.
- Số hạt cụ thể, màu, đường bay của camera, thời lượng từng chặng.
- Câu chữ trên từng thẻ, miễn là dễ hiểu, đúng sự thật và có so sánh đời thường.
- Cách vẽ Ngân Hà và mạng lưới vũ trụ: sinh bằng thủ tục (procedural), không cần dữ liệu thật.

## Kiểm tra trước khi xong
- Chạy hết chuyến đi trên khung điện thoại 375px và trên máy tính, không lỗi trong console.
- Đo FPS trên khung điện thoại khi giả lập CPU chậm.
- Kiểm tra số liệu và câu chữ từng thẻ.
- Kiểm tra ảnh xem trước og và ô ở trang chủ.
- Thống kê: trên máy (localhost) stats.js không gửi gì; kiểm tra các lời gọi `stat()` đúng tên bằng cách ghi log tạm, và chạy `report.py` khi chưa gửi mail để xem mục mới hiển thị đúng.
