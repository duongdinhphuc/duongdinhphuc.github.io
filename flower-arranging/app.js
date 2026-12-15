/* Cắm hoa, gói hoa: bàn luyện cắm bình và gói bó hoa.
   Dữ liệu một tác phẩm (S):
     { v:1, m:'vase'|'wrap', wax:bool, items:[{id,k,c,x,y,b,f,s}], cont:{k,c}, step:1..5,
       wrap:{cut, pk,pc,pc2,layers,style, rk,rc,bow,card} }
   Mỗi item: k = loại trong TY, c = màu, (x,y) = đầu bông (hoặc ngọn lá), b = độ uốn cành (-1..1),
   f = lật ngang, s = cỡ. Thứ tự trong mảng = thứ tự vẽ (sau đè trước).
   Mã loại hoa, bình, giấy, ruy băng giữ cố định để sau này gắn giá, đặt hàng. */
(() => {
  const F = FL, $ = s => document.querySelector(s);
  const GROUND = 170, WB = { x: 0, y: 40 };             // mặt bàn; điểm buộc bó hoa
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r1 = v => Math.round(v * 10) / 10;
  const WAX = ['#f2b8c6', '#c9b6e4', '#a9d6e5', '#fbe3b0', '#f7f2ee', '#e9a0a8', '#b8d8c0', '#c8324a'];

  /* ---------- Danh mục ---------- */
  const TY = {
    rose: { n: 'Hoa hồng', cat: 'f', r: 31, cs: ['#d6334a', '#f4a3b5', '#fff4ec', '#f5c542', '#f08a5d', '#8e1f3a'], a: c => F.rose(c) },
    peony: { n: 'Mẫu đơn', cat: 'f', r: 34, cs: ['#f4a3b5', '#fff1ea', '#e05a7a', '#f7cfa6'], a: F.peony },
    lisi: { n: 'Cát tường', cat: 'f', r: 30, cs: ['#ffffff', '#b48ad6', '#f3b9cf', '#fffaf0', '#c9e4b4'], a: F.lisianthus },
    tulip: { n: 'Tulip', cat: 'f', r: 34, tilt: .9, cs: ['#e8475b', '#f6b1c3', '#f9d34c', '#9c6ad6', '#ffffff'], a: F.tulip },
    carn: { n: 'Cẩm chướng', cat: 'f', r: 25, cs: ['#e14b6a', '#f6b6c8', '#fbf3ea', '#e8a33d'], a: F.carnation },
    gerb: { n: 'Đồng tiền', cat: 'f', r: 36, cs: ['#f06a3c', '#f9c623', '#ee5f88', '#ffffff', '#d33a3a'], a: F.gerbera },
    sun: { n: 'Hướng dương', cat: 'f', r: 37, cs: ['#f8c52a'], a: () => F.sunflower() },
    lily: { n: 'Hoa ly', cat: 'f', r: 40, cs: ['#ffffff', '#f4a6bf', '#f7c873'], a: F.lily },
    orchid: { n: 'Lan hồ điệp', cat: 'f', r: 32, cs: ['#f7f2f6', '#d64f9a', '#f3b6d4', '#f6e27a', '#b77ad8'], a: F.orchid },
    lotus: { n: 'Sen', cat: 'f', r: 34, tilt: .6, cs: ['#f39ab4', '#ffffff'], a: F.lotus },
    hydr: { n: 'Cẩm tú cầu', cat: 'f', r: 30, cs: ['#7fa7e0', '#c39be0', '#f0a9c7', '#e9f0f2'], a: F.hydrangea },
    chrys: { n: 'Cúc mẫu đơn', cat: 'f', r: 30, cs: ['#f6d34a', '#f7f1e3', '#e98fb0', '#b48ad6', '#9fd07a'], a: F.chrys },
    ranun: { n: 'Mao lương', cat: 'f', r: 28, cs: ['#f4a3b5', '#f08a5d', '#fff1ea', '#e05a7a', '#f6d34a'], a: F.ranunculus },
    dahlia: { n: 'Thược dược', cat: 'f', r: 34, cs: ['#e8475b', '#f7a6c0', '#f39a4a', '#fff1ea', '#8e1f3a'], a: F.dahlia },
    calla: { n: 'Hoa rum', cat: 'f', r: 30, tilt: .9, cs: ['#ffffff', '#f6d34a', '#f4a3b5', '#6b2d5c'], a: F.calla },
    anthu: { n: 'Hồng môn', cat: 'f', r: 30, cs: ['#d6283c', '#f39ab4', '#f7f2ee', '#8e1f3a'], a: F.anthurium },
    baby: { n: 'Baby', cat: 'p', r: 30, cs: ['#fffdf8', '#f6c6d4', '#cfe0f7'], a: F.baby },
    daisy: { n: 'Cúc họa mi', cat: 'p', r: 20, cs: ['#ffffff'], a: F.daisy },
    aster: { n: 'Thạch thảo', cat: 'p', r: 28, cs: ['#9b6fd0', '#ffffff', '#f39ab4'], a: F.aster },
    statice: { n: 'Sao tím', cat: 'p', r: 28, cs: ['#7b5cc9', '#f0e9f7', '#f5d76e', '#f39ab4'], a: F.statice },
    pampas: { n: 'Cỏ lau', cat: 'p', r: 30, tilt: 1, cs: ['#efe3cf', '#e8c8b8', '#cfc2b0'], a: F.pampas },
    tana: { n: 'Cúc tana', cat: 'p', r: 28, cs: ['#ffffff', '#f6d34a'], a: F.tana },
    laven: { n: 'Oải hương', cat: 'p', r: 30, tilt: 1, cs: ['#9b7fd0', '#c9b6e4'], a: F.lavender },
    dao: { n: 'Cành đào', cat: 'p', r: 32, cs: ['#f4a3b5', '#e05a7a', '#fff1ea'], a: F.peach },
    mai: { n: 'Cành mai', cat: 'p', r: 32, cs: ['#f6d34a', '#fff1ea'], a: F.apricot },
    fern: { n: 'Dương xỉ', cat: 'l', spray: true, a: len => F.fern(len) },
    euca: { n: 'Bạch đàn', cat: 'l', spray: true, a: len => F.eucalyptus(len) },
    lemon: { n: 'Lá chanh', cat: 'l', spray: true, a: len => F.lemonLeaf(len) },
    pothos: { n: 'Trầu bà', cat: 'l', r: 26, cy: -26, tilt: 1, cs: ['#3e8a45'], a: () => F.pothos() },
    monst: { n: 'Lá monstera', cat: 'l', r: 28, cy: -28, tilt: 1, cs: ['#2f7a3c'], a: () => F.monstera() },
    teddy: { n: 'Gấu bông', cat: 'a', r: 34, cy: 6, cs: ['#c8955f', '#f3e6d8', '#f4b6c8'], a: F.teddy },
    choco: { n: 'Socola', cat: 'a', r: 22, cs: [], a: () => F.choco() },
    pearl: { n: 'Ngọc trai cài', cat: 'a', r: 20, cs: ['#fbf6ee', '#f6dde4'], a: F.pearls },
    butter: { n: 'Bướm', cat: 'a', r: 22, cs: ['#f4a3b5', '#a9d6e5', '#f2c46d', '#ffffff', '#c9b6e4'], a: F.butterfly },
    lights: { n: 'Đèn LED dây', cat: 'a', r: 40, cs: ['#ffe680', '#fff4d6', '#ffc2d1'], a: F.lights },
    balloon: { n: 'Bóng bay tim', cat: 'a', r: 26, cy: -12, cs: ['#e8475b', '#f4a3b5', '#f2c46d', '#c9b6e4'], a: F.balloon },
    lolli: { n: 'Kẹo mút', cat: 'a', r: 18, cy: -6, cs: ['#f4a3b5', '#e8475b', '#7fa7e0', '#9fd07a'], a: F.lollipop },
    crown: { n: 'Vương miện', cat: 'a', r: 20, cs: ['#f2c46d', '#d9d9e0', '#f4b6c8'], a: F.crown },
    gradcap: { n: 'Mũ tốt nghiệp', cat: 'a', r: 26, cs: ['#f2c46d', '#d6334a', '#7fa7e0'], a: F.gradcap },
  };
  const ACC = ['teddy', 'choco', 'pearl', 'butter', 'lights', 'balloon', 'lolli', 'crown', 'gradcap'];
  /* thông tin từng loại: ý nghĩa, dịp tặng, mùa, độ bền khi cắm, cách chăm */
  const INFO = {
    rose: ['Tình yêu (đỏ), biết ơn và ngưỡng mộ (hồng), trong sáng (trắng), tình bạn (vàng).', 'Valentine, kỷ niệm, sinh nhật, 8/3, 20/10.', 'Quanh năm.', '5–7 ngày.', 'Cắt gốc chéo trong nước, tỉa hết lá dưới mực nước, thay nước 1–2 ngày một lần.'],
    peony: ['Thịnh vượng, hạnh phúc viên mãn.', 'Cưới hỏi, khai trương, tặng người thân.', 'Chủ yếu hàng nhập, rộ khoảng tháng 4–6.', '4–6 ngày.', 'Mua lúc nụ đã mềm; để phòng ấm hoa nở nhanh, để mát nở chậm.'],
    lisi: ['May mắn, tốt lành, lời cảm ơn chân thành.', 'Khai trương, tân gia, sinh nhật, cưới.', 'Quanh năm (Đà Lạt).', '7–10 ngày.', 'Ngắt bớt nụ quá nhỏ để bông lớn nở đều; thay nước thường xuyên.'],
    tulip: ['Tình yêu trọn vẹn, khởi đầu mới.', 'Tặng người yêu, bạn bè, trang trí nhà.', 'Hàng nhập, nhiều vào mùa đông xuân.', '5–7 ngày.', 'Cắm ít nước mát; cành tiếp tục dài và uốn về phía có ánh sáng.'],
    carn: ['Tình mẹ, lòng kính trọng; màu trắng dùng khi chia buồn.', 'Ngày của mẹ, 8/3, 20/10, 20/11.', 'Quanh năm.', '7–14 ngày.', 'Cắt gốc ngay trên đốt thân để hoa hút nước tốt.'],
    gerb: ['Niềm vui, sự lạc quan, tài lộc.', 'Khai trương, chúc mừng, động viên.', 'Quanh năm.', '5–7 ngày.', 'Cắm ít nước (3–5 cm) để cuống không bị thối; có thể quấn băng keo giấy giữ cuống thẳng.'],
    sun: ['Niềm tin, hy vọng, luôn hướng về phía trước.', 'Tốt nghiệp, khai trương, chúc mừng thành công.', 'Quanh năm.', '6–10 ngày.', 'Cuống to uống nhiều nước, châm nước mỗi ngày; tỉa bớt lá to.'],
    lily: ['Thanh cao, sang trọng; ly trắng dùng khi chia buồn.', 'Khai trương, mừng thọ, tặng sếp, lễ tang.', 'Quanh năm.', '7–14 ngày.', 'Ngắt bao phấn khi hoa nở để không dính phấn vào cánh và áo.'],
    orchid: ['Sang trọng, bền lâu, quý phái.', 'Khai trương, Tết, tặng sếp, đối tác.', 'Quanh năm.', 'Cành cắt 2 tuần trở lên.', 'Cắm ống nước nhỏ ở gốc cành; tránh nắng gắt và gió điều hòa thổi thẳng.'],
    lotus: ['Thanh khiết, cao quý.', 'Lễ chùa, cúng, trang trí kiểu thuần Việt.', 'Mùa hè, khoảng tháng 5–8.', '2–3 ngày.', 'Có thể gấp cánh tạo kiểu; cắm nước sạch, để nơi mát.'],
    hydr: ['Lòng biết ơn, sự chân thành.', 'Cưới, trang trí tiệc, tặng mẹ.', 'Quanh năm (Đà Lạt), rộ mùa hè.', '4–7 ngày.', 'Hoa hút nước qua cả bông: phun sương lên hoa; bông héo thì ngâm cả đầu vào nước mát vài phút.'],
    chrys: ['Trường thọ, may mắn.', 'Tết, mừng thọ, cúng lễ.', 'Quanh năm.', '10–14 ngày.', 'Tỉa lá dưới nước; rất bền, hợp bình cắm lâu ngày.'],
    baby: ['Tình yêu trong sáng, bền lâu.', 'Làm hoa phụ cho mọi bó; bó baby riêng làm quà.', 'Quanh năm.', '7–10 ngày, để khô giữ được lâu.', 'Treo ngược cho khô nếu muốn giữ; có mùi hơi hắc khi còn tươi.'],
    daisy: ['Hồn nhiên, mộc mạc, ngây thơ.', 'Tặng bạn bè, trang trí, chụp ảnh.', 'Đầu đông, khoảng tháng 11 (Hà Nội).', '5–7 ngày.', 'Cắt gốc chéo, thay nước hằng ngày vì cành nhỏ dễ úng.'],
    aster: ['Nỗi nhớ, sự chung thủy.', 'Tặng bạn bè, làm hoa phụ.', 'Quanh năm.', '7–10 ngày.', 'Tỉa lá dưới nước; dùng điểm vào khoảng trống giữa các bông lớn.'],
    statice: ['Thủy chung, nhớ thương, ký ức đẹp.', 'Làm hoa phụ, bó hoa khô.', 'Quanh năm.', '10–14 ngày; khô vẫn giữ màu.', 'Không cần nhiều nước; có thể cắm khô luôn.'],
    pampas: ['Tự do, mộc mạc.', 'Trang trí nhà kiểu boho, bó hoa khô.', 'Hàng khô, quanh năm.', 'Hàng năm (khô).', 'Xịt keo tóc nhẹ để bông không rụng lông; không cắm nước.'],
    fern: ['Sự chân thành, che chở.', 'Làm nền xanh cho bình và bó.', 'Quanh năm.', '7–10 ngày.', 'Dùng tạo khung và rủ xuống mép bình.'],
    euca: ['Sự bảo vệ, chữa lành; mùi thơm dịu.', 'Bó hoa phong cách tự nhiên, cưới.', 'Quanh năm.', '10–14 ngày, khô vẫn đẹp.', 'Đập dập nhẹ gốc để cành hút nước tốt hơn.'],
    lemon: ['Sự tươi mới, bền bỉ.', 'Lá nền cho bó và lẵng hoa.', 'Quanh năm.', '14 ngày trở lên.', 'Lá bóng, cứng, hợp làm khung che miệng bình.'],
    pothos: ['Sự bền bỉ, sinh sôi.', 'Điểm lá to cho bình cắm, hộp hoa.', 'Quanh năm.', '7–14 ngày.', 'Lau lá cho bóng; lá to nên dùng ít để không lấn hoa.'],
    ranun: ['Sự quyến rũ, rạng rỡ.', 'Tặng người yêu, bạn gái, cưới.', 'Hàng nhập, nhiều vào mùa đông xuân.', '5–7 ngày.', 'Cắm ít nước, cuống rỗng dễ gãy nên cầm nhẹ tay; để nơi mát.'],
    dahlia: ['Sự gắn bó, lòng biết ơn.', 'Sinh nhật, chúc mừng, trang trí nhà.', 'Đà Lạt, nhiều cuối năm.', '4–6 ngày.', 'Cắt gốc trong nước ấm; tỉa lá dưới nước, thay nước mỗi ngày.'],
    calla: ['Vẻ đẹp thanh lịch, thuần khiết.', 'Cưới, kỷ niệm, chia buồn (màu trắng).', 'Quanh năm (Đà Lạt).', '7–10 ngày.', 'Cắm ít nước; cuống mềm có thể uốn nhẹ bằng tay khi cắm.'],
    anthu: ['Tình yêu nồng nhiệt, hiếu khách.', 'Khai trương, tân gia, chúc mừng.', 'Quanh năm.', '2–3 tuần.', 'Phun sương lên mo hoa; tránh nắng trực tiếp.'],
    tana: ['Sự tươi vui, giản dị.', 'Làm hoa phụ cho bó và bình.', 'Quanh năm.', '7–10 ngày.', 'Tỉa lá dưới nước; dùng lấp chỗ trống giữa các bông lớn.'],
    laven: ['Sự chờ đợi, thủy chung.', 'Tặng bạn gái, trang trí nhà, bó khô.', 'Chủ yếu hàng khô hoặc nhập.', 'Hoa khô giữ hàng tháng.', 'Để khô thoáng, tránh ẩm; mùi thơm nhẹ.'],
    dao: ['Xua điều xấu, đón may mắn đầu năm.', 'Tết Nguyên đán (miền Bắc).', 'Tháng Chạp, tháng Giêng.', '1–2 tuần.', 'Cắt gốc, hơ hoặc chẻ gốc rồi cắm nước ấm để nụ nở đều.'],
    mai: ['Phú quý, thịnh vượng.', 'Tết Nguyên đán (miền Nam).', 'Tháng Chạp, tháng Giêng.', '1–2 tuần.', 'Cắm nước sạch, thay nước mỗi ngày; tránh gió mạnh làm rụng cánh.'],
    monst: ['Sự trường thọ, tôn kính.', 'Làm lá nền cho bình lớn, trang trí nhà.', 'Quanh năm.', '2–3 tuần.', 'Lau lá cho bóng; đặt sau hoa chính để làm nền.'],
  };
  const INFO_WAX = 'Hoa sáp không cần nước, giữ dáng và màu nhiều tháng. Tránh nắng gắt, nơi nóng; lau bụi bằng chổi mềm.';
  const SHAPES = { free: 'Tự do', tron: 'Tròn', tamgiac: 'Tam giác', L: 'Chữ L', lech: 'Lệch', ngang: 'Nằm ngang' };
  const HARM = { free: 'Tự do', tong: 'Cùng tông', tuongphan: 'Tương phản', pastel: 'Pastel' };
  /* Kênh nhận mẫu của shop: điền vào để hiện nút mở thẳng Zalo / Messenger khi khách gửi mẫu.
     zalo: số điện thoại Zalo (vd '0901234567'), messenger: tên trang Facebook (phần sau m.me/). */
  const SHOP = { zalo: '', messenger: '' };
  /* Chế độ khách (đường dẫn có ?khach): ẩn bài tập, chấm điểm, phần học; chỉ hiện những món shop có bán.
     Điền mã các món shop KHÔNG bán vào HIDE, ví dụ: new Set(['lotus', 'orchid', 'pampas', 'basket', 'bo', 'cotton']).
     Mã hoa, lá, phụ kiện xem ở TY; bình, hộp ở CT; giấy ở PT; ruy băng ở RT. */
  const HIDE = new Set([]);
  const CUST = /[?&]khach\b/.test(location.search);
  const sells = k => !CUST || !HIDE.has(k);
  const CNAME = {
    '#d6334a': 'đỏ', '#f4a3b5': 'hồng', '#fff4ec': 'trắng kem', '#f5c542': 'vàng', '#f08a5d': 'cam đào', '#8e1f3a': 'đỏ đô', '#fff1ea': 'trắng hồng', '#e05a7a': 'hồng đậm',
    '#f7cfa6': 'cam đào nhạt', '#ffffff': 'trắng', '#b48ad6': 'tím', '#f3b9cf': 'hồng nhạt', '#fffaf0': 'trắng ngà', '#c9e4b4': 'xanh cốm', '#e8475b': 'đỏ', '#f6b1c3': 'hồng',
    '#f9d34c': 'vàng', '#9c6ad6': 'tím', '#e14b6a': 'đỏ hồng', '#f6b6c8': 'hồng nhạt', '#fbf3ea': 'trắng kem', '#e8a33d': 'cam', '#f06a3c': 'cam', '#f9c623': 'vàng',
    '#ee5f88': 'hồng sen', '#d33a3a': 'đỏ', '#f8c52a': 'vàng', '#f4a6bf': 'hồng', '#f7c873': 'vàng cam', '#f7f2f6': 'trắng', '#d64f9a': 'tím hồng', '#f3b6d4': 'hồng phấn',
    '#f6e27a': 'vàng chanh', '#b77ad8': 'tím', '#f39ab4': 'hồng', '#7fa7e0': 'xanh dương', '#c39be0': 'tím nhạt', '#f0a9c7': 'hồng', '#e9f0f2': 'trắng xanh', '#f6d34a': 'vàng',
    '#f7f1e3': 'trắng kem', '#e98fb0': 'hồng', '#9fd07a': 'xanh cốm', '#fffdf8': 'trắng', '#f6c6d4': 'hồng', '#cfe0f7': 'xanh nhạt', '#9b6fd0': 'tím', '#7b5cc9': 'tím',
    '#f0e9f7': 'trắng tím', '#f5d76e': 'vàng', '#efe3cf': 'kem', '#e8c8b8': 'hồng be', '#cfc2b0': 'xám be',
    '#f2b8c6': 'hồng pastel', '#c9b6e4': 'tím pastel', '#a9d6e5': 'xanh pastel', '#fbe3b0': 'vàng pastel', '#f7f2ee': 'trắng sữa', '#e9a0a8': 'hồng đào', '#b8d8c0': 'xanh mint', '#c8324a': 'đỏ',
    '#dfe8ea': 'trắng xám', '#f3e3d3': 'be', '#2f4858': 'xanh than', '#c96f5a': 'đất nung', '#8fae9e': 'xanh rêu', '#f4f1ec': 'trắng ngà', '#3f6f8f': 'xanh lam', '#e9dcc9': 'be',
    '#2b2b2b': 'đen', '#c8995c': 'mây tự nhiên', '#e2c9a0': 'mây sáng', '#8a6a45': 'nâu', '#1f1f1f': 'đen', '#f3c9d3': 'hồng', '#b5475f': 'đỏ đô',
    '#f6d3dc': 'hồng phấn', '#fbeee6': 'kem', '#cfe3f0': 'xanh nhạt', '#e5dcf3': 'tím nhạt', '#f4e3b5': 'vàng kem', '#2f2f2f': 'đen', '#d2b08a': 'nâu kraft', '#b98e62': 'nâu đậm',
    '#e8d3b5': 'kraft sáng', '#c9b28a': 'bố tự nhiên', '#e8dcc4': 'bố sáng', '#1f2a44': 'xanh navy', '#d9ecd2': 'xanh mint', '#fffaf3': 'trắng kem',
    '#f2c46d': 'vàng đồng', '#2e6b4f': 'xanh lá', '#b58a55': 'nâu', '#d9c19a': 'be', '#c8955f': 'nâu', '#f3e6d8': 'kem', '#f4b6c8': 'hồng', '#fbf6ee': 'trắng', '#f6dde4': 'hồng',
    '#ffe680': 'vàng ấm', '#fff4d6': 'trắng ấm', '#ffc2d1': 'hồng',
  };
  const cname = c => CNAME[c] || '';
  const UNIT = { f: 'bông', p: 'nhánh', l: 'cành', a: '' };
  /* danh sách cần chuẩn bị để làm đúng mẫu: gộp theo loại + màu */
  function recipe(S) {
    const g = new Map();
    for (const it of S.items) { const key = it.k + '|' + (TY[it.k].cat === 'l' ? '' : it.c); const e = g.get(key) || { k: it.k, c: it.c, n: 0 }; e.n++; g.set(key, e); }
    const line = e => { const T = TY[e.k], cn = T.cat === 'l' ? '' : cname(e.c), nm = T.n.replace(/^./, c => c.toLowerCase()) + (cn ? ' ' + cn : '');
      return T.cat === 'a' ? `${T.n}${cn ? ' ' + cn : ''} × ${e.n}` : `${e.n} ${UNIT[T.cat]} ${nm}`; };
    const by = cat => [...g.values()].filter(e => TY[e.k].cat === cat).sort((a, b) => b.n - a.n).map(line);
    const out = [];
    const f = by('f'), p = by('p'), l = by('l'), a = by('a');
    if (f.length) out.push(['Hoa chính', f]);
    if (p.length || l.length) out.push(['Lá, hoa phụ', l.concat(p)]);
    if (a.length) out.push(['Phụ kiện', a]);
    const loai = S.wax ? 'Hoa sáp' : 'Hoa tươi';
    if (S.m === 'vase') {
      const C = CT[S.cont.k], cn = cname(S.cont.c);
      out.push(['Bình, hộp', [`${C.n}${cn ? ' màu ' + cn : ''}`, `${loai}${S.shape !== 'free' ? ', dáng ' + SHAPES[S.shape].replace(/^./, c => c.toLowerCase()) : ''}`]]);
    } else {
      const W = S.wrap, cols = layerColors(W).map(cname).filter(Boolean);
      const wr = [`${PT[W.pk].n} ${W.layers} lớp${cols.length ? ': ' + [...new Set(cols)].join(', ') : ''}`, `Kiểu gói ${W.style === 'non' ? 'hình nón' : 'hai cánh'}`,
        `${RT[W.rk].n}${cname(W.rc) ? ' ' + cname(W.rc) : ''}, ${BT[W.bow].toLowerCase()}`, loai];
      if (W.card.trim()) wr.push(`Thiệp: "${W.card.trim()}"`);
      out.push(['Gói', wr]);
    }
    return out;
  }
  const FLOWERS = ['rose', 'peony', 'lisi', 'tulip', 'carn', 'gerb', 'sun', 'lily', 'orchid', 'lotus', 'hydr', 'chrys', 'ranun', 'dahlia', 'calla', 'anthu'];
  const GREENS = ['fern', 'euca', 'lemon', 'pothos', 'monst', 'baby', 'daisy', 'aster', 'statice', 'pampas', 'tana', 'laven', 'dao', 'mai'];
  const CT = {
    low: { n: 'Bình gốm thấp', a: F.cLow, cs: ['#dfe8ea', '#f3e3d3', '#2f4858', '#c96f5a', '#8fae9e', '#f4f1ec'] },
    tall: { n: 'Bình cao', a: F.cTall, cs: ['#3f6f8f', '#e9dcc9', '#2b2b2b', '#c96f5a', '#f4f1ec'] },
    glass: { n: 'Bình thủy tinh', a: F.cGlass, cs: [] },
    basket: { n: 'Giỏ mây', a: F.cBasket, cs: ['#c8995c', '#e2c9a0', '#8a6a45'] },
    sq: { n: 'Hộp vuông', a: F.cBoxSq, cs: ['#1f1f1f', '#f3c9d3', '#ffffff', '#b5475f', '#2f4858', '#e9dcc9'] },
    round: { n: 'Hộp tròn', a: F.cBoxRound, cs: ['#f3c9d3', '#1f1f1f', '#ffffff', '#b5475f', '#2f4858', '#e9dcc9'] },
    heart: { n: 'Hộp tim', a: F.cBoxHeart, cs: ['#b5475f', '#f3c9d3', '#1f1f1f', '#ffffff'] },
  };
  const PT = {
    han: { n: 'Giấy Hàn', cs: ['#f6d3dc', '#fbeee6', '#cfe3f0', '#e5dcf3', '#f4e3b5', '#ffffff', '#b5475f', '#2f2f2f'] },
    kraft: { n: 'Giấy kraft', cs: ['#d2b08a', '#b98e62', '#e8d3b5'] },
    kinh: { n: 'Bóng kính', cs: ['#ffffff', '#f6c6d4', '#cfe0f7', '#f4e3b5'] },
    luoi: { n: 'Lưới', cs: ['#f4a3b5', '#ffffff', '#c9b6e4', '#2f2f2f'] },
    hoatiet: { n: 'Họa tiết', cs: ['#f6d3dc', '#fbeee6', '#d9ecd2', '#1f2a44'] },
    bo: { n: 'Vải bố', cs: ['#c9b28a', '#e8dcc4', '#8a6a45'] },
    bao: { n: 'Giấy báo', cs: ['#f2efe6', '#e9e4d6', '#f6ead8'] },
    nhu: { n: 'Giấy nhũ', cs: ['#f2c46d', '#d9d9e0', '#e8b4b8', '#c8324a'] },
    ombre: { n: 'Giấy chuyển màu', cs: ['#f4a3b5', '#c9b6e4', '#a9d6e5', '#f7c873', '#e8475b'] },
  };
  const RIB_CS = ['#c8324a', '#f4a3b5', '#ffffff', '#f2c46d', '#2f2f2f', '#7b5cc9', '#2e6b4f'];
  const RT = { satin: { n: 'Satin', cs: RIB_CS }, voan: { n: 'Voan', cs: RIB_CS }, day: { n: 'Dây đay', cs: ['#b58a55', '#d9c19a', '#8a6a45'] }, cotton: { n: 'Cotton', cs: RIB_CS }, nhung: { n: 'Nhung', cs: ['#8e1f3a', '#c8324a', '#2e6b4f', '#1f2a44', '#2f2f2f'] }, ren: { n: 'Ren', cs: ['#ffffff', '#fbeee6', '#f4a3b5'] }, kim: { n: 'Kim tuyến', cs: ['#f2c46d', '#d9d9e0', '#c8324a', '#f4a3b5'] } };
  const BT = { buom: 'Nơ bướm', vong: 'Nhiều vòng', hoa: 'Nơ hoa', duoi: 'Đuôi dài', that: 'Thắt dây', none: 'Không nơ' };
  const STEPS = ['Xếp hoa', 'Lá, hoa phụ', 'Cắt gốc', 'Giấy gói', 'Thắt nơ'];
  const TIPS = {
    hoa: 'Bông to, màu đậm đặt thấp và gần tâm; nụ, bông nhỏ đặt cao và ra ngoài.',
    la: 'Lá làm khung và che miệng bình; hoa phụ lấp chỗ trống, không che mặt hoa chính.',
    binh: 'Phần hoa cao khoảng 1,5 đến 2 lần bình. Hộp hoa: hoa phủ kín miệng hộp.',
    w1: 'Hoa chính ở giữa, xoay bó theo một chiều để cành chéo nhau tại điểm buộc.',
    w2: 'Xen lá và hoa phụ quanh viền để tạo khung, không che mặt hoa chính.',
    w3: 'Cắt gốc chéo 45°. Phần dưới điểm buộc dài khoảng 1/3 đến 1/2 phần hoa phía trên.',
    w4: 'Giấy Hàn thường gói 2 đến 3 lớp so le; lớp trong nhạt, lớp ngoài đậm hơn.',
    w5: 'Buộc nơ đúng điểm buộc để che dây thun; thiệp cài phía trước.',
  };
  /* Mẹo riêng khi làm hoa sáp: thay cho TIPS ở cùng khoá */
  const TIPS_WAX = {
    hoa: 'Hoa sáp: cành có lõi kẽm, uốn nhẹ để chỉnh hướng bông. Bông to đặt thấp gần tâm, nụ nhỏ đặt cao và ra ngoài.',
    la: 'Hoa sáp: dùng lá giả hoặc lá khô (bạch đàn khô, cỏ lau) để bền lâu như hoa; hoa phụ lấp chỗ trống.',
    binh: 'Hoa sáp: cắm vào xốp khô, không cần nước. Hộp hoa: phủ kín miệng hộp, chỗ hở lấp bằng baby hoặc rêu khô.',
    w1: 'Hoa sáp: uốn nhẹ cành kẽm cho bông hướng ra ngoài; vẫn xoay bó một chiều để cành chéo nhau tại điểm buộc.',
    w2: 'Hoa sáp: dùng lá giả hoặc lá khô để bó giữ được lâu; xen quanh viền, không che mặt hoa chính.',
    w3: 'Hoa sáp: không cần cắt chéo hay giữ ẩm gốc. Cắt bằng kìm cho bằng, quấn băng keo giấy đầu kẽm cho khỏi xước tay.',
    w4: 'Hoa sáp giữ được nhiều tháng nên chọn giấy dày, ít nhăn, màu nhạt hợp tông pastel; gói trước nhiều ngày cũng được.',
    w5: 'Hoa sáp: buộc chặt tay vì bó để lâu; có thể thêm đèn LED, ngọc trai hoặc bướm cho bó quà.',
  };
  const tipOf = (S, k) => (S.wax && TIPS_WAX[k]) || TIPS[k];

  /* ---------- Tác phẩm ---------- */
  const blank = m => ({ v: 1, m, wax: false, shape: 'free', harm: 'free', items: [], cont: { k: 'low', c: '#dfe8ea' }, step: 1,
    wrap: { cut: 90, pk: 'han', pc: '#f6d3dc', pc2: '#fbeee6', layers: 2, style: 'canh', rk: 'satin', rc: '#c8324a', bow: 'buom', card: '' } });
  function norm(s, m) {
    const b = blank(m); if (!s || typeof s !== 'object') return b;
    const o = Object.assign(b, s, { m }); o.wrap = Object.assign(blank(m).wrap, s.wrap || {});
    o.cont = CT[(s.cont || {}).k] ? s.cont : b.cont;
    o.items = (Array.isArray(s.items) ? s.items : []).filter(it => it && TY[it.k]);
    o.step = clamp(+o.step || 1, 1, 5); if (!SHAPES[o.shape]) o.shape = 'free'; if (!HARM[o.harm]) o.harm = 'free';
    return o;
  }
  const mk = (k, c, x, y, s = 1, f = 0, b = 0) => ({ k, c, x, y, s, f, b });
  function sample(m) {
    const S = blank(m); let id = 1; const put = a => (S.items = a.map(it => Object.assign(it, { id: id++ })), S);
    if (m === 'vase') return compose('vase', { cont: ['low', '#2f4858'], main: [['sun', '', 3], ['lily', '#ffffff', 2], ['tulip', '#f9d34c', 2]],
      fill: [['lisi', '#ffffff', 2], ['statice', '#7b5cc9', 3]], leaf: [['euca', 2], ['lemon', 2]] });
    Object.assign(S.wrap, { cut: 110, pc: '#f6d3dc', pc2: '#fffaf3', card: 'Chúc em luôn vui', step: 5 }); S.step = 5;
    return put([
      mk('euca', '', -122, -96), mk('euca', '', 124, -92, 1, 1), mk('baby', '#fffdf8', -98, -150), mk('baby', '#fffdf8', 100, -146), mk('baby', '#fffdf8', 0, -176),
      mk('tulip', '#fff4ec', 0, -212, .85), mk('rose', '#d6334a', -36, -150), mk('rose', '#d6334a', 38, -152), mk('rose', '#fff4ec', -72, -94), mk('rose', '#fff4ec', 74, -98),
      mk('rose', '#d6334a', 0, -100), mk('carn', '#e14b6a', -88, -42, .85), mk('carn', '#f6b6c8', 0, -50, .85), mk('carn', '#e14b6a', 90, -44, .85),
    ]);
  }

  /* ---------- Mẫu gợi ý theo dịp: dựng từ danh sách hoa, xếp vào các chỗ định sẵn ---------- */
  const SLOTS = [[0, .95], [-.38, .78], [.38, .78], [0, .6], [-.72, .5], [.72, .5], [-.36, .38], [.36, .38], [0, .2], [-.9, .22], [.9, .22], [-.6, .12], [.6, .12]];
  const FSLOTS = [[-.95, .68], [.95, .66], [0, 1.12], [-.55, 1], [.55, .98], [-1.05, .36], [1.05, .38]];
  const LSLOTS = [[-1.35, .05], [1.35, .08], [-.85, .85], [.85, .86], [-1.2, .45], [1.2, .47]];
  /* o: { cont:[k,c], main:[[k,c,số bông,cỡ]], fill:[[k,c,số]], leaf:[[k,số]], acc:[[k,c,x,y,cỡ]], wrap:{...}, shape, harm, wax } */
  function compose(m, o) {
    const S = blank(m); let id = 1;
    if (o.cont) S.cont = { k: o.cont[0], c: o.cont[1] || CT[o.cont[0]].cs[0] || '' };
    Object.assign(S, { shape: o.shape || 'free', harm: o.harm || 'free', wax: !!o.wax });
    if (m === 'wrap') { Object.assign(S.wrap, o.wrap || {}); S.step = 5; }
    const C = contGeom(S), box = m === 'vase' && C.box;
    const u = Math.max(C.H, 2 * C.w), Hh = Math.min(u * 1.3, C.my + 250), W = Math.min(Hh * .5, 130);
    const at = ([sx, sy]) => m === 'wrap' ? [sx * 92, WB.y - 70 - sy * 150]
      : box ? [sx * C.w * .85, C.my - 8 - sy * 40] : [sx * W, C.my - 10 - sy * Hh];
    const put = (k, c, xy, s = 1, f = 0) => { const [x, y] = at(xy); S.items.push(Object.assign(mk(k, c, r1(x), r1(y), s, f), { id: id++ })); };
    const run = (list, slots) => { let i = 0; for (const [k, c, n, s] of list || []) for (let j = 0; j < n && i < slots.length; j++, i++) put(k, c, slots[i], s || 1, slots[i][0] > 0 ? 1 : 0); };
    if (!box) { let i = 0; for (const [k, n] of o.leaf || []) for (let j = 0; j < n && i < LSLOTS.length; j++, i++) put(k, '', LSLOTS[i], 1, LSLOTS[i][0] > 0 ? 1 : 0); }
    run(o.fill, box ? FSLOTS.slice(0, 2).concat([[-.5, .9], [.5, .9]]) : FSLOTS);
    run(o.main, SLOTS);
    for (const [k, c, x, y, s] of o.acc || []) { const [px, py] = at([x, y]); S.items.push(Object.assign(mk(k, c, r1(px), r1(py), s || 1), { id: id++ })); }
    return S;
  }
  const PRESETS = [
    { n: 'Giáng sinh an lành', d: 'Giáng sinh 24/12', m: 'wrap', main: [['rose', '#d6334a', 5], ['rose', '#fff4ec', 2]], fill: [['baby', '#fffdf8', 3]], leaf: [['fern', 2], ['euca', 2]],
      wrap: { pk: 'kraft', pc: '#b98e62', pc2: '#e8d3b5', layers: 2, rk: 'satin', rc: '#2e6b4f', bow: 'buom', card: 'Giáng sinh an lành', cut: 100 }, acc: [['lights', '#ffe680', 0, .55, .9]] },
    { n: 'Chào năm mới', d: 'Năm mới 1/1', m: 'wrap', main: [['rose', '#f5c542', 3], ['lisi', '#fffaf0', 2], ['rose', '#fff4ec', 2]], fill: [['baby', '#fffdf8', 3]], leaf: [['euca', 2]],
      wrap: { pk: 'han', pc: '#2f2f2f', pc2: '#f4e3b5', layers: 2, rk: 'satin', rc: '#f2c46d', bow: 'vong', card: 'Chúc mừng năm mới', cut: 100 } },
    { n: 'Tết sum vầy', d: 'Tết Nguyên đán', m: 'wrap', main: [['chrys', '#f6d34a', 3], ['gerb', '#d33a3a', 2], ['sun', '', 2]], fill: [['statice', '#f5d76e', 2]], leaf: [['lemon', 2]],
      wrap: { pk: 'han', pc: '#b5475f', pc2: '#f4e3b5', layers: 2, rk: 'satin', rc: '#f2c46d', bow: 'buom', card: 'An khang thịnh vượng', cut: 100 } },
    { n: 'Valentine ngọt ngào', d: 'Valentine 14/2', m: 'wrap', main: [['rose', '#d6334a', 5], ['rose', '#f4a3b5', 4]], fill: [['baby', '#f6c6d4', 3]], leaf: [['euca', 2]],
      wrap: { pk: 'han', pc: '#f6d3dc', pc2: '#ffffff', layers: 2, rk: 'satin', rc: '#c8324a', bow: 'vong', card: 'Gửi người thương', cut: 100 }, acc: [['choco', '', 1.1, .9, .8]] },
    { n: 'Sinh nhật rực rỡ', d: 'Sinh nhật', m: 'wrap', main: [['gerb', '#f9c623', 1], ['rose', '#f4a3b5', 2], ['gerb', '#f06a3c', 2], ['rose', '#f08a5d', 2]], fill: [['baby', '#fffdf8', 3]], leaf: [['euca', 2]],
      wrap: { pk: 'han', pc: '#f4e3b5', pc2: '#fbeee6', layers: 2, rk: 'satin', rc: '#f2c46d', bow: 'buom', card: 'Chúc mừng sinh nhật', cut: 100 } },
    { n: '9 hồng đỏ', d: 'Tình yêu', m: 'wrap', main: [['rose', '#d6334a', 9]], fill: [['baby', '#fffdf8', 3]], leaf: [['euca', 2]],
      wrap: { pk: 'han', pc: '#2f2f2f', pc2: '#ffffff', layers: 2, rk: 'satin', rc: '#c8324a', bow: 'vong', card: 'Yêu em', cut: 110 } },
    { n: 'Hướng dương mộc', d: 'Tốt nghiệp', m: 'wrap', main: [['sun', '', 3]], fill: [['daisy', '#ffffff', 3], ['pampas', '#efe3cf', 2]], leaf: [['lemon', 2]],
      wrap: { pk: 'kraft', pc: '#d2b08a', pc2: '#e8d3b5', layers: 1, rk: 'day', rc: '#b58a55', bow: 'that', card: 'Chúc mừng tốt nghiệp', cut: 100 } },
    { n: 'Tulip pastel', d: '20/10, 8/3', m: 'wrap', main: [['tulip', '#f6b1c3', 3], ['tulip', '#ffffff', 2], ['tulip', '#f6b1c3', 2]], fill: [['baby', '#f6c6d4', 2]], leaf: [['euca', 2]], harm: 'pastel',
      wrap: { pk: 'han', pc: '#e5dcf3', pc2: '#fbeee6', layers: 2, rk: 'voan', rc: '#f4a3b5', bow: 'buom', card: 'Chúc mừng ngày Phụ nữ', cut: 100 } },
    { n: 'Hộp tim hoa sáp', d: 'Quà tặng', m: 'vase', wax: true, cont: ['heart', '#b5475f'], main: [['rose', '#f2b8c6', 3], ['rose', '#f7f2ee', 2], ['rose', '#e9a0a8', 2]], fill: [['baby', '#fffdf8', 2]],
      acc: [['teddy', '#f3e6d8', -1.25, .1, .7]] },
    { n: 'Hộp vuông hoa sáp', d: 'Kỷ niệm', m: 'vase', wax: true, cont: ['sq', '#ffffff'], main: [['rose', '#c9b6e4', 3], ['rose', '#f2b8c6', 2], ['carn', '#f7f2ee', 2]], fill: [['baby', '#fffdf8', 2]],
      acc: [['pearl', '#fbf6ee', 1.05, .55, .8]] },
    { n: 'Hộp tròn hoa sáp', d: 'Tặng bạn', m: 'vase', wax: true, cont: ['round', '#1f1f1f'], main: [['rose', '#fbe3b0', 3], ['rose', '#f7f2ee', 2], ['peony', '#f2b8c6', 2]], fill: [['baby', '#fffdf8', 2]] },
    { n: 'Bó hoa sáp pastel', d: 'Quà lưu niệm', m: 'wrap', wax: true, main: [['rose', '#f2b8c6', 3], ['rose', '#a9d6e5', 2], ['tulip', '#c9b6e4', 2]], fill: [['baby', '#fffdf8', 3]], leaf: [['euca', 2]], harm: 'pastel',
      wrap: { pk: 'han', pc: '#cfe3f0', pc2: '#ffffff', layers: 2, rk: 'voan', rc: '#ffffff', bow: 'buom', card: 'Mãi bên nhau', cut: 100 }, acc: [['butter', '#c9b6e4', .8, 1.15, .8]] },
    { n: 'Bó sáp hồng đỏ', d: 'Kỷ niệm yêu', m: 'wrap', wax: true, main: [['rose', '#c8324a', 7], ['rose', '#f2b8c6', 2]], fill: [['baby', '#fffdf8', 3]], leaf: [['euca', 2]],
      wrap: { pk: 'han', pc: '#2f2f2f', pc2: '#f6d3dc', layers: 2, rk: 'satin', rc: '#c8324a', bow: 'vong', card: 'Mãi yêu em', cut: 100 }, acc: [['teddy', '#f3e6d8', -1.05, .4, .7]] },
    { n: 'Bó sáp tím mộng mơ', d: 'Tặng bạn gái', m: 'wrap', wax: true, main: [['tulip', '#c9b6e4', 3], ['rose', '#f7f2ee', 2], ['rose', '#c9b6e4', 2]], fill: [['baby', '#fffdf8', 3]], leaf: [['euca', 2]], harm: 'pastel',
      wrap: { pk: 'luoi', pc: '#c9b6e4', pc2: '#ffffff', layers: 2, rk: 'voan', rc: '#7b5cc9', bow: 'buom', card: 'Gửi bạn thương', cut: 100 } },
    { n: 'Bó sáp tốt nghiệp', d: 'Tốt nghiệp', m: 'wrap', wax: true, main: [['rose', '#fbe3b0', 3], ['rose', '#a9d6e5', 2], ['carn', '#f7f2ee', 2]], fill: [['baby', '#fffdf8', 2], ['pampas', '#efe3cf', 2]], leaf: [['euca', 2]],
      wrap: { pk: 'kraft', pc: '#e8d3b5', pc2: '#d2b08a', layers: 2, rk: 'day', rc: '#b58a55', bow: 'that', card: 'Chúc mừng tốt nghiệp', cut: 100 }, acc: [['teddy', '#f3e6d8', 1.05, .4, .7]] },
    { n: 'Bó sáp tặng mẹ', d: 'Tặng mẹ', m: 'wrap', wax: true, main: [['carn', '#e9a0a8', 3], ['rose', '#f2b8c6', 2], ['rose', '#f7f2ee', 2]], fill: [['baby', '#fffdf8', 3]], leaf: [['euca', 2]], harm: 'pastel',
      wrap: { pk: 'han', pc: '#fbeee6', pc2: '#ffffff', layers: 2, rk: 'satin', rc: '#f4a3b5', bow: 'buom', card: 'Con yêu mẹ', cut: 100 } },
    { n: 'Cẩm chướng tặng mẹ', d: 'Tặng mẹ', m: 'vase', cont: ['low', '#f3e3d3'], main: [['carn', '#e14b6a', 3], ['carn', '#f6b6c8', 4], ['carn', '#fbf3ea', 2]], fill: [['baby', '#fffdf8', 3]], leaf: [['euca', 2]] },
    { n: 'Khai trương hồng phát', d: 'Khai trương', m: 'vase', cont: ['tall', '#e9dcc9'], main: [['gerb', '#d33a3a', 3], ['lily', '#f7c873', 2], ['rose', '#d6334a', 4]], fill: [['statice', '#f5d76e', 2]], leaf: [['fern', 2], ['euca', 2]] },
    { n: 'Bình trắng tưởng niệm', d: 'Chia buồn', m: 'vase', harm: 'tong', cont: ['tall', '#f4f1ec'], main: [['lily', '#ffffff', 3], ['chrys', '#f7f1e3', 4], ['lisi', '#ffffff', 2]], fill: [['daisy', '#ffffff', 2]], leaf: [['fern', 2]] },
    { n: 'Tulip để bàn', d: 'Trang trí nhà', m: 'vase', cont: ['glass', ''], main: [['tulip', '#e8475b', 2], ['tulip', '#f9d34c', 3]], leaf: [['lemon', 2]] },
    { n: 'Giỏ mây đồng nội', d: 'Mộc mạc', m: 'vase', cont: ['basket', '#c8995c'], main: [['hydr', '#c39be0', 1], ['lisi', '#ffffff', 2], ['daisy', '#ffffff', 2], ['peony', '#f7cfa6', 2]], fill: [['aster', '#9b6fd0', 3], ['pampas', '#efe3cf', 2]], leaf: [['euca', 2]] },
  ].map((p, i) => Object.assign(p, { id: 'p' + i }));
  const presetOf = p => compose(p.m, p);
  const presetOk = p => { const St = presetOf(p); return St.items.every(it => sells(it.k)) && (p.m === 'wrap' ? sells(St.wrap.pk) && sells(St.wrap.rk) : sells(St.cont.k)); };

  /* ---------- Vẽ ---------- */
  const GDEFS = `<defs><filter id="fs" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.1" flood-color="#4a2014" flood-opacity=".22"/></filter>
    <radialGradient id="waxg" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
  const stageCache = new Map();
  const art = (cache, key, fn) => { if (!cache) return fn(); let v = cache.get(key); if (v == null) { v = fn(); if (cache.size > 300) cache.clear(); cache.set(key, v); } return v; };
  const contGeom = S => { const C = CT[S.cont.k].a(S.cont.c); return Object.assign(C, { my: GROUND - C.foot }); };

  function geom(S, it, C) {
    const T = TY[it.k]; let mo, st;
    if (T.cat === 'a') return { ang: 0, stem: '' };
    if (S.m === 'vase') { mo = { x: clamp(it.x * .28, -C.w * .72, C.w * .72), y: C.my }; st = { x: mo.x * .35, y: C.my + Math.min(C.H * .85, 110) }; }
    else { mo = { x: it.x * .04, y: WB.y }; st = { x: -it.x * .16, y: WB.y + S.wrap.cut }; }
    if (T.spray) {
      const base = S.m === 'vase' ? mo : { x: mo.x + (it.x - mo.x) * .28, y: mo.y + (it.y - mo.y) * .28 };
      const len = Math.max(30, Math.hypot(it.x - base.x, it.y - base.y));
      return { base, len, ang: Math.atan2(it.x - base.x, base.y - it.y) * 180 / Math.PI, stem: `M${r1(st.x)},${r1(st.y)} L${r1(mo.x)},${r1(mo.y)} L${r1(base.x)},${r1(base.y)}` };
    }
    const d = Math.hypot(it.x - mo.x, it.y - mo.y) || 1;
    let ux = mo.x - st.x, uy = mo.y - st.y; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    const px = -(it.y - mo.y) / d, py = (it.x - mo.x) / d, b = it.b || 0;
    const cx = mo.x + ux * d * .45 + px * b * d * .4, cy = mo.y + uy * d * .45 + py * b * d * .4;
    const ang = Math.atan2(it.x - cx, cy - it.y) * 180 / Math.PI;
    return { ang, stem: `M${r1(st.x)},${r1(st.y)} L${r1(mo.x)},${r1(mo.y)} Q${r1(cx)},${r1(cy)} ${r1(it.x)},${r1(it.y)}` };
  }

  function bbox(S) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0;
    for (const it of S.items) { const T = TY[it.k], r = T.spray ? 10 : T.r * (it.s || 1), cy = (T.cy || 0) * (it.s || 1); n++;
      x0 = Math.min(x0, it.x - r); x1 = Math.max(x1, it.x + r); y0 = Math.min(y0, it.y + cy - r); y1 = Math.max(y1, it.y + cy + r * .5); }
    return n ? { x0, x1, y0, y1 } : { x0: -70, x1: 70, y0: WB.y - 170, y1: WB.y - 60 };
  }

  function layerColors(W) { return W.layers >= 3 ? [W.pc, F.mix(W.pc, W.pc2, .5), W.pc2] : W.layers === 2 ? [W.pc, W.pc2] : [W.pc]; }
  function paperParts(S) {
    const W = S.wrap, bb = bbox(S), nw = 16, Pb = WB.y + 36;
    const L = Math.min(bb.x0 - 18, -70), R = Math.max(bb.x1 + 18, 70), T = Math.min(bb.y0 - 14, WB.y - 130);
    /* mép trên giấy trước nằm dưới mặt các bông (lá dạng cành không tính): giấy chỉ ôm phần cành */
    let low = -1e9; for (const it of S.items) { const Ty = TY[it.k]; if (!Ty.spray && Ty.cat !== 'a') low = Math.max(low, it.y + ((Ty.cy || 0) + Ty.r * .55) * (it.s || 1)); }
    const FY = clamp(low > -1e9 ? low : bb.y1, T + 70, WB.y - 58), cols = layerColors(W), n = cols.length;
    let back = '', front = '', defs = '';
    const paint = c => { const p = F.paper(W.pk, c); defs += p.defs; return `fill="${p.f}" fill-opacity="${p.op}" stroke="${p.st}" stroke-width="1" stroke-linejoin="round"`; };
    const gloss = W.pk === 'kinh';
    cols.forEach((c, i) => {                                // lớp ngoài cùng vẽ trước, to hơn
      const e = (n - 1 - i) * 13, a = paint(c);
      if (W.style === 'non') back += `<path d="M${-nw},${Pb} L${L - e},${T + 46} Q${(L + R) / 2},${T - 54 - e} ${R + e},${T + 46} L${nw},${Pb}Z" ${a}/>`;
      else {
        back += `<path d="M${-nw},${Pb} L${r1(L * .45 - e)},${T + 46 - e} Q0,${T + 14 - e} ${r1(R * .45 + e)},${T + 46 - e} L${nw},${Pb}Z" ${a}/>`;
        const wing = (X, sg) => `<path d="M${sg * -(nw - 2)},${Pb} L${r1(X - sg * e)},${FY - 24} C${r1(X - sg * (e + 12))},${T + 34} ${r1(X * .62 - sg * e)},${T - 8 - e} ${r1(X * .12)},${T + 6 - e} L${sg * 6},${Pb}Z" ${a}/>`;
        back += wing(L, 1) + wing(R, -1);
      }
      if (gloss) back += `<path d="M${r1(L * .5)},${T + 40} Q${r1(L * .3)},${(T + FY) / 2} ${-nw / 2},${Pb - 10}" stroke="#fff" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round"/>`;
    });
    cols.slice().reverse().forEach((c, j) => {              // lớp trong nhô lên trên lớp ngoài ở mặt trước
      const o = (n - 1 - j) * 8, a = paint(c);
      if (W.style === 'non') front += `<path d="M${L + 4},${FY + 18 - o} L${R},${FY - 14 - o} L${nw},${Pb} L${-nw},${Pb}Z" ${a}/><path d="M${R},${FY - 14 - o} L${-nw + 4},${Pb}" stroke="#000" stroke-opacity=".12" stroke-width="1.2" fill="none"/>`;
      else front += `<path d="M${L + 10},${FY - o} Q${r1(L * .45)},${FY + 20 - o} 0,${FY + 30 - o} Q${r1(R * .45)},${FY + 20 - o} ${R - 10},${FY - o} L${nw},${Pb} L${-nw},${Pb}Z" ${a}/>` +
        (j === n - 1 ? `<path d="M${L + 10},${FY} L${-nw + 3},${Pb}M${r1(L * .45)},${FY + 20} L${-5},${Pb}M${r1(R * .45)},${FY + 20} L5,${Pb}M${R - 10},${FY} L${nw - 3},${Pb}" stroke="#000" stroke-opacity=".1" stroke-width="1.1" fill="none"/>` : '');
    });
    if (gloss) front += `<path d="M${r1(R * .5)},${FY + 8} Q${r1(R * .3)},${FY + 40} ${nw / 2},${Pb - 6}" stroke="#fff" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>`;
    return { back: `<defs>${defs}</defs>` + back, front, nw };
  }

  function scene(S, o = {}) {
    const cache = o.cache || null, list = S.items, isV = S.m === 'vase';
    const C = isV ? contGeom(S) : null;
    let s = `<rect x="-1200" y="-1200" width="2400" height="2400" fill="#f7ede6"/>`;
    if (isV) s += `<rect x="-1200" y="${GROUND}" width="2400" height="1200" fill="#ead8cc"/><path d="M-1200,${GROUND} H1200" stroke="#dcc5b6" stroke-width="1.5"/><ellipse cx="0" cy="${GROUND + 2}" rx="${C.w * .95}" ry="5" fill="#000" opacity=".12"/>`;
    else s += `<ellipse cx="0" cy="-60" rx="190" ry="230" fill="#fff" opacity=".35"/>`;
    const G = list.map(it => geom(S, it, C));
    let stems = '', heads = '', acc = '';
    list.forEach((it, i) => {
      const T = TY[it.k], g = G[i], sc = it.s || 1;
      if (T.cat === 'a') { acc += `<g data-id="${it.id}" transform="translate(${r1(it.x)},${r1(it.y)}) scale(${sc})"><g${it.f ? ' transform="scale(-1,1)"' : ''}>${art(cache, it.k + it.c, () => T.a(it.c))}</g><circle cy="${T.cy || 0}" r="${T.r}" fill="#000" fill-opacity="0"/></g>`; return; }
      stems += `<path d="${g.stem}" stroke="${T.cat === 'l' ? '#4d7a3a' : '#5a8a44'}" stroke-width="${T.cat === 'f' ? 2.4 : 1.8}" fill="none" stroke-linecap="round"/>`;
      if (T.spray) {
        const L = Math.round(g.len / 4) * 4;
        heads += `<g data-id="${it.id}" transform="translate(${r1(g.base.x)},${r1(g.base.y)}) rotate(${r1(g.ang)})"><g transform="scale(${it.f ? -sc : sc},${L / g.len > 0 ? r1(g.len / L * 100) / 100 : 1})">${art(cache, it.k + L, () => T.a(L))}</g><path d="M0,0 L0,${r1(-g.len)}" stroke="#000" stroke-opacity="0" stroke-width="22"/></g>`;
      } else {
        const rot = g.ang * (T.tilt != null ? T.tilt : .3), wx = S.wax && T.cat !== 'l';
        heads += `<g data-id="${it.id}" transform="translate(${r1(it.x)},${r1(it.y)}) rotate(${r1(rot)}) scale(${sc})"><g${it.f ? ' transform="scale(-1,1)"' : ''}>${art(cache, it.k + it.c, () => T.a(it.c))}</g>` +
          (wx ? `<circle cy="${T.cy || 0}" r="${T.r * .95}" fill="url(#waxg)" style="mix-blend-mode:screen"/>` : '') + `<circle cy="${T.cy || 0}" r="${T.r}" fill="#000" fill-opacity="0"/></g>`;
      }
    });
    if (isV) {
      s += `<defs><clipPath id="stc"><rect x="-1200" y="-1200" width="2400" height="${1200 + C.my + C.clip}"/></clipPath></defs>`;
      const P = o.guides && shapePoly(S);
      if (P) s += `<path d="M${P.map(p => r1(p[0]) + ',' + r1(p[1])).join(' L')}Z" fill="#b5475f" fill-opacity=".06" stroke="#b5475f" stroke-width="1.6" stroke-dasharray="8 6" stroke-linejoin="round" opacity=".75" pointer-events="none"/>`;
      s += `<g transform="translate(0,${C.my})">${C.back}${C.body}</g><g clip-path="url(#stc)">${stems}</g><g transform="translate(0,${C.my})">${C.lip}</g><g filter="url(#fs)">${heads}</g><g filter="url(#fs)">${acc}</g>`;
    } else {
      const st = S.step, P = st >= 4 ? paperParts(S) : null;
      if (P) s += `<g pointer-events="none">${P.back}</g>`;
      s += stems;
      if (o.guides && st <= 3) {
        s += `<circle cx="${WB.x}" cy="${WB.y}" r="7" fill="none" stroke="#b5475f" stroke-width="1.4" stroke-dasharray="3 3"/><text x="${WB.x + 12}" y="${WB.y + 4}" font-family="Nunito,sans-serif" font-size="11" font-weight="800" fill="#b5475f">điểm buộc</text>`;
        if (st === 3) { const y = WB.y + S.wrap.cut; s += `<path d="M-60,${y} H60" stroke="#b5475f" stroke-width="1.4" stroke-dasharray="5 4"/><text x="66" y="${y + 5}" font-family="Nunito,sans-serif" font-size="12" font-weight="800" fill="#b5475f">✂ cắt gốc</text>`; }
      }
      s += `<g filter="url(#fs)">${heads}</g>`;
      if (P) s += `<g filter="url(#fs)" pointer-events="none"${o.xray ? ' opacity=".28"' : ''}>${P.front}</g>`;
      s += `<g filter="url(#fs)">${acc}</g>`;
      if (st >= 5) {
        const W = S.wrap, p = F.ribbon(W.rk, W.rc);
        s += `<g transform="translate(0,${WB.y + 16})" filter="url(#fs)">${F.band(p, P.nw + 7)}${F.bow(W.bow, p)}${W.card.trim() ? F.card(W.card) : ''}</g>`;
      }
    }
    if (o.sel != null) {
      const i = list.findIndex(it => it.id === o.sel);
      if (i >= 0) { const it = list[i], T = TY[it.k], g = G[i];
        const hl = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="none" stroke="#fff" stroke-width="3.5" opacity=".9"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="none" stroke="#b5475f" stroke-width="1.8" stroke-dasharray="6 4"/>`;
        s += T.spray ? `<path d="M${r1(g.base.x)},${r1(g.base.y)} L${it.x},${it.y}" stroke="#b5475f" stroke-width="1.2" stroke-dasharray="4 4"/>` + hl(it.x, it.y, 10)
          : hl(it.x, it.y + (T.cy || 0) * (it.s || 1), T.r * (it.s || 1) + 6); }
    }
    return s;
  }
  const fullSvg = (S, o = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${o.vb || '-200 -330 400 520'}" width="${o.w || 400}" height="${o.h || 520}" shape-rendering="geometricPrecision">${GDEFS}${scene(S, o)}</svg>`;
  const svgUrl = (S, o) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fullSvg(S, o));
  /* khung hình vừa khít tác phẩm (bỏ nền, mặt bàn), giữ tỉ lệ 400:440, để các hình xem trước đồng cỡ */
  let fitBox = null;
  function fitVb(S, pad = .07) {
    if (!fitBox) { fitBox = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); fitBox.setAttribute('aria-hidden', 'true');
      fitBox.style.cssText = 'position:absolute;left:-9999px;top:0;width:400px;height:440px;visibility:hidden'; document.body.appendChild(fitBox); }
    const body = scene(S).replace(/<rect x="-1200"[^>]*\/>/g, '').replace(/<path d="M-1200,[^>]*\/>/g, '').replace(/<ellipse cx="0" cy="-60" rx="190"[^>]*\/>/, '');
    fitBox.innerHTML = GDEFS + `<g>${body}</g>`;
    let b; try { b = fitBox.lastChild.getBBox(); } catch (e) { b = null; }
    if (!b || !b.width || !b.height) return VB[S.m];
    const A = 400 / 440; let w = b.width * (1 + 2 * pad), h = b.height * (1 + 2 * pad);
    if (w / h > A) h = w / A; else w = h * A;
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    return [cx - w / 2, cy - h / 2, w, h].map(v => Math.round(v)).join(' ');
  }

  /* ---------- Dáng cắm: khung mẫu và chấm độ khớp ---------- */
  const pip = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  function shapePoly(S) {
    if (S.m !== 'vase' || !S.shape || S.shape === 'free') return null;
    const C = contGeom(S), my = C.my, u = Math.max(C.H, 2 * C.w), H = C.box ? u * .62 : Math.min(u * 1.7, my + 300);
    const arc = (W, Hh, a0, a1) => { const p = []; for (let a = a0; a <= a1; a += 10) { const t = a * Math.PI / 180; p.push([-Math.cos(t) * W, my - Math.sin(t) * Hh]); } return p; };
    const W = Math.min(H * .85, 190);
    switch (S.shape) {
      case 'tron': return arc(C.box ? C.w * 1.25 : Math.min(H * .78, 190), H, 0, 180);
      case 'tamgiac': { const w = Math.min(H * .62, 190); return [[-w, my + 6], [0, my - H], [w, my + 6]]; }
      case 'L': return [[-W * .55, my + 6], [-W * .55, my - H], [-W * .12, my - H], [-W * .12, my - H * .3], [W, my - H * .3], [W, my + 6]];
      case 'lech': return [[-W * .65, my + 6], [-W * .5, my - H], [-W * .08, my - H * .55], [W * .5, my - H * .2], [W, my + 6]];
      case 'ngang': return arc(Math.min(u * 1.25, 192), C.box ? u * .45 : u * .7, -12, 192);
    }
    return null;
  }
  function shapeScore(S) {
    const P = shapePoly(S); if (!P) return null;
    const its = S.items.filter(it => TY[it.k].cat !== 'a'); if (!its.length) return { v: 0, inside: 0, fill: 0 };
    const my = contGeom(S).my, inside = its.filter(it => pip(it.x, it.y, P)).length / its.length;
    const blobs = [];
    for (const it of its) { const T = TY[it.k];
      if (T.spray) blobs.push([it.x, it.y, 14], [it.x / 2, (it.y + my) / 2, 12]);
      else blobs.push([it.x, it.y + (T.cy || 0) * (it.s || 1), T.r * (it.s || 1)]); }
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]); let tot = 0, hit = 0;
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 12) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 12) {
      if (!pip(x, y, P)) continue; tot++; if (blobs.some(([bx, by, r]) => (x - bx) ** 2 + (y - by) ** 2 <= r * r)) hit++; }
    const fill = tot ? hit / tot : 0;
    return { v: Math.round(100 * (.4 * inside + .6 * fill)), inside, fill };
  }

  /* ---------- Phối màu ---------- */
  const hsl = c => { if (!c || c[0] !== '#') return null; const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, sa = 0;
    if (d) { sa = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
    return [h, sa, l]; };
  const neutral = c => { const v = hsl(c); return !v || v[1] < .2 || v[2] > .93 || v[2] < .12; };
  const hd = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  const colored = S => S.items.filter(it => (TY[it.k].cat === 'f' || TY[it.k].cat === 'p') && it.c);
  const isPastel = c => { const v = hsl(c); return !v || v[2] >= .72; };
  function fits(S, c, exceptId) {
    if (!S.harm || S.harm === 'free' || !c) return true;
    if (S.harm === 'pastel') return isPastel(c);
    if (S.harm === 'tong') { if (neutral(c)) return true; const o = colored(S).find(it => it.id !== exceptId && !neutral(it.c)); return !o || hd(hsl(o.c)[0], hsl(c)[0]) <= 40; }
    return true;
  }
  function harmChip(S) {
    const h = S.harm; if (!h || h === 'free') return null;
    const cs = colored(S).map(it => it.c); if (cs.length < 2) return null;
    if (h === 'pastel') { const dark = cs.filter(c => !isPastel(c)).length; return dark ? [0, `Pastel: còn ${dark} màu đậm`] : [1, 'Đúng tông pastel']; }
    const hs = cs.filter(c => !neutral(c)).map(c => hsl(c)[0]); let mx = 0;
    for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) mx = Math.max(mx, hd(hs[i], hs[j]));
    if (h === 'tong') return mx <= 60 ? [1, 'Cùng tông màu'] : [0, 'Có màu lệch tông'];
    return mx >= 120 ? [1, 'Có màu tương phản'] : [0, 'Thêm một màu đối lập'];
  }

  /* ---------- Bài tập ---------- */
  const cnt = (S, k) => S.items.filter(it => it.k === k).length;
  const ncat = (S, c) => S.items.filter(it => TY[it.k].cat === c).length;
  const odd = n => n % 2 === 1;
  const vaseRatio = S => { const C = contGeom(S); return (C.my - bbox(S).y0) / Math.max(C.H, 2 * C.w); };
  const boxCover = S => { const C = contGeom(S);
    const iv = S.items.filter(it => !TY[it.k].spray && TY[it.k].cat !== 'a' && it.y < C.my + 20 && it.y > C.my - 70).map(it => { const r = TY[it.k].r * (it.s || 1); return [it.x - r, it.x + r]; }).sort((a, b) => a[0] - b[0]);
    let cov = 0, end = -C.w; for (const [a, b] of iv) { const A = Math.max(a, end), B = Math.min(b, C.w); if (B > A) { cov += B - A; end = B; } }
    return cov / (2 * C.w); };
  const cutRatio = S => S.wrap.cut / Math.max(1, WB.y - bbox(S).y0);
  const shapeOk = (S, v) => (shapeScore(S) || { v: 0 }).v >= v;
  const TASKS = [
    { id: 't1', m: 'vase', n: 'Bình tròn 5 hoa hồng', d: 'Bình gốm thấp, dáng tròn: đúng 5 hoa hồng, ít nhất 2 cành lá và có hoa phụ.', set: { cont: { k: 'low', c: '#dfe8ea' }, shape: 'tron' },
      req: [['Đúng 5 hoa hồng', S => cnt(S, 'rose') === 5], ['Ít nhất 2 cành lá', S => ncat(S, 'l') >= 2], ['Có hoa phụ', S => ncat(S, 'p') >= 1], ['Khớp dáng tròn từ 70%', S => shapeOk(S, 70)], ['Cao 1,5–2 lần bình', S => { const q = vaseRatio(S); return q >= 1.4 && q <= 2.2; }]] },
    { id: 't2', m: 'vase', n: 'Bình cao dáng tam giác', d: 'Bình cao, dáng tam giác: số hoa chính lẻ, từ 5 bông, có lá và hoa phụ.', set: { cont: { k: 'tall', c: '#3f6f8f' }, shape: 'tamgiac' },
      req: [['Hoa chính lẻ, từ 5 bông', S => { const n = ncat(S, 'f'); return n >= 5 && odd(n); }], ['Có lá', S => ncat(S, 'l') >= 1], ['Có hoa phụ', S => ncat(S, 'p') >= 1], ['Khớp dáng tam giác từ 70%', S => shapeOk(S, 70)]] },
    { id: 't3', m: 'vase', n: 'Hộp tim hoa sáp', d: 'Hộp tim, hoa sáp: ít nhất 7 bông, phủ kín miệng hộp, có hoa phụ.', set: { cont: { k: 'heart', c: '#b5475f' }, wax: true },
      req: [['Dùng hoa sáp', S => S.wax], ['Dùng hộp', S => !!contGeom(S).box], ['Ít nhất 7 bông', S => ncat(S, 'f') >= 7], ['Phủ kín miệng hộp', S => boxCover(S) >= .85], ['Có hoa phụ', S => ncat(S, 'p') >= 1]] },
    { id: 't4', m: 'vase', n: 'Bình thủy tinh chữ L', d: 'Bình thủy tinh, dáng chữ L: số hoa chính lẻ, ít nhất 2 cành lá.', set: { cont: { k: 'glass', c: '' }, shape: 'L' },
      req: [['Hoa chính lẻ, từ 3 bông', S => { const n = ncat(S, 'f'); return n >= 3 && odd(n); }], ['Ít nhất 2 cành lá', S => ncat(S, 'l') >= 2], ['Khớp dáng chữ L từ 65%', S => shapeOk(S, 65)]] },
    { id: 't5', m: 'wrap', n: 'Bó 7 hồng giấy Hàn', d: '7 hoa hồng, có baby, giấy Hàn từ 2 lớp, gốc dài vừa, thắt nơ.',
      req: [['Đúng 7 hoa hồng', S => cnt(S, 'rose') === 7], ['Có baby', S => cnt(S, 'baby') >= 1], ['Giấy Hàn từ 2 lớp', S => S.step >= 4 && S.wrap.pk === 'han' && S.wrap.layers >= 2], ['Gốc dài vừa', S => S.step >= 3 && cutRatio(S) >= .3 && cutRatio(S) <= .62], ['Đã thắt nơ', S => S.step >= 5 && S.wrap.bow !== 'none']] },
    { id: 't6', m: 'wrap', n: 'Bó hướng dương mộc mạc', d: '3 hoặc 5 hướng dương, ít nhất 2 cành lá, giấy kraft, buộc dây đay.',
      req: [['3 hoặc 5 hướng dương', S => [3, 5].includes(cnt(S, 'sun'))], ['Ít nhất 2 cành lá', S => ncat(S, 'l') >= 2], ['Giấy kraft', S => S.step >= 4 && S.wrap.pk === 'kraft'], ['Buộc dây đay', S => S.step >= 5 && S.wrap.rk === 'day']] },
    { id: 't7', m: 'wrap', n: 'Bó pastel nhẹ nhàng', d: 'Phối màu pastel: từ 5 bông, tất cả màu nhạt, giấy màu nhạt, có thiệp.', set: { harm: 'pastel' },
      req: [['Từ 5 bông chính', S => ncat(S, 'f') >= 5], ['Toàn màu pastel', S => colored(S).length >= 2 && colored(S).every(it => isPastel(it.c))], ['Giấy màu nhạt', S => S.step >= 4 && F.lum(S.wrap.pc) > 200], ['Có thiệp', S => S.step >= 5 && !!S.wrap.card.trim()]] },
  ];
  const taskOf = S => S && S.task && TASKS.find(t => t.id === S.task);
  const DONE = 'fa:done';
  const doneGet = () => { try { return JSON.parse(localStorage.getItem(DONE)) || []; } catch (e) { return []; } };

  /* ---------- Gợi ý ---------- */
  const num = v => v.toFixed(1).replace('.', ',');
  function feedback(S) {
    const out = [], ok = t => out.push([1, t]), warn = t => out.push([0, t]);
    const tk = taskOf(S); if (tk) { tk.req.forEach(([t, f]) => out.push([f(S) ? 1 : 0, 'Đề: ' + t, 1])); const sc = shapeScore(S); if (sc && S.items.length) out.push([sc.v >= 70 ? 1 : 0, `Dáng ${SHAPES[S.shape].replace(/^./, c => c.toLowerCase())} đang khớp ${sc.v}%`]); return out; }   // đang làm bài: chỉ hiện yêu cầu của đề
    const main = S.items.filter(it => TY[it.k].cat === 'f'), n = main.length;
    if (!S.items.length) return out;
    if (n && n < 12) n % 2 ? ok(`${n} bông chính, số lẻ`) : warn(`${n} bông chính: thử ${n - 1} hoặc ${n + 1}`);
    const bb = bbox(S);
    if (S.m === 'vase') {
      const C = contGeom(S);
      if (C.box) {
        boxCover(S) >= .85 ? ok('Hoa phủ kín miệng hộp') : warn('Thêm hoa cho kín miệng hộp');
      } else {
        const q = (C.my - bb.y0) / Math.max(C.H, 2 * C.w);
        q < 1.35 ? warn(`Tỉ lệ ${num(q)}×: hơi thấp, nên 1,5–2×`) : q > 2.25 ? warn(`Tỉ lệ ${num(q)}×: hơi cao, nên 1,5–2×`) : ok(`Tỉ lệ ${num(q)}× so với bình`);
      }
    } else if (S.step >= 3) {
      const q = S.wrap.cut / Math.max(1, WB.y - bb.y0);
      if (S.items.some(it => !TY[it.k].spray && TY[it.k].cat !== 'a' && it.y > WB.y - 62)) warn('Có bông quá thấp, sát điểm buộc');
      q < .3 ? warn('Gốc hơi ngắn, khó cầm') : q > .62 ? warn('Gốc hơi dài, cắt bớt') : ok('Gốc dài vừa');
    }
    const sc = shapeScore(S);
    if (sc) { const nm = SHAPES[S.shape].replace(/^./, c => c.toLowerCase());
      sc.v >= 75 ? ok(`Dáng ${nm}: khớp ${sc.v}%`) : warn(sc.inside < .8 ? `Dáng ${nm}: ${sc.v}%, có cành ra ngoài khung` : `Dáng ${nm}: ${sc.v}%, còn chỗ trống trong khung`); }
    const hc = harmChip(S); if (hc) out.push(hc);
    if (S.items.length >= 3) {
      let sw = 0, sx = 0; for (const it of S.items) { const T = TY[it.k]; if (T.cat === 'a') continue; const w = (T.cat === 'f' ? 1 : T.cat === 'p' ? .6 : .45) * (it.s || 1) ** 2 * ((T.r || 24) / 30) ** 2; sw += w; sx += w * it.x; }
      const cx = sx / sw, half = Math.max(40, (bb.x1 - bb.x0) / 2);
      Math.abs(cx) / half < .14 ? ok('Cân đối hai bên') : warn(cx < 0 ? 'Đang lệch sang trái' : 'Đang lệch sang phải');
    }
    return out;
  }

  /* ---------- Lưu nháp ---------- */
  const KEY = m => 'fa:' + m;
  const load = m => { try { const d = JSON.parse(localStorage.getItem(KEY(m))); return d && d.s ? { t: d.t, s: norm(d.s, m) } : null; } catch (e) { return null; } };
  let saveT = 0;
  const saveNow = () => { clearTimeout(saveT); saveT = 0; if (!S) return; try { localStorage.setItem(KEY(S.m), JSON.stringify({ t: Date.now(), s: S })); } catch (e) {} };
  const save = () => { clearTimeout(saveT); saveT = setTimeout(saveNow, 300); };
  addEventListener('pagehide', () => saveT && saveNow());

  /* ---------- Trạng thái bàn làm ---------- */
  let S = null, sel = null, xray = false, tab = 'hoa', undo = [], redo = [], drag = null, live = null, raf = 0;
  const lastC = {};
  const snap = () => JSON.stringify(S);
  function pushUndo(prev) { if (prev === snap()) return; undo.push(prev); if (undo.length > 80) undo.shift(); redo = []; save(); }
  function commit(fn) { const p = snap(); fn(); pushUndo(p); drawAll(); }
  const byId = id => S.items.find(it => it.id === id);
  /* đổi hoa tươi <-> hoa sáp: đưa màu mỗi bông về màu gần nhất trong bảng màu mới (sáp thì làm nhạt trước để ra tông pastel) */
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const near = (c, cs) => { const a = rgb(c); let best = cs[0], bd = 1e9;
    for (const x of cs) { const b = rgb(x), d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; if (d < bd) { bd = d; best = x; } } return best; };
  function recolor(St) {
    for (const it of St.items) { const T = TY[it.k]; if (!(T.cat === 'f' || T.cat === 'p') || !(T.cs.length > 1) || !/^#[0-9a-f]{6}$/i.test(it.c || '')) continue;
      if (St.wax) { it.fc = it.c; it.c = near(F.mix(it.c, '#ffffff', .4), WAX); }
      else { const back = it.fc && near(F.mix(it.fc, '#ffffff', .4), WAX) === it.c;  // chưa đổi màu từ lúc sang sáp thì trả lại đúng màu cũ
        it.c = back ? it.fc : near(it.c, T.cs); delete it.fc; } }
  }
  const pal = k => { const T = TY[k]; return S.wax && (T.cat === 'f' || T.cat === 'p') && T.cs.length > 1 ? WAX : T.cs || []; };
  const sv = $('#sv');

  function draw() { raf = 0; sv.innerHTML = GDEFS + scene(S, { sel, cache: stageCache, guides: !CUST, xray }); }
  const drawSoon = () => { if (!raf) raf = requestAnimationFrame(draw); };
  function drawChips() {
    const fb = feedback(S); $('#chips').innerHTML = fb.map(([g, t, task]) => `<span class="${g ? '' : 'w'}${task ? ' tk' : ''}">${g ? '✓ ' : ''}${t}</span>`).join('');
    const tk = taskOf(S);
    if (tk && fb.filter(c => c[2]).every(c => c[0])) { const d = doneGet();
      if (!d.includes(tk.id)) { d.push(tk.id); try { localStorage.setItem(DONE, JSON.stringify(d)); } catch (e) {} toast(`🎉 Đạt hết yêu cầu bài "${tk.n}"`); window.stat?.('hoa/dat-bai'); } }
  }
  function drawEmpty() {
    const e = $('#empty'), none = !S.items.length;
    e.hidden = !none;
    if (none) e.textContent = S.m === 'wrap' && S.step > 2 ? 'Quay lại bước 1 để thêm hoa' : 'Chạm vào hoa trong khay để thêm vào, rồi kéo đến chỗ muốn đặt';
  }
  function drawBar() {
    const tk = taskOf(S);
    $('#ttl').textContent = (tk ? '📝 ' + tk.n : S.m === 'vase' ? 'Cắm hoa' : 'Gói hoa') + (S.m === 'wrap' ? ` · ${S.step}/5 ${STEPS[S.step - 1]}` : '');
    $('#undo').disabled = !undo.length; $('#redo').disabled = !redo.length;
    const mb = $('#mat'); mb.hidden = !S.items.length; mb.textContent = `🧾 Nguyên liệu (${S.items.length})`;
    const xb = $('#xray'); xb.hidden = !(S.m === 'wrap' && S.step >= 4); xb.classList.toggle('on', xray); xb.setAttribute('aria-pressed', xray);
    document.querySelectorAll('#kind button').forEach(b => b.classList.toggle('on', +b.dataset.k === (S.wax ? 1 : 0)));
  }
  function drawAll() { if (sel != null && !byId(sel)) sel = null; draw(); drawChips(); drawEmpty(); drawBar(); drawSteps(); drawSel(); drawTray(); }

  /* ---------- Ảnh nhỏ trong khay ---------- */
  const mini = (inner, vb = '-44 -44 88 88') => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
  /* bảng nguyên liệu: hình từng loại, số lượng, màu; phần bình/giấy lấy từ recipe() */
  const iconOf = (k, c) => { const T = TY[k]; if (T.spray) return mini(`<g transform="translate(0,38)">${T.a(72)}</g>`, '-40 -40 80 80');
    return mini(`<g transform="translate(0,${-(T.cy || 0)})">${T.a(c || (T.cs || [])[0] || '')}</g>`, k === 'lights' ? '-84 -44 168 88' : undefined); };
  function matHtml(St) {
    const g = new Map();
    for (const it of St.items) { const T = TY[it.k], key = it.k + '|' + (T.cat === 'l' ? '' : it.c), e = g.get(key) || { k: it.k, c: it.c, n: 0 }; e.n++; g.set(key, e); }
    const all = [...g.values()], sum = cat => all.filter(e => TY[e.k].cat === cat).reduce((t, e) => t + e.n, 0);
    const rows = cats => all.filter(e => cats.includes(TY[e.k].cat)).sort((a, b) => b.n - a.n).map(e => { const T = TY[e.k], cn = T.cat === 'l' ? '' : cname(e.c);
      return `<li>${iconOf(e.k, e.c)}<b>${e.n}</b><span>${T.cat === 'a' ? '' : UNIT[T.cat] + ' '}${T.n.toLowerCase()}${cn ? `<small><i style="background:${e.c}"></i>${cn}</small>` : ''}</span></li>`; }).join('');
    const tot = [sum('f') && `${sum('f')} bông hoa chính`, sum('p') && `${sum('p')} nhánh hoa phụ`, sum('l') && `${sum('l')} cành lá`, sum('a') && `${sum('a')} phụ kiện`].filter(Boolean).join(' · ');
    const sec = (h, cats) => { const r = rows(cats); return r ? `<h4>${h}</h4><ul class="mat">${r}</ul>` : ''; };
    const rest = recipe(St).filter(([h]) => h === 'Bình, hộp' || h === 'Gói');
    return `<p class="mtot">${tot || 'Chưa có hoa nào'}</p>${sec('Hoa chính', ['f'])}${sec('Lá, hoa phụ', ['l', 'p'])}${sec('Phụ kiện', ['a'])}` +
      rest.map(([h, xs]) => `<h4>${h}</h4><ul class="mlist">${xs.map(x => `<li>${escH(x)}</li>`).join('')}</ul>`).join('');
  }
  function showMat() { openSheet(`<h3>🧾 Nguyên liệu</h3>${matHtml(S)}`); }
  const miniType = k => { const T = TY[k]; if (T.spray) return mini(`<g transform="translate(0,38)">${T.a(72)}</g>`, '-40 -40 80 80');
    return mini(`<g transform="translate(0,${-(T.cy || 0)})">${T.a(pickColor(k))}</g>`, k === 'lights' ? '-84 -44 168 88' : undefined); };
  function pickColor(k) { const cs = pal(k); if (!cs.length) return '';
    const ok = cs.filter(c => fits(S, c)); const pool = ok.length ? ok : cs;
    return pool.includes(lastC[k]) ? lastC[k] : pool[0]; }
  const miniCont = (k, c) => { const C = CT[k].a(c || CT[k].cs[0]), top = k === 'basket' ? 88 : 14;
    return mini(`<g transform="translate(0,${r1(-(C.foot - top) / 2)})">${C.back}${C.body}${C.lip}</g>`, `${-C.w - 10} ${-(Math.max(C.foot, 90) + top) / 2 - 6} ${2 * C.w + 20} ${Math.max(C.foot, 90) + top + 12}`); };
  const dots = (cs, cur, attr) => `<span class="dots">${cs.map(c => `<button type="button" ${attr}="${c}" style="background:${c}" class="${c === cur ? 'on' : ''}" aria-label="Màu ${c}"></button>`).join('')}</span>`;

  function drawTabs() {
    const t = $('#tabs');
    /* gói hoa: bước 1 chỉ có hoa; bước 2 có lá, hoa phụ và phụ kiện */
    if (S.m === 'wrap') tab = S.step === 1 ? 'hoa' : tab === 'pk' ? 'pk' : 'la';
    const list = S.m === 'vase' ? [['hoa', 'Hoa'], ['la', 'Lá, hoa phụ'], ['pk', 'Phụ kiện'], ['binh', 'Bình, dáng']] : S.step === 2 ? [['la', 'Lá, hoa phụ'], ['pk', 'Phụ kiện']] : [];
    t.hidden = !list.length;
    t.innerHTML = list.map(([k, n]) => `<button type="button" data-tab="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('');
  }
  function drawTray() {
    drawTabs();
    const p = $('#pane'), W = S.wrap, st = S.m === 'wrap' ? S.step : 0;
    $('#nav').hidden = S.m !== 'wrap';
    if (S.m === 'wrap') { $('#prev').disabled = st <= 1; $('#next').textContent = st >= 5 ? '🖼️ Lưu ảnh' : 'Bước tiếp ›'; }
    let tip = '', h = '';
    if (st >= 3) {
      tip = tipOf(S, 'w' + st);
      if (st === 3) h = `<div class="row"><b>Độ dài gốc</b><input type="range" id="cut" min="30" max="150" step="2" value="${W.cut}" aria-label="Độ dài gốc dưới điểm buộc"></div><p class="note">Kéo để cắt ngắn hoặc để dài phần cành dưới điểm buộc. Bông nào cao quá hay thấp quá thì quay lại bước 1 kéo lại.</p>`;
      if (st === 4) h = `<div class="grid">${Object.entries(PT).filter(([k]) => sells(k) || k === W.pk).map(([k, P]) => { const pp = F.paper(k, k === W.pk ? W.pc : P.cs[0]);
          return `<button type="button" class="it ${k === W.pk ? 'on' : ''}" data-paper="${k}">${mini(`<defs>${pp.defs}</defs><path d="M-30,-30 L30,-30 L14,34 L-14,34Z" fill="${pp.f}" fill-opacity="${pp.op}" stroke="${pp.st}"/>`, '-40 -40 80 80')}${P.n}</button>`; }).join('')}</div>
        <div class="row"><b>Màu ngoài</b>${dots(PT[W.pk].cs, W.pc, 'data-pc')}</div>
        ${W.layers > 1 ? `<div class="row"><b>Màu trong</b>${dots(PT[W.pk].cs, W.pc2, 'data-pc2')}</div>` : ''}
        <div class="row"><b>Số lớp</b><span class="seg">${[1, 2, 3].map(n => `<button type="button" data-layers="${n}" class="${W.layers === n ? 'on' : ''}">${n} lớp</button>`).join('')}</span></div>
        <div class="row"><b>Kiểu gói</b><span class="seg"><button type="button" data-style="canh" class="${W.style === 'canh' ? 'on' : ''}">Hai cánh</button><button type="button" data-style="non" class="${W.style === 'non' ? 'on' : ''}">Hình nón</button></span></div>`;
      if (st === 5) h = `<div class="grid">${Object.entries(RT).filter(([k]) => sells(k) || k === W.rk).map(([k, R]) => { const rp = F.ribbon(k, k === W.rk ? W.rc : R.cs[0]);
          return `<button type="button" class="it ${k === W.rk ? 'on' : ''}" data-rib="${k}">${mini(`<g transform="translate(0,-12)">${F.band(rp, 22)}${F.bow('buom', rp)}</g>`)}${R.n}</button>`; }).join('')}</div>
        <div class="row"><b>Màu</b>${dots(RT[W.rk].cs, W.rc, 'data-rc')}</div>
        <div class="row"><b>Kiểu nơ</b><span class="seg">${Object.entries(BT).map(([k, n]) => `<button type="button" data-bow="${k}" class="${W.bow === k ? 'on' : ''}">${n}</button>`).join('')}</span></div>
        <div class="row cardrow"><b>Thiệp</b><textarea id="card" rows="3" maxlength="80" placeholder="Lời chúc ngắn, để trống nếu không cần. Xuống dòng được.">${W.card.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</textarea></div>`;
    } else if (tab === 'binh' && S.m === 'vase') {
      tip = TIPS.binh;
      h = `<div class="grid">${Object.entries(CT).filter(([k]) => sells(k)).map(([k, C]) => `<button type="button" class="it ${k === S.cont.k ? 'on' : ''}" data-cont="${k}">${miniCont(k, k === S.cont.k ? S.cont.c : '')}${C.n}</button>`).join('')}</div>` +
        (CT[S.cont.k].cs.length ? `<div class="row"><b>Màu</b>${dots(CT[S.cont.k].cs, S.cont.c, 'data-cc')}</div>` : '') +
        (CUST ? '' : `<div class="row"><b>Dáng cắm</b><span class="seg">${Object.entries(SHAPES).map(([k, n]) => `<button type="button" data-shape="${k}" class="${S.shape === k ? 'on' : ''}">${n}</button>`).join('')}</span></div>
        <p class="note">Chọn một dáng để hiện khung mờ trên bàn; xếp hoa lấp đầy khung, gợi ý bên dưới sẽ chấm độ khớp.</p>`);
    } else {
      const keys = (tab === 'la' ? GREENS : tab === 'pk' ? ACC : FLOWERS).filter(sells);
      tip = tab === 'pk' ? 'Phụ kiện đặt sau cùng, không che mặt hoa chính. Gấu bông, socola hợp hộp hoa và bó quà.' : S.m === 'wrap' ? tipOf(S, 'w' + st) : tipOf(S, tab);
      h = (tab === 'hoa' && S.m === 'vase' ? `<div class="row" style="margin:0 2px 8px"><b>Phối màu</b><span class="seg">${Object.entries(HARM).map(([k, n]) => `<button type="button" data-harm="${k}" class="${S.harm === k ? 'on' : ''}">${n}</button>`).join('')}</span></div>` : '') +
        `<div class="grid">${keys.map(k => `<button type="button" class="it" data-add="${k}" aria-label="Thêm ${TY[k].n}">${miniType(k)}${TY[k].n}</button>`).join('')}</div>`;
    }
    const tk = taskOf(S); if (tk) tip = '📝 Đề: ' + tk.d;
    $('#tip').textContent = tip;
    const keep = p.scrollTop; p.innerHTML = h; p.scrollTop = keep;
  }
  function drawSteps() {
    const el = $('#steps'); el.hidden = S.m !== 'wrap'; if (el.hidden) return;
    el.innerHTML = STEPS.map((n, i) => `<button type="button" data-step="${i + 1}" class="${S.step === i + 1 ? 'on' : S.step > i + 1 ? 'done' : ''}"><i>${S.step > i + 1 ? '✓' : i + 1}</i>${n}</button>`).join('');
  }
  function drawSel() {
    const el = $('#selbar'), it = sel != null && byId(sel);
    el.hidden = !it; if (!it) return;
    const T = TY[it.k], cs = pal(it.k);
    el.innerHTML = `<span class="nm">${T.name || T.n}</span>
      <button type="button" class="sb" data-op="small" aria-label="Nhỏ lại">−</button><button type="button" class="sb" data-op="big" aria-label="To lên">+</button>
      ${T.spray || T.cat === 'a' ? '' : `<label>Uốn <input type="range" id="bend" min="-1" max="1" step=".05" value="${it.b || 0}" aria-label="Uốn cành"></label>`}
      <button type="button" class="sb" data-op="front">⤒ Lên trước</button><button type="button" class="sb" data-op="back">⤓ Ra sau</button>
      <button type="button" class="sb" data-op="flip">⇋ Lật</button>
      ${cs.length > 1 ? dots(cs, it.c, 'data-ic').replace(/data-ic="(#[0-9a-f]{6})"/g, (m, c) => fits(S, c, it.id) ? m : m + ' style="opacity:.35"').replace(/" style="opacity:\.35" style="/g, '" style="opacity:.35;') : ''}
      ${INFO[it.k] ? '<button type="button" class="sb" data-op="info">ⓘ Thông tin</button>' : ''}
      <button type="button" class="sb" data-op="dup">⧉ Nhân đôi</button><button type="button" class="sb del" data-op="del">🗑 Xoá</button>`;
  }

  /* ---------- Thao tác ---------- */
  function add(k) {
    const T = TY[k], c = pickColor(k);
    const id = S.items.reduce((m, it) => Math.max(m, it.id), 0) + 1, R = Math.random;
    let x, y;
    if (S.m === 'vase') { const C = contGeom(S), side = R() < .5 ? -1 : 1;
      if (T.cat === 'l') { x = side * (C.w + 30 + R() * 60); y = C.my - 30 - R() * 90; }
      else if (T.cat === 'a') { x = (R() - .5) * 1.6 * C.w; y = C.my - 14 - R() * 50; }
      else if (C.box) { x = (R() - .5) * 1.7 * C.w; y = C.my - 8 - R() * 26; }
      else { x = (R() - .5) * 2 * (C.w + 50); y = C.my - 50 - R() * Math.max(110, C.H * 1.1); } }
    else { const side = R() < .5 ? -1 : 1;
      if (T.cat === 'l') { x = side * (60 + R() * 50); y = WB.y - 110 - R() * 80; }
      else if (T.cat === 'a') { x = (R() - .5) * 100; y = WB.y - 40 - R() * 60; }
      else { x = (R() - .5) * 130; y = WB.y - 80 - R() * 130; } }
    const it = { id, k, c, x: Math.round(x), y: Math.round(y), s: 1, f: T.cat === 'a' ? 0 : R() < .5 ? 1 : 0, b: 0 };
    commit(() => {
      if (T.cat === 'l') S.items.unshift(it);
      else if (T.cat === 'p') { let i = 0; while (i < S.items.length && TY[S.items[i].k].cat !== 'f') i++; S.items.splice(i, 0, it); }
      else S.items.push(it);
      sel = id;
    });
  }
  function op(name) {
    const it = byId(sel); if (!it) return;
    if (name === 'info') return showInfo(it.k);
    commit(() => {
      const i = S.items.indexOf(it);
      if (name === 'small') it.s = r1(Math.max(.5, (it.s || 1) - .1));
      if (name === 'big') it.s = r1(Math.min(1.6, (it.s || 1) + .1));
      if (name === 'flip') it.f = it.f ? 0 : 1;
      if (name === 'front') { S.items.splice(i, 1); S.items.push(it); }
      if (name === 'back') { S.items.splice(i, 1); S.items.unshift(it); }
      if (name === 'del') { S.items.splice(i, 1); sel = null; }
      if (name === 'dup') { const n = Object.assign({}, it, { id: S.items.reduce((m, q) => Math.max(m, q.id), 0) + 1, x: it.x + 26, y: it.y - 14 }); S.items.splice(i + 1, 0, n); sel = n.id; }
    });
  }
  const pt = e => { const p = sv.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(sv.getScreenCTM().inverse()); };
  function limits(it) {
    if (S.m === 'vase') { const C = contGeom(S); return [-195, 195, -322, C.my + (C.box ? 14 : 6)]; }
    return [-195, 195, -322, it && TY[it.k].cat === 'a' ? WB.y + 30 : WB.y - 24];
  }
  sv.addEventListener('pointerdown', e => {
    const g = e.target.closest('[data-id]');
    if (!g) { if (sel != null) { sel = null; draw(); drawSel(); } return; }
    const it = byId(+g.dataset.id); if (!it) return;
    const p = pt(e); e.preventDefault();
    drag = { it, dx: it.x - p.x, dy: it.y - p.y, prev: snap(), moved: false, cx: e.clientX, cy: e.clientY };
    try { sv.setPointerCapture(e.pointerId); } catch (err) {}
    if (sel !== it.id) { sel = it.id; draw(); drawSel(); }
  });
  sv.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < 4) return;
    drag.moved = true; const p = pt(e), [x0, x1, y0, y1] = limits(drag.it);
    drag.it.x = Math.round(clamp(p.x + drag.dx, x0, x1)); drag.it.y = Math.round(clamp(p.y + drag.dy, y0, y1));
    drawSoon();
  });
  const endDrag = () => { if (!drag) return; const d = drag; drag = null; if (d.moved) { pushUndo(d.prev); drawChips(); drawBar(); } };
  sv.addEventListener('pointerup', endDrag); sv.addEventListener('pointercancel', endDrag);

  /* thanh trượt: chụp trạng thái lúc bắt đầu kéo, xong mới ghi vào hoàn tác */
  function slide(e, apply) { if (!live) live = snap(); apply(+e.target.value); draw(); drawChips(); }
  function slideEnd() { if (live) { pushUndo(live); live = null; drawBar(); } }

  $('#selbar').addEventListener('click', e => {
    const b = e.target.closest('[data-op]'); if (b) return op(b.dataset.op);
    const d = e.target.closest('[data-ic]'); if (d) { const it = byId(sel); commit(() => { it.c = d.dataset.ic; lastC[it.k] = it.c; }); }
  });
  $('#selbar').addEventListener('input', e => { if (e.target.id === 'bend') slide(e, v => { byId(sel).b = v; }); });
  $('#selbar').addEventListener('change', e => { if (e.target.id === 'bend') slideEnd(); });

  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; drawTray(); } });
  $('#pane').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset, W = S.wrap;
    if (d.add) return add(d.add);
    if (d.cont) return commit(() => { S.cont = { k: d.cont, c: CT[d.cont].cs.includes(S.cont.c) ? S.cont.c : (CT[d.cont].cs[0] || '') }; refit(); });
    if (d.cc) return commit(() => { S.cont.c = d.cc; });
    if (d.shape) return commit(() => { S.shape = d.shape; });
    if (d.harm) { commit(() => { S.harm = d.harm; }); if (d.harm !== 'free') toast(`Phối màu ${HARM[d.harm].toLowerCase()}: khay chọn sẵn màu hợp`); return; }
    if (d.paper) return commit(() => { W.pk = d.paper; const cs = PT[d.paper].cs; if (!cs.includes(W.pc)) W.pc = cs[0]; if (!cs.includes(W.pc2)) W.pc2 = cs[1] || cs[0]; });
    if (d.pc) return commit(() => { W.pc = d.pc; });
    if (d.pc2) return commit(() => { W.pc2 = d.pc2; });
    if (d.layers) return commit(() => { W.layers = +d.layers; });
    if (d.style) return commit(() => { W.style = d.style; });
    if (d.rib) return commit(() => { W.rk = d.rib; const cs = RT[d.rib].cs; if (!cs.includes(W.rc)) W.rc = cs[0]; });
    if (d.rc) return commit(() => { W.rc = d.rc; });
    if (d.bow) return commit(() => { W.bow = d.bow; });
  });
  $('#pane').addEventListener('input', e => {
    if (e.target.id === 'cut') slide(e, v => { S.wrap.cut = v; });
    if (e.target.id === 'card') { if (!live) live = snap(); S.wrap.card = e.target.value; draw(); save(); }
  });
  $('#pane').addEventListener('change', e => { if (e.target.id === 'cut' || e.target.id === 'card') slideEnd(); });

  /* đổi sang hộp thấp: kéo những bông lơ lửng xuống gần miệng hộp */
  function refit() {
    const C = contGeom(S), [, , , yMax] = limits();
    for (const it of S.items) it.y = Math.min(it.y, yMax);
    if (C.box) for (const it of S.items) if (TY[it.k].cat !== 'l' && it.y < C.my - 90) it.y = Math.round(C.my - 30 - Math.random() * 40);
  }
  function goStep(n) { n = clamp(n, 1, 5); if (n === S.step) return; S.step = n; tab = n === 2 ? 'la' : 'hoa'; sel = null; save(); drawAll(); }
  $('#steps').addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (b) goStep(+b.dataset.step); });
  $('#prev').onclick = () => goStep(S.step - 1);
  $('#next').onclick = () => S.step >= 5 ? savePng() : goStep(S.step + 1);
  $('#mat').onclick = showMat;
  $('#kind').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; const w = b.dataset.k === '1'; if (w === S.wax) return;
    commit(() => { S.wax = w; recolor(S); }); toast(w ? 'Hoa sáp: đã chuyển màu sang tông pastel' : 'Hoa tươi: đã đổi về màu hoa thật'); });

  $('#order').onclick = () => orderForm();
  $('#xray').onclick = () => { xray = !xray; draw(); drawBar(); toast(xray ? 'Giấy trước đang mờ, kéo được bông phía sau' : 'Đã hiện lại giấy'); };
  $('#undo').onclick = () => { if (!undo.length) return; redo.push(snap()); S = JSON.parse(undo.pop()); save(); drawAll(); };
  $('#redo').onclick = () => { if (!redo.length) return; undo.push(snap()); S = JSON.parse(redo.pop()); save(); drawAll(); };
  addEventListener('keydown', e => {
    if (!S || $('#ed').hidden || /input|textarea/i.test(e.target.tagName)) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); (e.shiftKey ? $('#redo') : $('#undo')).click(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel != null) { e.preventDefault(); op('del'); }
    else if (e.key === 'Escape' && sel != null) { sel = null; draw(); drawSel(); }
  });

  const menu = $('#menu');
  $('#more').onclick = e => { e.stopPropagation(); menu.querySelector('[data-a="libnew"]').hidden = !S.lib; menu.hidden = !menu.hidden; };
  document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) menu.hidden = true; });
  menu.addEventListener('click', e => {
    const a = (e.target.closest('[data-a]') || {}).dataset; if (!a) return; menu.hidden = true;
    if (a.a === 'png') savePng();
    if (a.a === 'share') share(S);
    if (a.a === 'order') orderForm();
    if (a.a === 'lib') libSave(false);
    if (a.a === 'libnew') libSave(true);
    if (a.a === 'sample') { commit(() => { const keep = S; S = sample(S.m); S.lib = keep.lib; }); sel = null; drawAll(); toast('Đã dùng mẫu, bấm ↶ để quay lại bản cũ'); }
    if (a.a === 'clear') { commit(() => { const keep = S; S = blank(S.m); S.wax = keep.wax; S.task = keep.task; S.shape = keep.shape; S.harm = keep.harm; if (keep.m === 'vase') S.cont = keep.cont; }); sel = null; drawAll(); toast('Đã xoá, bấm ↶ nếu lỡ tay'); }
  });

  /* ---------- Thẻ thông tin ---------- */
  const sheet = $('#sheet');
  function openSheet(html) { $('#shb').innerHTML = html; sheet.hidden = false; $('#shx').focus(); }
  let askRes = null, askNo = false;
  const closeSheet = () => { sheet.hidden = true; if (askRes) { const r = askRes; askRes = null; r(askNo); } };
  /* hộp hỏi của trang, thay cho hộp thoại của trình duyệt.
     ask(câu hỏi) -> true/false; ask(câu hỏi, {input}) -> chữ đã nhập hoặc null; {copy} chỉ để chép rồi đóng */
  function ask(msg, o = {}) {
    if (askRes) { const r = askRes; askRes = null; r(askNo); }
    const hasIn = o.input != null;
    openSheet(`<form class="askf"><h3>${escH(msg)}</h3>${o.note ? `<p class="note">${escH(o.note)}</p>` : ''}${hasIn ? `<input class="askin" value="${escH(o.input)}" ${o.copy ? 'readonly' : 'maxlength="40"'} aria-label="${escH(msg)}">` : ''}
      <div class="acts">${o.copy ? '<button class="btn pri" type="submit">Đóng</button>' : `<button class="btn" type="button" data-ask-no>${o.no || 'Huỷ'}</button><button class="btn pri${o.danger ? ' dng' : ''}" type="submit">${o.ok || 'Đồng ý'}</button>`}</div></form>`);
    const f = $('#shb .askf'), inp = f.querySelector('.askin');
    askNo = hasIn ? null : false;
    if (inp) { inp.focus(); inp.select(); } else f.querySelector('[type=submit]').focus();
    return new Promise(res => {
      askRes = res;
      f.onsubmit = e => { e.preventDefault(); const r = askRes; askRes = null; closeSheet(); r && r(hasIn && !o.copy ? inp.value : true); };
      const no = f.querySelector('[data-ask-no]'); if (no) no.onclick = closeSheet;
    });
  }
  $('#shx').onclick = closeSheet;
  sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
  function showInfo(k) {
    const T = TY[k], I = INFO[k]; if (!I) return;
    const pic = T.spray ? mini(`<g transform="translate(0,38)">${T.a(72)}</g>`, '-40 -40 80 80') : mini(`<g transform="translate(0,${-(T.cy || 0)})">${T.a(pickColor(k))}</g>`);
    openSheet(`<h3>${pic}${T.n}</h3><dl><dt>Ý nghĩa</dt><dd>${I[0]}</dd><dt>Hợp dịp</dt><dd>${I[1]}</dd><dt>Mùa</dt><dd>${I[2]}</dd><dt>Cắm được</dt><dd>${I[3]}</dd><dt>Cách chăm</dt><dd>${I[4]}</dd>${S && S.wax && T.cat !== 'l' ? `<dt>Hoa sáp</dt><dd>${INFO_WAX}</dd>` : ''}</dl>`);
  }

  /* ---------- Bộ sưu tập (lưu trên máy) ---------- */
  const LIB = 'fa:lib';
  const libGet = () => { try { return JSON.parse(localStorage.getItem(LIB)) || []; } catch (e) { return []; } };
  const libPut = a => { try { localStorage.setItem(LIB, JSON.stringify(a)); return true; } catch (e) { toast('Bộ nhớ trình duyệt đầy, chưa lưu được'); return false; } };
  const clean = St => { const o = JSON.parse(JSON.stringify(St)); delete o.lib; delete o.task; return o; };
  async function libSave(asNew) {
    window.stat?.('hoa/luu-bo-suu-tap');
    const a = libGet(), ent = !asNew && S.lib && a.find(e => e.id === S.lib);
    if (ent) { ent.s = clean(S); ent.t = Date.now(); if (libPut(a)) toast(`Đã cập nhật "${ent.name}"`); return; }
    const def = (S.m === 'vase' ? 'Bình hoa ' : 'Bó hoa ') + (a.filter(e => e.s.m === S.m).length + 1);
    const name = await ask('Đặt tên cho tác phẩm', { input: def, ok: 'Lưu' }); if (name == null) return;
    const id = 'w' + Date.now().toString(36);
    a.unshift({ id, name: (name.trim() || def).slice(0, 40), t: Date.now(), s: clean(S) });
    if (libPut(a)) { S.lib = id; save(); toast('Đã lưu vào bộ sưu tập'); }
  }

  /* ---------- Gửi link xem: nén tác phẩm vào sau dấu # của đường dẫn ---------- */
  const b64 = u => { let t = ''; for (const x of u) t += String.fromCharCode(x); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = t => { const r = atob(t.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, ch => ch.charCodeAt(0)); };
  async function encJ(js) {
    try { const st = new Blob([js]).stream().pipeThrough(new CompressionStream('deflate-raw')); return 'z' + b64(new Uint8Array(await new Response(st).arrayBuffer())); }
    catch (e) { return 'j' + b64(new TextEncoder().encode(js)); }
  }
  async function decJ(code) {
    const u = unb64(code.slice(1));
    const js = code[0] === 'z' ? await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(u);
    return JSON.parse(js);
  }
  const encS = St => encJ(JSON.stringify(clean(St)));
  const normAny = o => norm(o, o && o.m === 'wrap' ? 'wrap' : 'vase');
  const decS = async code => normAny(await decJ(code));
  const baseUrl = () => location.origin + location.pathname;

  /* ---------- Gửi mẫu cho shop: tin nhắn gồm thông tin khách, danh sách cần chuẩn bị và link xem mẫu ---------- */
  const ME = 'fa:me';
  const fmtWhen = t => { const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(t || ''); return m ? `${m[4]}:${m[5]} ngày ${+m[3]}/${+m[2]}/${m[1]}` : ''; };
  const SIZES = { wrap: [['nho', 'Nhỏ', '~25 cm'], ['vua', 'Vừa', '~35 cm'], ['lon', 'Lớn', '~45 cm']], vase: [['nho', 'Nhỏ', 'cao ~20 cm'], ['vua', 'Vừa', 'cao ~35 cm'], ['lon', 'Lớn', 'cao ~50 cm']] };
  const sizeTxt = (m, k) => { const z = (SIZES[m] || SIZES.wrap).find(x => x[0] === k); return z ? `${z[1]} (${z[2]})` : ''; };
  /* mã đơn ngắn để khách và shop cùng nhắc tới: ngày tháng + 3 ký tự, bỏ các chữ dễ nhầm (I, O, 0, 1) */
  const orderCode = () => { const d = new Date(), A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let r = '';
    for (const x of crypto.getRandomValues(new Uint8Array(3))) r += A[x % A.length];
    return `${String(d.getDate()).padStart(2, '0')}${String(d.getMonth() + 1).padStart(2, '0')}-${r}`; };
  function orderText(St, o, url) {
    const L = [`💐 MẪU ĐẶT HOA (${St.m === 'vase' ? 'cắm bình/hộp' : 'bó hoa'})${o.id ? ' · Mã đơn ' + o.id : ''}`, `Khách: ${o.n} · ${o.p}`];
    if (o.sz) L.push(`Cỡ: ${sizeTxt(St.m, o.sz)}`);
    const when = fmtWhen(o.t); L.push(`Nhận: ${when || 'chưa hẹn giờ'} · ${o.how === 'giao' ? 'Giao tới: ' + (o.a || '(chưa ghi địa chỉ)') : 'Tự đến lấy'}`);
    if (o.note) L.push(`Ghi chú: ${o.note}`);
    L.push('— Cần chuẩn bị —'); for (const [h, xs] of recipe(St)) L.push(`${h}: ${xs.join('; ')}`);
    L.push(`Xem mẫu: ${url}`);
    return L.join('\n');
  }
  function orderForm() {
    if (!S.items.length) return toast('Thêm hoa vào mẫu trước đã');
    let me = {}; try { me = JSON.parse(localStorage.getItem(ME)) || {}; } catch (e) {}
    openSheet(`<h3>📨 Gửi mẫu cho shop</h3>
      <p class="note">Điền để shop liên hệ lại. Thông tin chỉ nằm trong tin nhắn bạn gửi; trang chỉ nhớ tên, số điện thoại, địa chỉ trên máy bạn cho lần sau.</p>
      <details class="omat" open><summary>🧾 Nguyên liệu trong mẫu của bạn</summary>${matHtml(S)}</details>
      <form id="of" class="of" novalidate>
        <label>Họ tên<input name="n" required autocomplete="name" maxlength="60"></label>
        <label>Số điện thoại<input name="p" type="tel" required autocomplete="tel" inputmode="tel" maxlength="20"></label>
        <div class="lbl">Cỡ ${S.m === 'vase' ? 'bình' : 'bó'}<span class="seg">${SIZES[S.m].map(([k, n, d]) => `<button type="button" data-sz="${k}" class="${k === 'vua' ? 'on' : ''}">${n} <small>${d}</small></button>`).join('')}</span></div>
        <label>Ngày giờ cần lấy hoa<input name="t" type="datetime-local"></label>
        <span class="seg"><button type="button" data-how="lay" class="on">Tự đến lấy</button><button type="button" data-how="giao">Giao tận nơi</button></span>
        <label class="addr" hidden>Địa chỉ giao<input name="a" autocomplete="street-address" maxlength="160"></label>
        <label>Ghi chú<textarea name="note" rows="3" maxlength="300" placeholder="Dịp tặng, ngân sách, có đổi được hoa tương tự nếu hết không…"></textarea></label>
        <p class="err" id="oerr" hidden></p>
        <button class="btn pri" type="submit">Tạo tin nhắn gửi shop</button>
      </form>`);
    const f = $('#of'); f.n.value = me.n || ''; f.p.value = me.p || ''; f.a.value = me.a || '';
    let how = me.a ? 'giao' : 'lay';
    const setHow = h => { how = h; f.querySelectorAll('[data-how]').forEach(b => b.classList.toggle('on', b.dataset.how === h)); f.querySelector('.addr').hidden = h !== 'giao'; };
    setHow(how);
    let sz = 'vua';
    f.addEventListener('click', e => { const b = e.target.closest('[data-how]'); if (b) setHow(b.dataset.how);
      const z = e.target.closest('[data-sz]'); if (z) { sz = z.dataset.sz; f.querySelectorAll('[data-sz]').forEach(x => x.classList.toggle('on', x === z)); } });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const o = { id: orderCode(), sz, n: f.n.value.trim(), p: f.p.value.trim(), t: f.t.value, how, a: how === 'giao' ? f.a.value.trim() : '', note: f.note.value.trim() };
      const err = !o.n ? 'Nhập họ tên' : !/^[+\d][\d\s.-]{7,}$/.test(o.p) ? 'Số điện thoại chưa đúng' : how === 'giao' && !o.a ? 'Nhập địa chỉ giao' : '';
      if (err) { const el = $('#oerr'); el.textContent = err; el.hidden = false; return; } $('#oerr').hidden = true;
      try { localStorage.setItem(ME, JSON.stringify({ n: o.n, p: o.p, a: o.a || me.a || '' })); } catch (e2) {}
      const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Đang tạo…';
      const url = baseUrl() + '#o=' + await encJ(JSON.stringify({ s: clean(S), o }));
      const png = await makePng(S).catch(() => null);
      window.stat?.('hoa/dat-hoa'); orderReady(orderText(S, o, url), png, o.id);
    });
  }
  function orderReady(text, png, code) {
    const file = png && new File([png], `mau-hoa-${code || 'dat'}.png`, { type: 'image/png' });
    const canFile = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
    openSheet(`<h3>✅ Tin nhắn đã sẵn sàng</h3>
      <p class="note">${code ? `Mã đơn của bạn: <b>${code}</b>. ` : ''}Gửi tin nhắn này cho shop qua Zalo, Messenger hoặc tin nhắn điện thoại. Shop mở link trong tin sẽ thấy đúng mẫu bạn làm.${canFile ? ' Nút Gửi kèm ảnh sẽ chép sẵn tin nhắn; nếu ứng dụng chỉ nhận ảnh, dán tin nhắn vào sau.' : ''}</p>
      <textarea class="otext" readonly rows="9">${escH(text)}</textarea>
      <div class="acts">${canFile ? '<button class="btn pri" type="button" data-o="sharef">Gửi kèm ảnh…</button>' : ''}${navigator.share && !canFile ? '<button class="btn pri" type="button" data-o="share">Gửi…</button>' : ''}<button class="btn${navigator.share ? '' : ' pri'}" type="button" data-o="copy">Chép tin nhắn</button>${png ? '<button class="btn" type="button" data-o="png">Tải ảnh mẫu</button>' : ''}
      ${SHOP.zalo ? `<a class="btn" href="https://zalo.me/${encodeURIComponent(SHOP.zalo)}" target="_blank" rel="noopener">Mở Zalo shop</a>` : ''}${SHOP.messenger ? `<a class="btn" href="https://m.me/${encodeURIComponent(SHOP.messenger)}" target="_blank" rel="noopener">Mở Messenger shop</a>` : ''}</div>`);
    $('#shb').addEventListener('click', async e => {
      const b = e.target.closest('[data-o]'); if (!b) return;
      if (b.dataset.o === 'share') { try { await navigator.share({ title: 'Mẫu đặt hoa', text }); } catch (er) {} return; }
      if (b.dataset.o === 'sharef') { navigator.clipboard && navigator.clipboard.writeText(text).catch(() => {}); try { await navigator.share({ title: 'Mẫu đặt hoa', text, files: [file] }); } catch (er) {} return; }
      if (b.dataset.o === 'png') { download(png, file.name); return; }
      try { await navigator.clipboard.writeText(text); toast('Đã chép, dán vào tin nhắn gửi shop'); } catch (er) { const t = $('.otext'); t.focus(); t.select(); toast('Bấm giữ để chép'); }
    });
  }

  async function share(St) {
    window.stat?.('hoa/chia-se');
    const url = baseUrl() + '#v=' + await encS(St);
    if (navigator.share) { try { await navigator.share({ title: St.m === 'vase' ? 'Bình hoa tôi cắm' : 'Bó hoa tôi gói', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); toast('Đã chép link, dán vào tin nhắn để gửi'); } catch (e) { ask('Chép link này để gửi', { input: url, copy: true, note: 'Giữ vào ô bên dưới để chép.' }); }
  }

  let toastT = 0;
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2400); }

  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function makePng(St) {
    const w = 1200, h = 1560;
    const img = new Image(); img.src = svgUrl(St, { w, h, cache: stageCache }); await img.decode();
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
    g.drawImage(img, 0, 0, w, h);
    g.font = '600 22px Nunito, sans-serif'; g.fillStyle = 'rgba(90,50,40,.45)'; g.textAlign = 'right'; g.fillText('duongdinhphuc.github.io/flower-arranging', w - 24, h - 22);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    if (!blob) throw new Error('png');
    return blob;
  }
  async function savePng() {
    try { download(await makePng(S), (S.m === 'vase' ? 'cam-hoa' : 'goi-hoa') + '.png'); toast('Đã lưu ảnh'); window.stat?.('hoa/tai-anh'); }
    catch (err) { toast('Không lưu được ảnh trên trình duyệt này'); }
  }

  /* ---------- Trang mở đầu, chuyển trang bằng nút Back ---------- */
  const fmtTime = t => { const d = new Date(t), now = new Date(), hm = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === now.toDateString() ? `${hm} hôm nay` : `${hm} ngày ${d.getDate()}/${d.getMonth() + 1}`; };
  const VB = { vase: '-200 -250 400 440', wrap: '-200 -300 400 440' };
  const escH = t => String(t).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  function drawStart() {
    document.querySelectorAll('.mode').forEach(card => {
      const m = card.dataset.m, d = load(m), has = d && d.s.items.length, tk = has && taskOf(d.s);
      card.querySelector('.pv').src = svgUrl(sample(m), { vb: fitVb(sample(m)), w: 400, h: 440 });
      const dr = card.querySelector('.draft'); dr.hidden = !has;
      if (has) { const n = d.s.items.length; dr.textContent = `${tk ? `Đang làm bài "${tk.n}"` : 'Bản đang làm dở'}: ${n} món${m === 'wrap' ? `, bước ${d.s.step}/5` : ''} · sửa lúc ${fmtTime(d.t)}`; }
      card.querySelector('.acts').innerHTML = has
        ? `<button class="btn pri" type="button" data-go="resume">Tiếp tục làm</button><button class="btn" type="button" data-go="new">Bắt đầu mới</button>`
        : `<button class="btn pri" type="button" data-go="new">Bắt đầu</button><button class="btn" type="button" data-go="sample">Làm từ mẫu</button>`;
    });
    $('#presets').innerHTML = PRESETS.filter(presetOk).map(p => `<article class="wk" data-p="${p.id}" data-pm="${p.m}" data-pw="${p.wax ? 1 : 0}"><img src="${svgUrl(presetOf(p), { vb: fitVb(presetOf(p)), w: 400, h: 440 })}" alt="" loading="lazy"><b>${p.n}</b><small>${p.d} · ${p.m === 'vase' ? (CT[p.cont[0]].n) : 'Bó hoa'} · ${p.wax ? 'hoa sáp' : 'hoa tươi'}</small>
      <div class="wacts"><button type="button" data-p-a="use">Dùng mẫu này</button></div></article>`).join('');
    pfApply();
    const done = doneGet();
    $('#tasks').innerHTML = TASKS.map(t => `<article class="task${done.includes(t.id) ? ' done' : ''}"><span class="tag">${t.m === 'vase' ? 'Cắm hoa' : 'Gói hoa'}${done.includes(t.id) ? ' · ✓ Đã đạt' : ''}</span><h4>${t.n}</h4><p>${t.d}</p><button class="btn" type="button" data-task="${t.id}">${done.includes(t.id) ? 'Làm lại' : 'Làm bài'}</button></article>`).join('');
    const lib = libGet(); $('#lib').hidden = !lib.length;
    $('#libgrid').innerHTML = lib.map(e => { const St = norm(e.s, e.s.m === 'wrap' ? 'wrap' : 'vase');
      return `<article class="wk" data-w="${e.id}"><img src="${svgUrl(St, { vb: fitVb(St), w: 400, h: 440 })}" alt=""><b>${escH(e.name)}</b><small>${St.m === 'vase' ? 'Cắm hoa' : 'Gói hoa'} · ${fmtTime(e.t)}</small>
        <div class="wacts"><button type="button" data-w-a="open">Mở</button><button type="button" data-w-a="share">Gửi link</button><button type="button" data-w-a="ren">Đổi tên</button><button type="button" data-w-a="del">Xoá</button></div></article>`; }).join('');
  }
  /* mở một tác phẩm có sẵn vào bản nháp của chế độ đó (hỏi trước nếu đang có bản dở khác) */
  async function useAsDraft(St, q, ok) {
    const m = St.m, d = load(m);
    if (d && d.s.items.length && (d.s.lib !== St.lib || !St.lib) && !await ask(q || 'Mở bản này sẽ thay bản đang làm dở. Vẫn mở?', { ok: ok || 'Mở' })) return false;
    try { localStorage.setItem(KEY(m), JSON.stringify({ t: Date.now(), s: St })); } catch (e) {}
    openEd(m, 'resume', true); return true;
  }
  document.querySelector('.modes').addEventListener('click', async e => {
    const b = e.target.closest('[data-go]'); if (!b) return;
    const m = b.closest('.mode').dataset.m, how = b.dataset.go;
    if (how === 'new' && load(m) && load(m).s.items.length && !await ask('Bắt đầu mới sẽ xoá bản đang làm dở. Vẫn bắt đầu mới?', { ok: 'Bắt đầu mới', danger: true })) return;
    openEd(m, how, true);
  });
  $('#tasks').addEventListener('click', e => {
    const b = e.target.closest('[data-task]'); if (!b) return;
    window.stat?.('hoa/lam-bai');
    const t = TASKS.find(x => x.id === b.dataset.task), St = Object.assign(blank(t.m), JSON.parse(JSON.stringify(t.set || {})), { task: t.id });
    useAsDraft(St, 'Làm bài mới sẽ thay bản đang làm dở. Vẫn làm?', 'Làm bài');
  });
  /* Bộ lọc mẫu gợi ý: kiểu (gói / cắm) và loại hoa (tươi / sáp) */
  const PF = { m: '', w: '' };
  function pfApply() {
    let n = 0;
    document.querySelectorAll('#presets [data-p]').forEach(a => { const ok = (!PF.m || a.dataset.pm === PF.m) && (!PF.w || a.dataset.pw === PF.w); a.hidden = !ok; if (ok) n++; });
    $('#pfempty').hidden = n > 0;
    $('#presets').scrollLeft = 0;
  }
  $('#pfilt').addEventListener('click', e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    const g = b.closest('[data-f]'); PF[g.dataset.f] = b.dataset.v;
    g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); pfApply();
  });
  /* Nút trước/sau cho các hàng vuốt ngang trên điện thoại */
  document.querySelectorAll('.snav').forEach(nv => {
    const el = $('#' + nv.dataset.for), [pv, nx] = nv.querySelectorAll('button');
    const upd = () => { const max = el.scrollWidth - el.clientWidth - 2; pv.disabled = el.scrollLeft <= 2; nx.disabled = el.scrollLeft >= max; nv.hidden = pv.disabled && nx.disabled; };
    nv.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; const c = [...el.children].find(x => !x.hidden), w = c ? c.offsetWidth + 10 : el.clientWidth, n = Math.max(1, Math.round((el.clientWidth - 22) / w)); el.scrollBy({ left: +b.dataset.d * w * n, behavior: 'smooth' }); });
    el.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); new MutationObserver(upd).observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); upd();
  });
  $('#presets').addEventListener('click', e => {
    const b = e.target.closest('[data-p-a]'); if (!b) return;
    window.stat?.('hoa/dung-mau');
    const p = PRESETS.find(x => x.id === b.closest('[data-p]').dataset.p); if (p) useAsDraft(presetOf(p), 'Dùng mẫu này sẽ thay bản đang làm dở. Vẫn dùng?', 'Dùng mẫu');
  });
  $('#libgrid').addEventListener('click', async e => {
    const b = e.target.closest('[data-w-a]'); if (!b) return;
    const id = b.closest('[data-w]').dataset.w, a = libGet(), ent = a.find(x => x.id === id); if (!ent) return;
    const St = Object.assign(norm(ent.s, ent.s.m === 'wrap' ? 'wrap' : 'vase'), { lib: id });
    if (b.dataset.wA === 'open') useAsDraft(St);
    if (b.dataset.wA === 'share') share(St);
    if (b.dataset.wA === 'ren') { const n = await ask('Đổi tên tác phẩm', { input: ent.name, ok: 'Lưu' }); if (n && n.trim()) { ent.name = n.trim().slice(0, 40); libPut(a); drawStart(); } }
    if (b.dataset.wA === 'del' && await ask(`Xoá "${ent.name}" khỏi bộ sưu tập?`, { note: 'Không lấy lại được.', ok: 'Xoá', danger: true })) { libPut(a.filter(x => x.id !== id)); drawStart(); }
  });
  function openEd(m, how, push) {
    window.stat?.('hoa/' + (m === 'vase' ? 'cam-binh' : 'goi-bo') + '-' + (how === 'resume' ? 'lam-tiep' : how === 'sample' ? 'mau' : 'moi'));
    S = how === 'resume' ? ((load(m) || {}).s || blank(m)) : how === 'sample' ? sample(m) : blank(m);
    if (how !== 'resume') saveNow();
    undo = []; redo = []; sel = null; live = null; drag = null; xray = false; stageCache.clear();
    tab = m === 'wrap' && S.step === 2 ? 'la' : 'hoa';
    if (push) history.pushState({ fa: m }, '');
    $('#start').hidden = true; $('#view').hidden = true; $('#ed').hidden = false; document.body.classList.add('editing'); scrollTo(0, 0);
    drawAll();
  }
  function showStart() {
    if (saveT) saveNow();
    S = null; $('#ed').hidden = true; $('#view').hidden = true; $('#start').hidden = false; menu.hidden = true; closeSheet(); document.body.classList.remove('editing'); drawStart();
  }
  /* trang xem tác phẩm người khác gửi */
  let viewS = null;
  async function showView(code, isOrder) {
    let ord = null;
    try { if (isOrder) { const d = await decJ(code); viewS = normAny(d.s); ord = d.o || {}; } else viewS = await decS(code); } catch (e) { viewS = null; }
    const vo = $('#vorder'); vo.hidden = !viewS;
    if (viewS && !ord) vo.innerHTML = `<h3>🧾 Nguyên liệu</h3>${matHtml(viewS)}`;
    if (viewS && ord) {
      const when = fmtWhen(ord.t), tel = String(ord.p || '').replace(/[^\d+]/g, '');
      vo.innerHTML = `<dl class="oinfo">${ord.id ? `<dt>Mã đơn</dt><dd><b>${escH(ord.id)}</b></dd>` : ''}${ord.sz ? `<dt>Cỡ</dt><dd>${sizeTxt(viewS.m, ord.sz)}</dd>` : ''}<dt>Khách</dt><dd>${escH(ord.n || '')}${tel ? ` · <a href="tel:${tel}">${escH(ord.p)}</a>` : ''}</dd>
        <dt>Nhận</dt><dd>${when || 'Chưa hẹn giờ'} · ${ord.how === 'giao' ? 'Giao tới: ' + escH(ord.a || '') : 'Tự đến lấy'}</dd>${ord.note ? `<dt>Ghi chú</dt><dd>${escH(ord.note)}</dd>` : ''}</dl>
        <h3>Cần chuẩn bị</h3>${matHtml(viewS)}`;
    }
    $('#vprint').hidden = !ord; $('#vedit').textContent = ord ? 'Mở mẫu để chỉnh' : 'Làm tiếp trên bản này';
    if (!viewS) { history.replaceState(null, '', location.pathname); toast('Link không đọc được'); return showStart(); }
    window.stat?.(ord ? 'hoa/mo-don-nhan' : 'hoa/mo-ban-nhan', true);
    $('#start').hidden = true; $('#ed').hidden = true; $('#view').hidden = false; document.body.classList.remove('editing');
    $('#vt').textContent = ord ? 'Mẫu khách gửi' : viewS.m === 'vase' ? 'Một bình hoa gửi bạn' : 'Một bó hoa gửi bạn';
    $('#vimg').src = svgUrl(viewS, { vb: VB[viewS.m], w: 400, h: 440 });
  }
  const leaveView = () => history.replaceState(null, '', location.pathname);
  $('#vhome').onclick = () => { leaveView(); showStart(); };
  $('#vedit').onclick = async () => { const St = viewS; delete St.lib; leaveView(); if (!await useAsDraft(St, 'Làm tiếp bản này sẽ thay bản đang làm dở của bạn. Vẫn làm?', 'Làm tiếp')) showStart(); };
  $('#vprint').onclick = () => print();
  const hashView = () => { const h = location.hash; if (h.startsWith('#v=')) { showView(h.slice(3)); return true; } if (h.startsWith('#o=')) { showView(h.slice(3), true); return true; } return false; };
  addEventListener('hashchange', hashView);

  $('#back').onclick = () => (history.state && history.state.fa ? history.back() : showStart());
  addEventListener('popstate', () => { if (/^#[vo]=/.test(location.hash)) return; const st = history.state; st && st.fa ? openEd(st.fa, 'resume', false) : showStart(); });

  if (CUST) { document.body.classList.add('cust');
    $('#start header h1').textContent = 'Đặt hoa theo mẫu';
    $('#start header .intro').textContent = 'Tự làm mẫu bó hoa hoặc bình hoa bạn muốn: chọn hoa, màu, giấy gói, nơ. Xong bấm 📨 Gửi mẫu cho shop, shop sẽ làm đúng như vậy.'; }
  /* mã QR dẫn khách vào chế độ đặt hoa */
  const custUrl = () => baseUrl() + '?khach';
  if (!CUST && typeof QR !== 'undefined') {
    $('#qr').innerHTML = QR.svg(custUrl(), { pad: 3 }); $('#qrl').textContent = custUrl();
    $('#qrcopy').onclick = async () => { try { await navigator.clipboard.writeText(custUrl()); toast('Đã chép link cho khách'); window.stat?.('hoa/chep-link-khach'); } catch (e) { ask('Chép link này', { input: custUrl(), copy: true, note: 'Giữ vào ô bên dưới để chép.' }); } };
    $('#qrpng').onclick = async () => {
      window.stat?.('hoa/tai-qr');
      try { const M = QR.matrix(custUrl()), n = M.length, cell = 16, pad = 4 * cell, W = n * cell + pad * 2, H = W + 90;
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000';
        M.forEach((r, y) => r.forEach((c, x) => { if (c) g.fillRect(pad + x * cell, pad + y * cell, cell, cell); }));
        g.fillStyle = '#5a3228'; g.textAlign = 'center'; g.font = '800 34px Nunito, sans-serif'; g.fillText('Quét để đặt hoa theo mẫu', W / 2, W + 34);
        download(await new Promise(r => cv.toBlob(r, 'image/png')), 'qr-dat-hoa.png'); toast('Đã lưu ảnh QR');
      } catch (e) { toast('Không tạo được ảnh QR'); }
    };
  }
  $('#y').textContent = new Date().getFullYear();
  const st0 = history.state;
  if (!hashView()) st0 && st0.fa && (st0.fa === 'vase' || st0.fa === 'wrap') ? openEd(st0.fa, 'resume', false) : drawStart();
  Site.init({ homeHref: '../' });
})();
