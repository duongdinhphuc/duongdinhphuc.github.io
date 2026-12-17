/* Kịch bản dạng dữ liệu (theo KICH-BAN.md). t0: giây bắt đầu chương trong phim; y: số năm trước
   ở đầu chương (âm là tương lai); sp: loài trên thẻ; built: chương đã dựng cảnh.
   voice: file giọng đọc (mặc định trùng id), at: giây bắt đầu đọc, place: {câu thứ i: giây trong chương}
   để câu ấy rơi đúng cảnh (câu sau nối tiếp câu trước nếu không đặt). */
export const DURATION = 380;

export const SPECIES = {
  ancestor: { name: 'Tổ tiên chung của người và tinh tinh', sci: '', h: '', brain: '', when: 'Khoảng 7 – 6 triệu năm trước' },
  lucy: { name: 'Lucy · Vượn người phương nam', sci: 'Australopithecus afarensis', h: 'Cá thể cái, cao khoảng 1,1 m', brain: 'Não khoảng 400 cm³', when: '3,2 triệu năm trước' },
  habilis: { name: 'Người khéo léo', sci: 'Homo habilis', h: 'Cao khoảng 1,3 m', brain: 'Não khoảng 600 cm³', when: '2,4 triệu năm trước' },
  erectus: { name: 'Người đứng thẳng', sci: 'Homo erectus', h: 'Cao khoảng 1,7 m', brain: 'Não khoảng 900 cm³', when: '1,9 triệu năm trước' },
  sapiens: { name: 'Người tinh khôn', sci: 'Homo sapiens', h: 'Cao khoảng 1,7 m', brain: 'Não khoảng 1.350 cm³', when: '300.000 năm trước' },
};

