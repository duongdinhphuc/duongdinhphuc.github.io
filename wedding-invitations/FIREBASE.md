# Thiệp cưới – Firebase

Dùng chung project `birthday-b79b6` và đăng nhập ẩn danh với trang Tết. Luật nằm trong khối luật chung ở [../lunar-new-year/FIREBASE.md](../lunar-new-year/FIREBASE.md) (mục 2): mỗi lần đổi luật phải dán lại **toàn bộ** khối đó rồi Publish.

| Collection | Chứa gì |
|---|---|
| `wed_cards` | Mỗi thiệp một document: `d` nội dung đã mã hoá base64, `n` số lần lưu, `up` lần lưu cuối |
| `wed_photos` | Mỗi ảnh một document `<mã thiệp>_<ô>`: ô 0 là ảnh bìa, 1–6 là album, đã nén: ảnh bìa tới 145 KB, ảnh album tới 110 KB (luật chặn trên 160 KB) |
| `wed_keys` | Dấu vân tay SHA-256 của mã bí mật, dùng để kiểm tra quyền sửa |
| `wed_proofs` | Bằng chứng dùng một lần khi sửa hoặc xoá, trang tự dọn |
| `wed_quota` | Đếm số thiệp mỗi người tạo mỗi ngày (tối đa 5) |
| `wed_plans` | Sổ tay cưới: `d` toàn bộ sổ tay đã mã hoá (chìa khoá chỉ nằm trong link, cơ sở dữ liệu không đọc được), `n` số lần lưu, `up` lần lưu cuối. Trang `reader/` cũng lưu chỗ đang đọc (đã mã hoá) ở đây, nên đổi luật này phải thử lại cả hai trang |
| `wed_pquota` | Đếm số sổ tay mỗi người tạo mỗi ngày (tối đa 3) |
| `wed_rsvp/{hộp}` | Khoá công khai của sổ tay, để khách mã hoá câu trả lời. Bên trong `r/{mã người}_{mã khách}`: câu trả lời "Sẽ đến / Không đến" đã mã hoá, chỉ sổ tay đọc được |

- **Link khách:** `mau.html#<mã thiệp>` (thêm `.<tên khách>` nếu là link riêng). Mỗi lần mở tốn 1 lượt đọc.
- **Link quản lý:** `tao.html#<mã thiệp>.<mã bí mật>`. Mất link này thì chủ thiệp không sửa được nữa.
- **Gỡ một thiệp giúp người khác:** Firestore → Data → `wed_cards` → chọn document theo mã thiệp → Delete document. Ảnh của thiệp nằm ở `wed_photos`, xoá thêm các document bắt đầu bằng cùng mã.
- Khi Firebase không dùng được, trang tạo thiệp tự chuyển sang link chứa sẵn nội dung (`mau.html#W…`).

- **Sổ tay cưới:** `so-tay.html#<chìa khoá>`. Mã document trong `wed_plans` là dấu vân tay của chìa khoá. Mất link thì không mở lại được (trừ khi còn trên máy đã mở hoặc có file sao lưu). Chưa dán luật mới thì sổ tay vẫn dùng được nhưng chỉ lưu trên máy.
- **Khách trả lời trên thiệp:** link gửi từ sổ tay có dạng `mau.html?r=<hộp>&k=<mã khách>#<mã thiệp>.<tên>`. Thiệp thấy `?r=` thì hiện mục "Bạn sẽ đến chứ?". Link tạo từ trang tạo thiệp không có mục này.
