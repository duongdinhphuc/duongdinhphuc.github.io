# Cây lộc chung (Tết) – cài đặt Firebase

Trang Tết dùng chung project Firebase `birthday-b79b6` với trang sinh nhật.

- **86 bao** (`e01`–`e86`) dùng chung cho mọi người. Mỗi bao chỉ một người hái được.
- **Mỗi người 1 bao mỗi ngày.** Ngày tính theo giờ Việt Nam, bắt đầu lúc 0h.
- **5 bao giải thưởng.** Nội dung giải nằm trong Firebase, chỉ người vừa hái đúng bao đó mới đọc được.

Nếu chưa làm bước 1 thì trang tự chạy ở **chế độ cây riêng** (mỗi người một cây, hái thoải mái). Trang không bị lỗi.

## 1. Bật đăng nhập ẩn danh

Firebase Console → **Build → Authentication** → *Get started* (nếu chưa bật) → tab **Sign-in method** → **Anonymous** → **Enable** → **Save**.

Người xem không phải đăng nhập gì. Mỗi trình duyệt tự được cấp một mã ẩn danh, và luật ở bước 2 dùng mã này để giới hạn mỗi người 1 bao mỗi ngày.

## 2. Luật bảo vệ (Firestore → Rules)

Thay **toàn bộ** nội dung tab Rules bằng đoạn dưới (đã gồm luật cũ của trang sinh nhật), rồi bấm **Publish**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {

    // ---------- Trang sinh nhật ----------
    match /wishes/{id} {
      allow read: if true;
      allow create: if request.resource.data.keys().hasOnly(['page','name','text','ts'])
                    && request.resource.data.page is string && request.resource.data.page.size() <= 16
                    && request.resource.data.name is string && request.resource.data.name.size() <= 40
                    && request.resource.data.text is string && request.resource.data.text.size() > 0
                    && request.resource.data.text.size() <= 300
                    && request.resource.data.ts is timestamp;
      allow update, delete: if false;
    }
    match /blows/{id} {
      allow read: if true;
      allow create: if request.resource.data.keys().hasOnly(['page','ts'])
                    && request.resource.data.page is string && request.resource.data.page.size() <= 16
                    && request.resource.data.ts is timestamp;
      allow update, delete: if false;
    }

    // ---------- Trang Tết: cây lộc chung ----------
    function vnDay() { return int((request.time.toMillis() + 25200000) / 86400000); }   // ngày theo giờ VN
    function dailyId() { return request.auth.uid + '_' + string(vnDay()); }

    // Bao đã có người hái: ai cũng xem được (để đếm "còn X/86"); chỉ tạo mới, mỗi bao 1 lần
    match /tet2027_claims/{env} {
      allow read: if true;
      allow create: if request.auth != null
        && request.time >= timestamp.date(2027, 2, 5) + duration.value(17, 'h')   // giao thừa: 0h ngày 6/2/2027 giờ Việt Nam
        && env.matches('e(0[1-9]|[1-7][0-9]|8[0-6])')
        && request.resource.data.keys().hasOnly(['uid','day','ts'])
        && request.resource.data.uid == request.auth.uid
        && request.resource.data.day == vnDay()
        && request.resource.data.ts == request.time
        && !exists(/databases/$(db)/documents/tet2027_daily/$(dailyId()))
        && existsAfter(/databases/$(db)/documents/tet2027_daily/$(dailyId()));
      allow update, delete: if false;
    }
    // Đánh dấu "hôm nay người này đã hái" (tạo cùng lúc với bao)
    match /tet2027_daily/{id} {
      allow get: if request.auth != null && id == dailyId();
      allow create: if request.auth != null && id == dailyId()
        && request.resource.data.keys().hasOnly(['env'])
        && request.resource.data.env is string
        && existsAfter(/databases/$(db)/documents/tet2027_claims/$(request.resource.data.env))
        && getAfter(/databases/$(db)/documents/tet2027_claims/$(request.resource.data.env)).data.uid == request.auth.uid;
      allow list, update, delete: if false;
    }
    // Nội dung giải: chỉ người vừa hái đúng bao đó mới đọc được; chỉ bạn sửa trong Console
    match /tet2027_prizes/{env} {
      allow get: if request.auth != null
        && exists(/databases/$(db)/documents/tet2027_claims/$(env))
        && get(/databases/$(db)/documents/tet2027_claims/$(env)).data.uid == request.auth.uid;
      allow list, write: if false;
    }
    // Người trúng để lại tên + cách liên lạc; chỉ bạn xem được trong Console
    match /tet2027_winners/{env} {
      allow create: if request.auth != null
        && exists(/databases/$(db)/documents/tet2027_prizes/$(env))
        && get(/databases/$(db)/documents/tet2027_claims/$(env)).data.uid == request.auth.uid
        && request.resource.data.keys().hasOnly(['name','contact','ts'])
        && request.resource.data.name is string && request.resource.data.name.size() > 0
        && request.resource.data.name.size() <= 60
        && request.resource.data.contact is string && request.resource.data.contact.size() <= 100
        && request.resource.data.ts == request.time;
      allow read, update, delete: if false;
    }

    // ---------- Trang Tết: cây điều ước ----------
    function wishDay() { return /databases/$(db)/documents/tet2027_wishday/$(dailyId()); }
    function wishDoc(id) { return /databases/$(db)/documents/tet2027_wishes/$(id); }
    function heartDoc(w) { return /databases/$(db)/documents/tet2027_hearts/$(w + '_' + request.auth.uid); }

    // Điều ước: ai cũng xem được; ước thầm thì text để trống (nội dung nằm ở tet2027_secret)
    match /tet2027_wishes/{id} {
      allow read: if true;
      allow create: if request.auth != null
        && request.resource.data.keys().hasOnly(['uid','name','text','topic','secret','ts'])
        && request.resource.data.uid == request.auth.uid
        && request.resource.data.name is string && request.resource.data.name.size() <= 30
        && request.resource.data.topic in ['health','love','work','study','family','wealth']
        && request.resource.data.secret is bool
        && request.resource.data.text is string
        && ((request.resource.data.secret == true && request.resource.data.text.size() == 0)
            || (request.resource.data.secret == false && request.resource.data.text.size() > 0 && request.resource.data.text.size() <= 150))
        && request.resource.data.ts == request.time
        && getAfter(wishDay()).data.last == id
        && getAfter(wishDay()).data.n <= 3;
      // chỉ được cộng/trừ đúng 1 vào số tim (h), và phải tạo/xoá tim của mình cùng lúc
      allow update: if request.auth != null
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['h'])
        && ((request.resource.data.h == resource.data.get('h', 0) + 1 && !exists(heartDoc(id)) && existsAfter(heartDoc(id)))
            || (request.resource.data.h == resource.data.get('h', 0) - 1 && exists(heartDoc(id)) && !existsAfter(heartDoc(id))));
      allow delete: if false;
    }
    // Đếm số điều ước mỗi người mỗi ngày (tối đa 3), ghi cùng lúc với điều ước
    match /tet2027_wishday/{did} {
      allow get: if request.auth != null && did == dailyId();
      allow create: if request.auth != null && did == dailyId()
        && request.resource.data.keys().hasOnly(['n','last'])
        && request.resource.data.n == 1
        && !exists(wishDoc(request.resource.data.last))
        && existsAfter(wishDoc(request.resource.data.last));
      allow update: if request.auth != null && did == dailyId()
        && request.resource.data.keys().hasOnly(['n','last'])
        && request.resource.data.n == resource.data.n + 1
        && request.resource.data.n <= 3
        && !exists(wishDoc(request.resource.data.last))
        && existsAfter(wishDoc(request.resource.data.last));
      allow list, delete: if false;
    }
    // Nội dung ước thầm: chỉ chính người ước đọc được
    match /tet2027_secret/{id} {
      allow get: if request.auth != null && resource.data.uid == request.auth.uid;
      allow create: if request.auth != null
        && request.resource.data.keys().hasOnly(['uid','text'])
        && request.resource.data.uid == request.auth.uid
        && request.resource.data.text is string
        && request.resource.data.text.size() > 0 && request.resource.data.text.size() <= 150
        && !exists(wishDoc(id))
        && getAfter(wishDoc(id)).data.secret == true
        && getAfter(wishDoc(id)).data.uid == request.auth.uid;
      allow list, update, delete: if false;
    }
    // "Mình cũng ước vậy": mỗi người 1 tim cho mỗi điều ước, bỏ tim được; luôn đi kèm cộng/trừ số tim trên điều ước
    match /tet2027_hearts/{hid} {
      allow read: if true;
      allow create: if request.auth != null
        && request.resource.data.keys().hasOnly(['w','u'])
        && request.resource.data.w is string
        && request.resource.data.u == request.auth.uid
        && hid == request.resource.data.w + '_' + request.auth.uid
        && exists(wishDoc(request.resource.data.w))
        && getAfter(wishDoc(request.resource.data.w)).data.get('h', 0) == get(wishDoc(request.resource.data.w)).data.get('h', 0) + 1;
      allow delete: if request.auth != null
        && hid == resource.data.w + '_' + request.auth.uid
        && getAfter(wishDoc(resource.data.w)).data.get('h', 0) == get(wishDoc(resource.data.w)).data.get('h', 0) - 1;
      allow update: if false;
    }

    // ---------- Trang Giáng sinh: tên người gửi / người nhận, để chủ trang thống kê ----------
    // Mã document là 20 ký tự hex tính từ nội dung thiệp; chỉ tạo mới, không ai đọc/sửa/xoá được (chủ trang xem trong Console).
    match /xmas_cards/{id} {
      allow create: if id.matches('^[0-9a-f]{20}$')
        && request.resource.data.keys().hasOnly(['from','to'])
        && request.resource.data.from is string && request.resource.data.from.size() <= 40
        && request.resource.data.to is string && request.resource.data.to.size() <= 40;
      allow read, update, delete: if false;
    }

    // ---------- Trang thiệp cưới ----------
    function wedCard(id) { return /databases/$(db)/documents/wed_cards/$(id); }
    function wedKey(id) { return /databases/$(db)/documents/wed_keys/$(id); }
    function wedQuota() { return /databases/$(db)/documents/wed_quota/$(dailyId()); }
    function wedProof(id, n) { return /databases/$(db)/documents/wed_proofs/$(id + '_' + string(n)); }
    function wedData() {
      return request.resource.data.keys().hasOnly(['d','n','up'])
        && request.resource.data.d is string && request.resource.data.d.size() <= 8000
        && request.resource.data.d.matches('^[A-Za-z0-9_-]+$')
        && request.resource.data.n is int
        && request.resource.data.up == request.time;
    }

    // Thiệp: có link (biết mã) thì xem được, không ai liệt kê được. Sửa/xoá phải kèm bằng chứng biết mã bí mật.
    match /wed_cards/{id} {
      allow get: if true;
      allow create: if request.auth != null
        && id.matches('^[A-Za-z0-9]{10}$') && wedData() && request.resource.data.n == 1
        && !exists(wedKey(id)) && existsAfter(wedKey(id))
        && getAfter(wedQuota()).data.last == id && getAfter(wedQuota()).data.n <= 5;
      allow update: if request.auth != null && wedData()
        && request.resource.data.n == resource.data.n + 1
        && !exists(wedProof(id, resource.data.n + 1)) && existsAfter(wedProof(id, resource.data.n + 1));
      allow delete: if request.auth != null
        && !exists(wedProof(id, resource.data.n + 1)) && existsAfter(wedProof(id, resource.data.n + 1));
      allow list: if false;
    }
    // Dấu vân tay (SHA-256) của mã bí mật: không ai đọc được, giữ lại kể cả khi thiệp đã xoá để không ai chiếm lại mã thiệp
    match /wed_keys/{id} {
      allow create: if request.auth != null
        && request.resource.data.keys().hasOnly(['h'])
        && request.resource.data.h is string && request.resource.data.h.matches('^[0-9a-f]{64}$')
        && !exists(wedCard(id)) && existsAfter(wedCard(id));
      allow read, update, delete: if false;
    }
    // Bằng chứng biết mã bí mật, dùng một lần cho mỗi lần sửa/xoá; trang tự dọn ngay sau đó
    match /wed_proofs/{pid} {
      allow create: if request.auth != null
        && request.resource.data.keys().hasOnly(['id','n','p'])
        && request.resource.data.id is string && request.resource.data.n is int
        && request.resource.data.p is string && request.resource.data.p.size() <= 64
        && pid == request.resource.data.id + '_' + string(request.resource.data.n)
        && request.resource.data.n == get(wedCard(request.resource.data.id)).data.n + 1
        && hashing.sha256(request.resource.data.p).toHexString().lower() == get(wedKey(request.resource.data.id)).data.h;
      allow delete: if request.auth != null;
      allow read, update: if false;
    }
    // Ảnh thiệp: tối đa 7 ô (0 = ảnh bìa, 1–6 = album), chỉ ghi/xoá được cùng lúc với một lần tạo, sửa, xoá thiệp hợp lệ
    function wedChange(id) {
      return (existsAfter(wedCard(id)) && (!exists(wedCard(id)) || getAfter(wedCard(id)).data.n == get(wedCard(id)).data.n + 1))
        || (exists(wedCard(id)) && !existsAfter(wedCard(id)));
    }
    match /wed_photos/{pid} {
      allow get: if true;
      allow create, update: if request.auth != null
        && request.resource.data.keys().hasOnly(['id','b'])
        && request.resource.data.id is string
        && pid.matches('^[A-Za-z0-9]{10}_[0-6]$')
        && pid[0:10] == request.resource.data.id
        && request.resource.data.b is bytes && request.resource.data.b.size() <= 160000
        && wedChange(request.resource.data.id);
      allow delete: if request.auth != null && wedChange(resource.data.id);
      allow list: if false;
    }
    // Mỗi người tạo tối đa 5 thiệp mỗi ngày (sửa thì không giới hạn)
    match /wed_quota/{did} {
      allow get: if request.auth != null && did == dailyId();
      allow create: if request.auth != null && did == dailyId()
        && request.resource.data.keys().hasOnly(['n','last']) && request.resource.data.n == 1
        && !exists(wedCard(request.resource.data.last)) && existsAfter(wedCard(request.resource.data.last));
      allow update: if request.auth != null && did == dailyId()
        && request.resource.data.keys().hasOnly(['n','last'])
        && request.resource.data.n == resource.data.n + 1 && request.resource.data.n <= 5
        && !exists(wedCard(request.resource.data.last)) && existsAfter(wedCard(request.resource.data.last));
      allow list, delete: if false;
    }

    // ---------- Sổ tay cưới (wedding-invitations/so-tay.html) ----------
    // Nội dung đã mã hoá trên máy (chìa khoá chỉ nằm trong link). Mã sổ tay là dấu vân tay của chìa khoá,
    // nên biết mã = có link. Không ai liệt kê được. Mỗi lần ghi phải tăng n đúng 1 (chống ghi đè lẫn nhau).
    function wedPlanQuota() { return /databases/$(db)/documents/wed_pquota/$(dailyId()); }
    function wedPlan(id) { return /databases/$(db)/documents/wed_plans/$(id); }
    function planData() {
      return request.resource.data.keys().hasOnly(['d','n','up'])
        && request.resource.data.d is string && request.resource.data.d.size() <= 700000
        && request.resource.data.d.matches('^[A-Za-z0-9_-]+$')
        && request.resource.data.n is int
        && request.resource.data.up == request.time;
    }
    match /wed_plans/{id} {
      allow get: if true;
      allow create: if request.auth != null
        && id.matches('^[A-Za-z0-9_-]{20}$') && planData() && request.resource.data.n == 1
        && getAfter(wedPlanQuota()).data.last == id && getAfter(wedPlanQuota()).data.n <= 3;
      allow update: if request.auth != null && planData() && request.resource.data.n == resource.data.n + 1;
      allow delete: if request.auth != null;
      allow list: if false;
    }
    // Mỗi người tạo tối đa 3 sổ tay mỗi ngày
    match /wed_pquota/{did} {
      allow get: if request.auth != null && did == dailyId();
      allow create: if request.auth != null && did == dailyId()
        && request.resource.data.keys().hasOnly(['n','last']) && request.resource.data.n == 1
        && !exists(wedPlan(request.resource.data.last)) && existsAfter(wedPlan(request.resource.data.last));
      allow update: if request.auth != null && did == dailyId()
        && request.resource.data.keys().hasOnly(['n','last'])
        && request.resource.data.n == resource.data.n + 1 && request.resource.data.n <= 3
        && !exists(wedPlan(request.resource.data.last)) && existsAfter(wedPlan(request.resource.data.last));
      allow list, delete: if false;
    }
    // Khách trả lời "Sẽ đến / Không đến" ngay trên thiệp, gửi về sổ tay cưới.
    // wed_rsvp/{hộp}: khoá công khai k của sổ tay (tạo một lần, không sửa).
    // wed_rsvp/{hộp}/r/{mã người}_{mã khách}: câu trả lời đã mã hoá bằng khoá công khai, chỉ sổ tay đọc được.
    // Mỗi máy khách chỉ ghi được câu trả lời mang mã của chính mình.
    match /wed_rsvp/{box} {
      allow get: if true;
      allow create: if request.auth != null && box.matches('^[A-Za-z0-9_-]{16}$')
        && request.resource.data.keys().hasOnly(['k'])
        && request.resource.data.k is string && request.resource.data.k.matches('^[A-Za-z0-9_-]{87}$');
      allow update, delete, list: if false;
      match /r/{rid} {
        allow list: if true;
        allow create, update: if request.auth != null
          && rid.matches('^[A-Za-z0-9]{10,40}_[A-Za-z0-9_-]{1,24}$') && rid.split('_')[0] == request.auth.uid
          && request.resource.data.keys().hasOnly(['d','up'])
          && request.resource.data.d is string && request.resource.data.d.size() <= 4000
          && request.resource.data.d.matches('^[A-Za-z0-9_-]+$')
          && request.resource.data.up == request.time;
        allow get, delete: if false;
      }
    }
  }
}
```

## 3. Đặt 5 bao giải

Firestore → **Data** → **+ Start collection**:

- Collection ID: `tet2027_prizes`
- Mỗi giải là một document:
  - **Document ID**: mã bao, ví dụ `e17`. Chọn 5 mã ngẫu nhiên trong `e01`–`e86`, và **không ghi mã này vào code hay repo**, vì repo công khai.
  - Field `title` (string): tên giải, ví dụ `Lì xì 100.000đ`
  - Field `note` (string, không bắt buộc): lời nhắn, ví dụ `Nhắn mình qua Zalo để nhận nhé!`
  - Field `special` (**boolean** `true`): chỉ thêm cho giải đặc biệt, để có thẻ vàng, pháo hoa và nhãn "🏆 Giải đặc biệt".

**Giờ mở hái lộc:** đúng giao thừa, 0h ngày 6/2/2027 giờ Việt Nam. Trang tự mở (`TET.start` trong `index.html`) và luật của `tet2027_claims` chặn mọi lượt hái trước mốc này. Năm sau nhớ đổi cả hai chỗ.

## 4. Cây điều ước

Không cần tạo gì thêm: luật ở bước 2 đã gồm cây điều ước. Khi có người treo điều ước, Firebase tự tạo các collection:

- `tet2027_wishes`: các điều ước (tên, nội dung, chủ đề, ước thầm hay không).
- `tet2027_secret`: nội dung ước thầm, chỉ người ước đọc được.
- `tet2027_hearts`: các lượt "Mình cũng ước vậy". Số tim của mỗi điều ước được lưu sẵn ở trường `h` của điều ước, để trang không phải đọc từng lượt tim.
- `tet2027_wishday`: đếm số điều ước mỗi người mỗi ngày (tối đa 3).

**Gỡ điều ước không phù hợp:** Firestore → Data → `tet2027_wishes` → chọn document → ⋮ → **Delete document**. Nếu là ước thầm thì xoá luôn document cùng mã trong `tet2027_secret`.

## 5. Xem ai trúng giải

Firestore → **Data**:
- `tet2027_winners`: mỗi document là một bao giải đã có người trúng, gồm `name`, `contact`, `ts`.
- `tet2027_claims`: tất cả các bao đã được hái, kèm mã ẩn danh và ngày hái.

## Năm sau

Đổi `POOL` trong `index.html` (ví dụ `tet2028`) và đổi tên các collection trong luật tương ứng, là có cây mới.

## Thiệp Giáng sinh

Khi có người tạo link hoặc tải ảnh thiệp, trang `christmas/` ghi tên người gửi (`from`) và người nhận (`to`) vào `xmas_cards`. Lời chúc không được ghi. Thời điểm tạo là thời gian tạo document. Chưa dán luật ở bước 2 thì việc ghi bị từ chối, nhưng thiệp vẫn dùng bình thường.