export const CHAPTERS = [
  { id: 'mo-dau', t0: 0, y: 7e6, title: 'Hành trình bảy triệu năm', sp: null, built: true,
    notes: [
      [12, 22, 'Hoá thạch họ người cổ nhất đều ở châu Phi, như Sahelanthropus (Tchad), khoảng 7 triệu năm. Bản đồ là đường bờ biển ngày nay.'],
    ],
    say: 'Gần bốn tỷ năm, sự sống đã phủ kín Trái Đất. Nhưng câu chuyện của chúng ta chỉ bắt đầu khoảng bảy triệu năm trước, ở châu Phi.',
    voice: { at: 3 } },
  { id: 'to-tien', t0: 25, y: 7e6, title: 'Tổ tiên chung', sp: 'ancestor', built: true,
    notes: [
      [6, 13, 'Chưa tìm thấy hoá thạch của tổ tiên chung. Hình dáng ở đây là phỏng đoán, dựa theo tinh tinh và các hoá thạch vượn cổ.'],
      [15, 22, 'Theo so sánh ADN, nhánh người và nhánh tinh tinh tách nhau khoảng 9 – 6 triệu năm trước. Sự tách nhánh kéo dài qua rất nhiều thế hệ, không phải một khoảnh khắc.'],
      [26, 33, 'Hai cá thể rẽ hai hướng chỉ là hình ảnh ẩn dụ cho hai nhánh.'],
    ],
    say: 'Trong những cánh rừng châu Phi, một loài vượn sống trên cây. Con cháu của nó tách thành hai nhánh. Một nhánh dẫn tới tinh tinh ngày nay, nhánh kia dẫn tới chúng ta. Con người không tiến hoá từ tinh tinh. Chúng ta là họ hàng, có chung một tổ tiên.',
    voice: { at: 2, place: { 2: 15 } } },
  { id: 'dung-thang', t0: 60, y: 3.2e6, title: 'Đứng thẳng', sp: 'lucy', built: true,
    /* ghi chú tư liệu [giây trong chương, đến giây, chữ] */
    notes: [
      [9, 16, 'Bộ xương Lucy (AL 288-1) được tìm thấy năm 1974 ở Hadar, Ethiopia, còn khoảng 40% bộ xương.'],
      [21, 28, 'Hộp sọ của Lucy chỉ còn mảnh vỡ: hình đầu dựng theo các hộp sọ cùng loài ở Hadar (như AL 444-2). Màu da, lông là phỏng đoán.'],
      [29, 35, 'Dấu chân hoá thạch ở Laetoli (Tanzania), khoảng 3,66 triệu năm trước, do cùng loài với Lucy để lại.'],
    ],
    say: 'Rừng thưa dần, thảo nguyên mở rộng. Khoảng 3,2 triệu năm trước, Lucy, một cá thể nhỏ bé chỉ cao hơn một mét, đã đi bằng hai chân. Bộ não của Lucy vẫn chỉ lớn ngang não tinh tinh. Nhưng đôi tay đã rảnh để làm việc khác.',
    voice: { at: 2 } },
  { id: 'cong-cu', t0: 100, y: 2.4e6, title: 'Công cụ đá', sp: 'habilis', built: true,
    notes: [
      [3, 9, 'Công cụ đá cổ nhất đã biết ở Lomekwi 3 (Kenya), khoảng 3,3 triệu năm trước. Chưa rõ loài nào làm ra chúng.'],
      [10, 16, 'Kiểu ghè Oldowan: giữ hòn cuội, dùng đá búa đập vào mép để tách mảnh sắc. Hiện vật ở Gona (Ethiopia) khoảng 2,6 triệu năm, và ở Olduvai (Tanzania).'],
      [18, 23, 'Xương thú có vết cắt và vết đập lấy tuỷ nằm cùng công cụ đá, như ở Kanjera (Kenya), khoảng 2 triệu năm trước.'],
      [24, 29, 'Homo habilis được đặt tên theo hoá thạch OH 7 ở Olduvai. Còn ít xương tay chân nên tỉ lệ cơ thể ở đây là ước đoán; màu da, lông là phỏng đoán.'],
    ],
    say: 'Từ hơn ba triệu năm trước, tổ tiên ta đã biết ghè đá thành lưỡi sắc. Với chúng, họ cắt được thịt, đập xương lấy tuỷ. Thức ăn giàu dinh dưỡng hơn nuôi một bộ não ngày càng lớn.',
    voice: { at: 2 } },
  { id: 'lua', t0: 130, y: 1.9e6, title: 'Lửa và những bước chân xa', sp: 'erectus', built: true,
    years: [[0.5, 1e6], [22.5, 1e6], [23.5, 1.85e6], [40, 1.3e6]],
    notes: [
      [5, 12, 'Bằng chứng dùng lửa chắc chắn sớm nhất: tro và xương cháy trong hang Wonderwerk (Nam Phi), khoảng 1 triệu năm trước. Cảnh bên đống lửa thuộc thời điểm này.'],
      [13, 21, 'Ăn chín, sưởi ấm, xua thú dữ là các giả thuyết phổ biến về lợi ích của lửa. Màu da, kiểu tóc của người đứng thẳng là phỏng đoán.'],
      [25, 32, 'Dmanisi (Gruzia): hoá thạch người ngoài châu Phi cổ nhất đã biết, khoảng 1,8 triệu năm.'],
      [33, 39, 'Homo erectus ở Lam Điền (Trung Quốc) khoảng 1,6 triệu năm, ở Sangiran (Java) khoảng 1,3 triệu năm.'],
    ],
    say: 'Người đứng thẳng có thân hình gần giống chúng ta. Dần dần, con người học cách dùng lửa: lửa sưởi ấm, xua thú dữ, nấu chín thức ăn. Và khoảng một triệu tám trăm nghìn năm trước, những loài người đầu tiên đã rời châu Phi, đi tới tận châu Á.',
    voice: { at: 3, place: { 2: 23.5 } } },
  { id: 'nhieu-loai', t0: 170, y: 3e5, title: 'Nhiều loài người', sp: 'sapiens', built: true,
    years: [[0.5, 2e6], [12, 5e4], [17, 5e4], [40, 4e4]],
    notes: [
      [5, 11, 'Mỗi thanh sáng là khoảng tuổi hoá thạch đã biết. Đường đứt nét là quan hệ họ hàng còn tranh luận.'],
      [12, 16, 'Người tinh khôn cổ nhất: Jebel Irhoud (Maroc), khoảng 315.000 năm.'],
      [19, 26, 'Người ngoài châu Phi ngày nay mang khoảng 1 – 2% gen Neanderthal; một số nhóm ở châu Á và châu Đại Dương còn mang gen Denisova.'],
      [27, 34, 'Mảnh đá trong tay là kiểu ghè Mousterian của người Neanderthal. Cuộc gặp bên lửa là dựng lại, không phải sự kiện cụ thể. Màu da là phỏng đoán.'],
      [35, 39, 'Người Neanderthal biến mất khoảng 40.000 năm trước.'],
    ],
    say: 'Ba trăm nghìn năm trước, người tinh khôn, Homo sapiens, xuất hiện ở châu Phi. Khi ấy, Trái Đất có nhiều loài người cùng lúc: người Neanderthal ở châu Âu, người Denisova ở châu Á, người lùn Flores trên đảo xa. Họ từng gặp nhau, thậm chí có con chung. Rồi lần lượt, các loài ấy biến mất. Chỉ còn lại chúng ta.',
    voice: { at: 2, place: { 2: 18 } } },
  { id: 'nhan-thuc', t0: 210, y: 5e4, title: 'Bùng nổ nhận thức', sp: null, built: true,
    years: [[0.5, 5.1e4], [15, 5e4], [15.5, 7e4], [30, 2.1e4]],
    notes: [
      [4, 10, 'Tranh hang cổ nhất có niên đại chắc chắn ở Sulawesi (Indonesia), ít nhất 51.200 năm. Tranh trong phim tự vẽ theo phong cách tranh hang, không chép một bức có thật.'],
      [10, 14, 'Hình bàn tay in âm bản: áp tay lên vách rồi thổi màu đất đỏ quanh tay. Kiểu tranh này có ở nhiều hang trên thế giới.'],
      [17, 23, 'Tuổi ghi trên bản đồ là tuổi tối thiểu theo di chỉ khảo cổ, còn được cập nhật khi có phát hiện mới.'],
      [24, 29, 'Dấu chân người ở White Sands (Mỹ), khoảng 23.000 – 21.000 năm: bằng chứng người đã tới châu Mỹ từ thời đó.'],
    ],
    say: 'Chúng ta không khoẻ hơn người Neanderthal. Nhưng chúng ta biết kể chuyện. Ngôn ngữ, những bức vẽ trên vách hang, những món trang sức đầu tiên. Ý tưởng bắt đầu lan đi nhanh hơn cả đôi chân, và con người toả đi khắp các châu lục.',
    voice: { at: 2, place: { 3: 15.5 } } },
  { id: 'ruong-dong', t0: 240, y: 1.2e4, title: 'Ruộng đồng và thành phố', sp: null, built: true,
    years: [[0.5, 1.15e4], [5.5, 1e4], [13, 7e3], [19, 5.4e3], [25, 5.2e3], [35, 5.2e3]],
    notes: [
      [5, 12, 'Nông nghiệp ra đời độc lập ở nhiều nơi: Lưỡi liềm Màu mỡ khoảng 11.500 năm (lúa mì, lúa mạch), lưu vực sông Dương Tử khoảng 9.000 năm (lúa nước), Mexico khoảng 9.000 năm (ngô).'],
      [13, 19, 'Nhà sàn và ruộng lúa ở di chỉ Hemudu (Trung Quốc), khoảng 7.000 năm. Ở Việt Nam, dấu tích trồng lúa sớm có từ văn hoá Phùng Nguyên, khoảng 4.000 năm.'],
      [19, 24, 'Thành Liangzhu (Trung Quốc), khoảng 5.300 năm: tường đất, kênh nước, kho lúa.'],
      [26, 34, 'Chữ viết sớm nhất: bảng đất sét ở Uruk (Lưỡng Hà), khoảng 5.200 năm. Ký hiệu trên tấm đất sét trong phim là dựng lại, không phải chữ thật.'],
    ],
    say: 'Khoảng mười hai nghìn năm trước, con người bắt đầu gieo hạt. Lúa, lúa mì, ngô được thuần hoá ở nhiều nơi trên thế giới. Từ ruộng đồng mọc lên làng mạc, rồi thành phố. Và để nhớ hết mọi thứ, con người phát minh ra chữ viết.',
    voice: { at: 2, place: { 2: 13, 3: 25.5 } } },
  { id: 'tang-toc', t0: 275, y: 257, title: 'Thời gian tăng tốc', sp: null, built: true,
    years: [[2.5, 257], [7.5, 147], [12, 123], [16.5, 80], [20.5, 57], [24, 35], [27, 19], [33, 0.5]],
    notes: [
      [30, 34, 'Năm ghi trên mỗi chặng là năm phát minh hoặc sự kiện. Hình khối là dựng lại, không mô phỏng sản phẩm thương hiệu cụ thể.'],
    ],
    say: 'Rồi thời gian như tăng tốc. Máy hơi nước. Điện. Máy bay. Máy tính. Dấu chân trên Mặt Trăng. Internet, điện thoại thông minh. Chỉ trong hai trăm năm, con người thay đổi thế giới nhanh hơn bất cứ lúc nào trong lịch sử.',
    voice: { at: 0.6, place: { 1: 2.5, 2: 7.5, 3: 12, 4: 16.5, 5: 20.5, 6: 24, 7: 28 } } },
  { id: 'ai', t0: 310, y: -1, title: 'Kỷ nguyên AI', sp: null, guess: true, built: true,
    notes: [
      [6, 12, 'Từ đây là viễn cảnh giả định, không phải dự báo. Tương lai của AI vẫn đang được tranh luận và còn do chúng ta lựa chọn.'],
      [42, 47, 'Não người lớn gấp khoảng ba lần não tổ tiên 7 triệu năm trước: khoảng 1.350 cm³ so với khoảng 350 – 400 cm³.'],
    ],
    say: 'Rồi con người tạo ra một trí tuệ mới. Lúc đầu, AI làm việc cùng ta: viết, vẽ, chữa bệnh, lái xe. Rồi nó tự học, tự thiết kế những phiên bản giỏi hơn chính mình. Trong viễn cảnh này, thành phố vẫn sáng đèn, máy móc vẫn chạy, nhưng mỗi ngày, con người lại cần thiết ít hơn một chút. Bảy triệu năm, bộ não lớn gấp ba lần. Có lẽ tiến hoá chưa bao giờ dừng lại. Chỉ có một câu hỏi: bước tiếp theo, có còn là chúng ta?',
    voice: { files: ['ai-1', 'ai-2'], at: 2, place: { 3: 23, 4: 37 } } },
  { id: 'ket', t0: 360, y: -1, title: '', sp: null, say: '' },
];
