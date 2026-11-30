# Thiệp cưới – Firebase

Dùng chung project `birthday-b79b6` và đăng nhập ẩn danh với trang Tết. Luật nằm trong khối luật chung ở [../lunar-new-year/FIREBASE.md](../lunar-new-year/FIREBASE.md) (mục 2): mỗi lần đổi luật phải dán lại **toàn bộ** khối đó rồi Publish.

| Collection | Chứa gì |
|---|---|
| `wed_cards` | Mỗi thiệp một document: `d` nội dung đã mã hoá base64, `n` số lần lưu, `up` lần lưu cuối |
| `wed_photos` | Mỗi ảnh một document `<mã thiệp>_<ô>`: ô 0 là ảnh bìa, 1–6 là album, đã nén: ảnh bìa tới 145 KB, ảnh album tới 110 KB (luật chặn trên 160 KB) |
| `wed_keys` | Dấu vân tay SHA-256 của mã bí mật, dùng để kiểm tra quyền sửa |
| `wed_proofs` | Bằng chứng dùng một lần khi sửa hoặc xoá, trang tự dọn |
| `wed_quota` | Đếm số thiệp mỗi người tạo mỗi ngày (tối đa 5) |

- **Link khách:** `mau.html#<mã thiệp>` (thêm `.<tên khách>` nếu là link riêng). Mỗi lần mở tốn 1 lượt đọc.
- **Link quản lý:** `tao.html#<mã thiệp>.<mã bí mật>`. Mất link này thì chủ thiệp không sửa được nữa.
- **Gỡ một thiệp giúp người khác:** Firestore → Data → `wed_cards` → chọn document theo mã thiệp → Delete document. Ảnh của thiệp nằm ở `wed_photos`, xoá thêm các document bắt đầu bằng cùng mã.
- Khi Firebase không dùng được, trang tạo thiệp tự chuyển sang link chứa sẵn nội dung (`mau.html#W…`).
