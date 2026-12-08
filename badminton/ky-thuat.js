/* =========================================================
   DỮ LIỆU KỸ THUẬT
   - lv: 1 cơ bản, 2 trung cấp, 3 nâng cao
   - anim.keys: các tư thế chính (toạ độ theo thân người, xem engine.js). Mỗi tư thế
     chỉ ghi phần thay đổi so với tư thế trước.
       t thời điểm (giây) · pos [x, z] chỗ đứng trên sân · yaw góc xoay người (độ, âm = quay phải)
       py độ cao hông · pc dịch hông [x, z] · tw xoay ngực so với hông · ln cúi người · sb nghiêng ngang
       rh / lh vị trí tay phải / trái · re / le hướng khuỷu tay
       rd hướng cán vợt · rf hướng mặt vợt · fl / fr vị trí chân trái / phải
   - anim.shuttle: đối thủ (áo xanh) tự đánh cầu sang từ from [x, độ cao gợi ý kiểu đánh, z]. tc lúc chạm cầu, from chỗ cầu bay tới, tin thời gian bay tới,
     to chỗ cầu rơi, tout thời gian bay đi. noHit: true + t0 lúc đối thủ đánh: cầu chỉ bay sang, người chính không đánh
   - anim.phases: các giai đoạn trên thanh thời gian, mỗi bước trong steps ứng với một giai đoạn
   - grip: [tên, mô tả] cách cầm vợt · after: { h, d, t } sau cú đánh đưa vợt, người về đâu (t: thời điểm để tua tới)
   - err: [lỗi, cách sửa, { part, sai, dung, edit, shuttle }] phần thứ ba (nếu có) để xem so sánh sai / đúng:
       edit(k) sửa từng tư thế (đã điền đủ trường) thành cách làm sai, shuttle đè thông số đường cầu
   - anim.focus: điểm nhấn { t: [từ, đến], part, label, spin }. Bộ phận được tô vàng kèm nhãn chữ,
       hoạt hình tự chậm lại cho kịp đọc. part: wrist, elbow, armR, armL, hips, legR, legL, legs, feet.
       spin: 1 / -1 thêm mũi tên cong chỉ chiều xoay (wrist: 1 là xoay cẳng tay vào trong; hips: -1 là xoay hông về phía lưới)
   ========================================================= */
window.TECH = [
/* ===================== CƠ BẢN ===================== */
{
  id: 'cam-vot', lv: 1, n: 'Cầm vợt thuận tay và trái tay', en: 'Grip',
  s: 'Cách cầm vợt kiểu bắt tay, đổi nhanh sang cầm trái tay.',
  steps: [
    { p: 0, h: 'Mở bàn tay', d: 'Tay trái giữ vợt ở cổ vợt, mặt vợt dựng đứng vuông góc với sàn. Tay phải mở ra như sắp bắt tay.' },
    { p: 1, h: 'Bắt tay vào cán', d: 'Đặt lòng bàn tay lên cán như bắt tay người khác. Đuôi cán nằm ở gốc bàn tay, phía ngón út.' },
    { p: 2, h: 'Cầm thuận tay', d: 'Ngón cái và ngón trỏ tạo hình chữ V ở cạnh cán. Ba ngón còn lại ôm nhẹ, ngón trỏ hơi tách ra như bóp cò. Cầm lỏng, giữa lòng bàn tay và cán còn khe hở nhỏ.' },
    { p: 3, h: 'Xoay cán', d: 'Khi cầu sang bên trái, thả lỏng các ngón tay rồi dùng ngón cái và ngón trỏ xoay cán một góc nhỏ ngược chiều kim đồng hồ (nhìn từ đuôi cán).' },
    { p: 4, h: 'Cầm trái tay', d: 'Ngón cái áp phẳng lên mặt rộng phía sau cán (mặt có sọc đỏ trong hình). Khi đánh trái tay, ngón cái đẩy vợt đi.' },
    { p: 5, h: 'Đổi về thuận tay', d: 'Đánh xong lại thả lỏng, xoay cán về cách cầm thuận tay. Tập đổi qua lại thật nhanh mà không cần nhìn tay.' }
  ],
  err: [
    ['Cầm kiểu cán chảo', 'Mặt vợt nằm ngang làm cổ tay khó xoay, cú đánh yếu và hẹp. Dựng mặt vợt đứng rồi mới bắt tay vào cán.',
      { part: 'handle', sai: 'Mặt vợt nằm ngang như cầm cán chảo', dung: 'Mặt vợt dựng đứng, cầm như bắt tay', edit: k => { k.rl += 90; } }],
    ['Duỗi thẳng ngón trỏ dọc cán', 'Ngón trỏ duỗi thẳng làm cổ tay bị khoá, khó vẩy. Để ngón trỏ cong ôm cán, hơi tách khỏi ngón giữa.',
      { part: 'index', sai: 'Ngón trỏ duỗi thẳng dọc cán', dung: 'Ngón trỏ cong, ôm cán như bóp cò', edit: k => { if (k.t >= 2.6) k.ix = 1; } }],
    ['Cầm quá cao, sát cổ vợt', 'Cầm xa đuôi cán thì tay đòn ngắn, đánh không xa. Để đuôi cán nằm ở gốc bàn tay.',
      { part: 'palm', sai: 'Cầm sát cổ vợt, thừa nhiều cán', dung: 'Đuôi cán nằm ở gốc bàn tay', edit: k => { k.gx = .085; } }],
    ['Không đổi cách cầm khi đánh trái tay', 'Giữ nguyên cách cầm thuận tay để đánh trái tay thì mặt vợt lệch, cầu bay yếu. Luôn xoay cán và áp ngón cái.',
      { part: 'thumb', sai: 'Vẫn cầm thuận tay khi đánh trái tay', dung: 'Xoay cán, ngón cái áp phẳng sau cán', edit: k => { if (k.t >= 4.4) { k.th = 0; k.rl = 0; } } }]
  ],
  dr: [
    'Cầm vợt, siết chặt 2 giây rồi thả lỏng, làm 20 lần để quen cảm giác cầm lỏng.',
    'Đổi qua lại thuận tay và trái tay 30 lần mỗi ngày, không nhìn tay.',
    'Tâng cầu xen kẽ mặt thuận tay và mặt trái tay, đếm số lần liên tục không rơi.'
  ],
  anim: {
    grip: true, dur: 9, view: 'grip', dist: .95, poster: 3.3,
    keys: [
      { t: 0, ap: 1, cu: 0, th: 0, rl: 0, lo: .6 },
      { t: .9 },
      { t: 1.8, ap: 0, cu: .15 },
      { t: 2.6, cu: 1 },
      { t: 4.0 },
      { t: 4.5, cu: .72, lo: 1 },
      { t: 5.1, rl: -42, th: .35 },
      { t: 5.6, th: 1, cu: 1, lo: .6 },
      { t: 6.8 },
      { t: 7.25, cu: .72, th: .45, lo: 1 },
      { t: 7.8, rl: 0, th: 0 },
      { t: 8.3, cu: 1, lo: .6 },
      { t: 9 }
    ],
    phases: [[0, 1.8, 'Mở bàn tay'], [1.8, 2.7, 'Bắt tay vào cán'], [2.7, 4.4, 'Cầm thuận tay'], [4.4, 5.65, 'Xoay cán'], [5.65, 7.0, 'Cầm trái tay'], [7.0, 9, 'Về thuận tay']],
    focus: [
      { t: [.25, 1.6], part: 'palm', label: 'Mở bàn tay như sắp bắt tay' },
      { t: [2.8, 3.35], part: 'vshape', label: 'Ngón cái và ngón trỏ tạo chữ V' },
      { t: [3.4, 4.0], part: 'fingers', label: 'Ba ngón còn lại ôm nhẹ cán' },
      { t: [4.55, 5.5], part: 'handle', label: 'Xoay cán một góc nhỏ', spin: 1 },
      { t: [5.7, 6.7], part: 'thumb', label: 'Ngón cái áp phẳng lên mặt rộng sau cán' },
      { t: [7.25, 8.0], part: 'handle', label: 'Xoay ngược về cầm thuận tay', spin: -1 }
    ]
  }
},
{
  id: 'tu-the-chuan-bi', lv: 1, n: 'Tư thế chuẩn bị', en: 'Ready stance',
  s: 'Đứng thấp, hai chân rộng bằng vai, vợt giơ trước người, nhún bật trước khi đối thủ đánh.',
  grip: ['Cầm vợt thuận tay, kiểu bắt tay', 'Cầm như bắt tay: ngón cái và ngón trỏ tạo hình chữ V trên cạnh cán vợt, ba ngón còn lại ôm nhẹ. Cầm lỏng để đổi nhanh sang cầm trái tay khi cầu sang bên trái.'],
  after: { h: 'Giữ tư thế, sẵn sàng di chuyển', d: 'Tiếp đất bằng mũi chân rồi lao ngay về phía cầu. Đánh xong mỗi cú đều quay về tư thế này ở giữa sân.', t: 2.6 },
  steps: [
    { p: 0, h: 'Đứng tự nhiên', d: 'Đứng ở giữa sân, người thả lỏng, vợt cầm hờ trong tay.' },
    { p: 1, h: 'Mở chân rộng bằng vai', d: 'Bước chân ra hai bên, rộng hơn vai một chút. Chân thuận (chân phải với người thuận tay phải) hơi lùi sau.' },
    { p: 2, h: 'Hạ trọng tâm, giơ vợt', d: 'Chùng gối, hơi đổ người về trước, dồn trọng lượng lên mũi chân. Giơ vợt trước ngực, đầu vợt cao ngang mặt, tay trái giơ lên giữ thăng bằng.' },
    { p: 3, h: 'Nhún bật (split step)', d: 'Đúng lúc đối thủ chạm cầu, bật nhẹ khỏi mặt đất rồi tiếp đất với hai chân rộng hơn. Cú nhún giúp bạn lao đi hướng nào cũng nhanh.' }
  ],
  err: [
    ['Đứng thẳng, gối không chùng', 'Chân cứng thì xuất phát chậm. Luôn giữ gối hơi gập như sắp ngồi xuống ghế.',
      { part: 'legs', sai: 'Gối thẳng, người đứng cao', dung: 'Gối chùng, trọng tâm thấp', edit: k => { if (k.t >= 1.1) { k.py = Math.min(k.py + .12, .93 + k.fl[1]); k.ln = 3; } } }],
    ['Buông vợt xuống thấp', 'Vợt để dưới thắt lưng thì không kịp đỡ cầu nhanh. Giữ đầu vợt ngang mặt.',
      { part: 'armR', sai: 'Vợt buông dưới thắt lưng', dung: 'Vợt trước ngực, đầu vợt ngang mặt', edit: k => { if (k.t >= 1.7) { k.rh = [.3, .85, -.2]; k.rd = [.3, -.4, -.85]; k.rf = [1, 0, 0]; k.re = [1, -1, .6]; } } }],
    ['Nhún quá sớm hoặc quá muộn', 'Nhún bật phải trùng lúc đối thủ đánh. Quá sớm thì đã tiếp đất khi cầu bay tới, quá muộn thì mất nhịp.',
      { part: 'feet', sai: 'Nhún xong rồi đối thủ mới đánh', dung: 'Nhún đúng lúc đối thủ chạm cầu', shuttle: { t0: 2.95 } }]
  ],
  dr: [
    'Đứng trước gương giữ tư thế chuẩn bị 30 giây, nghỉ 15 giây, làm 5 lần.',
    'Nhờ bạn đứng đối diện giơ tay chỉ hướng; bạn nhún bật rồi bước một bước theo hướng đó, làm 20 lần.'
  ],
  anim: {
    dur: 3.3, view: 'front', dist: 4.6,
    shuttle: { noHit: true, t0: 2.2, from: [.4, 2.5, -3.4], tin: 1.05, to: [-1.5, 0, 5.3] },
    phases: [[0, .5, 'Đứng tự nhiên'], [.5, 1.1, 'Mở chân'], [1.1, 2.1, 'Hạ trọng tâm'], [2.1, 3.3, 'Nhún bật']],
    focus: [
      { t: [0, .45], part: 'wrist', label: 'Cầm vợt kiểu bắt tay, cầm lỏng' },
      { t: [.6, 1.1], part: 'feet', label: 'Hai chân rộng hơn vai' },
      { t: [1.3, 2.0], part: 'legs', label: 'Khuỵu gối, hạ thấp trọng tâm' },
      { t: [2.2, 2.75], part: 'feet', label: 'Nhún bật trên mũi chân' },
      { t: [2.85, 3.3], part: 'armR', label: 'Vợt giữ trước ngực, đầu vợt ngang mặt' }
    ],
    keys: [
      { t: 0, pos: [.2, 3.6], py: .93, ln: 3, fl: [-.14, 0, 0], fr: [.14, 0, .02], rh: [.24, .9, -.12], rd: [.25, -.35, -.9], rf: [1, 0, 0], re: [1, -1, .6], lh: [-.24, .86, -.02], le: [-1, -1, .4] },
      { t: .5 },
      { t: .8, fr: [.22, .06, .06], py: .92 },
      { t: 1.1, fl: [-.29, 0, -.08], fr: [.3, 0, .1], py: .91 },
      { t: 1.7, py: .8, ln: 14, rh: [.27, 1.16, -.4], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.27, 1.08, -.34], le: [-1, -1, .2] },
      { t: 2.1, py: .81 },
      { t: 2.35, py: .9, ln: 10, fl: [-.26, .08, -.06], fr: [.27, .08, .08] },
      { t: 2.6, py: .77, ln: 16, fl: [-.36, 0, -.1], fr: [.37, 0, .12] },
      { t: 3.3, py: .79 }
    ]
  }
},
{
  id: 'buoc-chan', lv: 1, n: 'Bước chân cơ bản', en: 'Footwork',
  s: 'Bước đệm, bước chặn và quay về giữa sân sau mỗi cú đánh.',
  after: { h: 'Luôn quay về giữa sân', d: 'Sau mỗi cú đánh, về điểm giữa sân (lệch về sau một chút) và nhún bật chờ cú tiếp theo.', t: 4.8 },
  steps: [
    { p: 0, h: 'Nhún bật ở giữa sân', d: 'Đứng giữa sân ở tư thế chuẩn bị, nhún bật đúng lúc đối thủ chạm cầu để sẵn sàng lao đi hướng nào cũng được.' },
    { p: 1, h: 'Lên lưới bằng bước đệm', d: 'Chân trái đuổi theo chân phải (bước đệm) để lao nhanh lên góc lưới, không bắt chéo chân.' },
    { p: 2, h: 'Bước chặn', d: 'Bước dài cuối cùng bằng chân phải, gót chạm sàn trước, gối không vượt quá mũi chân. Vợt đưa ra trước.' },
    { p: 3, h: 'Về giữa', d: 'Đẩy mạnh chân phải để lùi về giữa sân bằng những bước nhỏ, mặt luôn hướng về lưới.' },
    { p: 5, h: 'Lùi cuối sân', d: 'Xoay người nghiêng, lùi bằng bước đệm về góc cuối sân. Đến nơi thì giương vợt sẵn sàng đánh.' },
    { p: 6, h: 'Về giữa, sẵn sàng', d: 'Đánh xong về ngay giữa sân và nhún bật chờ cú tiếp theo.' }
  ],
  err: [
    ['Đứng chờ bằng gót chân', 'Dồn trọng lượng lên gót thì xuất phát chậm. Luôn nhún trên mũi chân.'],
    ['Gối vượt quá mũi chân khi bước chặn', 'Dễ chấn thương gối. Bước dài hơn, để cẳng chân gần thẳng đứng trên bàn chân.',
      { part: 'legR', sai: 'Bước ngắn, gối đổ quá mũi chân', dung: 'Bước dài, cẳng chân thẳng đứng', edit: k => { if (k.t === 1.15 || k.t === 1.5) { k.fr = [.3, 0, -.5]; k.py = .7; k.pc = [0, -.16]; } } }],
    ['Không về giữa sau mỗi cú đánh', 'Đứng lại ở góc sân thì để trống cả sân. Đánh xong phải lùi về giữa ngay.',
      { part: 'feet', sai: 'Đứng lại ở góc lưới', dung: 'Về ngay giữa sân', edit: k => { if (k.t >= 2.0 && k.t <= 2.72) k.pos = [1.25, 2.45]; } }]
  ],
  dr: [
    'Đặt 6 chiếc cốc ở 6 góc sân, chạy từ giữa sân chạm từng cốc rồi về giữa, 3 vòng.',
    'Tập nhún bật và bước đệm theo nhịp vỗ tay của bạn tập, 4 hiệp × 30 giây.'
  ],
  anim: {
    dur: 5.4, view: 'top', dist: 7, prints: true, poster: 1.3,
    keys: [
      { t: 0, pos: [.1, 3.8], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: .25, py: .9, fl: [-.28, .06, -.05], fr: [.28, .06, .05] },
      { t: .42, py: .8, fl: [-.34, 0, -.05], fr: [.34, 0, .05] },
      { t: .75, pos: [.7, 3.2], yaw: -20, py: .82 },
      { t: 1.15, pos: [1.25, 2.45], yaw: -25, py: .72, ln: 22, fr: [.32, 0, -.78], fl: [-.26, 0, .35], rh: [.4, 1.0, -.7], rd: [.35, .25, -.9], rf: [0, .8, -.6] },
      { t: 1.5 },
      { t: 2.0, pos: [.6, 3.3], yaw: -10, py: .82, ln: 14, fr: [.28, 0, .05], fl: [-.28, 0, -.05], rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1] },
      { t: 2.35, pos: [.1, 3.8], yaw: 0, py: .84 },
      { t: 2.55, py: .9, fl: [-.28, .06, -.05], fr: [.28, .06, .05] },
      { t: 2.72, py: .8, fl: [-.34, 0, -.05], fr: [.34, 0, .05] },
      { t: 3.15, pos: [.6, 4.5], yaw: -60, py: .84, fl: [-.3, 0, -.05], fr: [.3, 0, .05] },
      { t: 3.55, pos: [1.2, 5.35], yaw: -85, py: .86, ln: -2, rh: [.34, 1.47, .14], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.72, -.36], le: [-1, -.5, 0], fl: [-.4, 0, -.04], fr: [.32, 0, .1] },
      { t: 3.8 },
      { t: 4.4, pos: [.5, 4.4], yaw: -30, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2] },
      { t: 4.8, pos: [.1, 3.8], yaw: 0, fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: 5.4 }
    ],
    phases: [[0, .45, 'Nhún bật'], [.45, 1.15, 'Lên lưới'], [1.15, 1.55, 'Bước chặn'], [1.55, 2.45, 'Về giữa'], [2.45, 2.75, 'Nhún bật'], [2.75, 3.6, 'Lùi cuối sân'], [3.6, 4.8, 'Về giữa'], [4.8, 5.4, 'Sẵn sàng']],
    focus: [
      { t: [.12, .42], part: 'feet', label: 'Nhún bật trên mũi chân' },
      { t: [.5, 1.08], part: 'feet', label: 'Bước đệm: chân trái đuổi chân phải' },
      { t: [1.15, 1.5], part: 'legR', label: 'Bước chặn: gót chạm trước, gối trên mũi chân' },
      { t: [2.8, 3.5], part: 'feet', label: 'Xoay người, lùi bằng bước đệm' },
      { t: [4.0, 4.8], part: 'feet', label: 'Về ngay giữa sân' }
    ]
  }
},
{
  id: 'giao-thap', lv: 1, n: 'Giao cầu thấp', en: 'Short serve',
  s: 'Giao cầu trái tay sát lưới, rơi ngay sau vạch giao cầu gần của đối thủ.',
  grip: ['Cầm vợt trái tay, cầm ngắn', 'Cầm trái tay, tay hơi nhích lên gần cổ vợt cho dễ kiểm soát. Ngón cái áp sau cán để đẩy cầu.'],
  after: { h: 'Giơ vợt trước lưới', d: 'Giao xong giơ vợt lên ngang lưới, nhích lên một chút. Đối thủ hay đẩy hoặc bỏ nhỏ lại ngay.', t: 1.6 },
  steps: [
    { p: 0, h: 'Đứng gần vạch giao cầu', d: 'Đứng sau vạch giao cầu gần khoảng nửa mét, gần vạch giữa. Chân phải trước, chân trái sau, hai chân luôn chạm sàn khi giao.' },
    { p: 1, h: 'Cầm cầu trước mặt vợt', d: 'Tay trái cầm lông cầu, đặt quả cầu ngay trước mặt vợt, đầu cầu chúc xuống. Đầu vợt chúc xuống dưới.' },
    { p: 2, h: 'Thả cầu, đẩy nhẹ', d: 'Thả cầu và đẩy vợt về trước một đoạn ngắn bằng ngón cái. Chạm cầu thấp, trước bụng, không vung mạnh. Theo luật, khi đã bắt đầu đưa vợt thì vợt phải đi liên tục về trước, không được dừng giữa chừng.' },
    { p: 3, h: 'Lên lưới sẵn sàng', d: 'Giơ vợt lên trước lưới ngay sau khi giao, sẵn sàng chặn cầu đối thủ đẩy lại.' }
  ],
  err: [
    ['Đẩy quá mạnh', 'Cầu bay cao qua lưới, đối thủ đập ngay. Chỉ đẩy nhẹ bằng ngón cái để cầu đi sát mép lưới.',
      { part: 'wrist', sai: 'Đẩy mạnh, cầu bay cao qua lưới', dung: 'Đẩy nhẹ, cầu sát mép lưới', shuttle: { to: [-1.3, 0, -4.3], tout: 1.05 } }],
    ['Chạm cầu cao quá 1,15 m', 'Theo luật, lúc chạm cầu toàn bộ quả cầu phải thấp hơn 1,15 m tính từ mặt sân. Giữ cầu và vợt thấp, trước bụng.',
      { part: 'armR', sai: 'Chạm cầu ngang ngực, phạm luật', dung: 'Chạm cầu thấp, trước bụng', edit: k => { if (k.t >= .6 && k.t <= 1.35) { k.rh = [k.rh[0], k.rh[1] + .28, k.rh[2]]; k.lh = [k.lh[0], k.lh[1] + .28, k.lh[2]]; } } }],
    ['Nhấc chân khi giao cầu', 'Một phần của hai bàn chân phải chạm sàn cho tới khi giao xong. Đứng vững, chỉ dùng tay.',
      { part: 'feet', sai: 'Nhấc chân sau lên khi giao', dung: 'Hai chân chạm sàn', edit: k => { if (k.t >= .95 && k.t <= 1.35) k.fl = [k.fl[0], .12, k.fl[2]]; } }]
  ],
  dr: [
    'Giao 20 quả vào ô giao cầu, đặt một chiếc khăn ngay sau vạch giao cầu gần làm đích.',
    'Căng một sợi dây cao hơn lưới 10 cm, tập giao cho cầu bay lọt giữa lưới và sợi dây.'
  ],
  anim: {
    dur: 3, view: 'q', dist: 4.6, poster: 1.1, opp: { pos: [-.9, -2.75] },
    keys: [
      { t: 0, pos: [.35, 2.55], yaw: 0, py: .9, ln: 12, fl: [-.2, 0, .16], fr: [.17, 0, -.2], rh: [.1, 1.05, -.3], rd: [-.3, .6, -.75], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.25, 1.05, -.3], le: [-1, -1, .2] },
      { t: .6, rh: [.04, 1.0, -.28], rd: [-.72, -.25, -.65], rf: [-.2, .1, -1], re: [1, 0, .3], lh: [-.3, .98, -.5], le: [-1, -.6, .4] },
      { t: .95, rh: [.06, .99, -.2] },
      { t: 1.12, rh: [0, 1.01, -.36] },
      { t: 1.35, rh: [-.02, 1.06, -.44], rd: [-.6, .15, -.78], lh: [-.25, 1.05, -.3], le: [-1, -1, .2] },
      { t: 1.9, pos: [.3, 2.4], py: .86, rh: [.2, 1.3, -.38], rd: [0, .92, -.38], rf: [0, .2, -1], re: [1, -1, .3] },
      { t: 3 }
    ],
    shuttle: { serve: true, td: 1.05, tc: 1.12, to: [-.95, 0, -2.3], tout: .95 },
    phases: [[0, .6, 'Đứng chuẩn bị'], [.6, .98, 'Cầm cầu'], [.98, 1.35, 'Đẩy cầu'], [1.35, 3, 'Lên lưới']],
    focus: [
      { t: [.12, .55], part: 'feet', label: 'Chân phải trước, hai chân chạm sàn' },
      { t: [.62, .95], part: 'armL', label: 'Cầm cầu ngay trước mặt vợt' },
      { t: [.98, 1.22], part: 'wrist', label: 'Đẩy nhẹ, chạm cầu dưới 1,15 m' },
      { t: [1.5, 2.0], part: 'armR', label: 'Giơ vợt lên trước lưới' }
    ]
  }
},
{
  id: 'giao-cao', lv: 1, n: 'Giao cầu cao sâu', en: 'High serve',
  s: 'Đẩy cầu lên cao, rơi thẳng đứng ở cuối sân đối thủ.',
  grip: ['Cầm vợt thuận tay', 'Cầm kiểu bắt tay, cầm gần đuôi cán để vung được dài và mạnh.'],
  after: { h: 'Về giữa sân, sẵn sàng', d: 'Cầu bay cao cho bạn thời gian về giữa sân. Giơ vợt lên, nhún bật khi đối thủ chạm cầu.', t: 1.85 },
  steps: [
    { p: 0, h: 'Đứng nghiêng', d: 'Đứng cách vạch giao cầu gần khoảng 1 m, gần vạch giữa. Chân trái trước, vai trái hướng về lưới, trọng tâm dồn lên chân phải.' },
    { p: 1, h: 'Cầm cầu, đưa vợt ra sau', d: 'Tay trái cầm cầu ngang ngực phía trước. Tay phải đưa vợt ra sau, đầu vợt hướng lên.' },
    { p: 2, h: 'Thả cầu, vung vợt', d: 'Thả cầu rơi tự do rồi vung vợt từ sau ra trước, chuyển trọng tâm từ chân phải sang chân trái. Chạm cầu thấp hơn 1,15 m (khoảng ngang thắt lưng), phía trước chân trái.' },
    { p: 3, h: 'Theo đà lên cao', d: 'Vợt vung tiếp lên phía vai trái, mặt vợt hướng lên để cầu bay thật cao.' },
    { p: 4, h: 'Về giữa sân', d: 'Giao xong lùi về giữa sân, giơ vợt chờ cú đánh từ cuối sân đối thủ.' }
  ],
  err: [
    ['Cầu không đủ sâu', 'Cầu rơi giữa sân là đối thủ đập ngay. Vung dài từ sau ra trước, theo đà lên cao để cầu bay tới cuối sân.',
      { part: 'armR', sai: 'Vung ngắn, cầu rơi giữa sân', dung: 'Vung dài, cầu rơi cuối sân', edit: k => { if (k.t === 1.55) { k.rh = [.14, 1.1, -.5]; k.rd = [.05, .5, -.85]; } }, shuttle: { to: [-1.1, 0, -4.0], tout: 1.5 } }],
    ['Không chuyển trọng tâm', 'Đứng cứng một chỗ thì chỉ có lực tay. Dồn trọng tâm từ chân phải sang chân trái khi vung.',
      { part: 'hips', sai: 'Người đứng yên, chỉ dùng tay', dung: 'Xoay hông, dồn trọng tâm lên chân trước', edit: k => { if (k.t >= 1.0 && k.t <= 1.6) { k.yaw = -40; k.pc = [0, .03]; } }, shuttle: { to: [-1.1, 0, -4.6], tout: 1.6 } }],
    ['Tung cầu lên rồi mới đánh', 'Tung cầu làm điểm rơi khó đoán, dễ đánh trượt. Chỉ cần thả tay cho cầu rơi tự do.']
  ],
  dr: [
    'Giao 20 quả, đặt đích ở vùng giữa hai đường biên cuối sân đối thủ.',
    'Tập riêng động tác thả cầu và vung vợt không cầu trước gương, 3 hiệp × 15 lần.'
  ],
  anim: {
    dur: 3.4, view: 'q', dist: 5, poster: 1.25, opp: { pos: [-.9, -3.6] },
    keys: [
      { t: 0, pos: [.55, 3.4], yaw: -40, py: .88, ln: 6, fl: [-.18, 0, -.28], fr: [.3, 0, .22], rh: [.3, 1.15, -.1], rd: [.3, .85, .3], rf: [1, 0, 0], re: [1, -.6, .3], lh: [.05, 1.3, -.5], le: [-1, -.6, .3] },
      { t: .7, rh: [.36, 1.12, .22], rd: [.25, .75, .6], re: [1, -.2, .4] },
      { t: 1.1, rh: [.34, .95, .12], rd: [.35, -.6, .7], re: [.6, -.6, .3] },
      { t: 1.3, yaw: -20, pc: [0, -.04], rh: [.26, .86, -.3], rd: [.15, -.3, -.94], rf: [0, .55, -1], re: [.8, -.8, .2] },
      { t: 1.55, yaw: -5, rh: [-.12, 1.5, -.32], rd: [-.35, .88, .2], rf: [-.2, .2, -1], re: [1, -.2, .2], lh: [-.32, 1.15, -.1], le: [-1, -1, .2], fl: [-.2, 0, -.28], fr: [.22, .05, .05] },
      { t: 2.3, pos: [.25, 3.7], yaw: 0, py: .85, ln: 12, pc: [0, 0], rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: 3.4 }
    ],
    shuttle: { serve: true, td: 1.0, tc: 1.3, to: [-1.2, 0, -6.35], tout: 1.95 },
    phases: [[0, .75, 'Đứng nghiêng'], [.75, 1.05, 'Thả cầu'], [1.05, 1.38, 'Vung vợt'], [1.38, 1.8, 'Theo đà'], [1.8, 3.4, 'Về giữa']],
    focus: [
      { t: [.1, .7], part: 'feet', label: 'Chân trái trước, vai trái hướng lưới' },
      { t: [.75, 1.0], part: 'armL', label: 'Thả cầu rơi tự do' },
      { t: [1.05, 1.25], part: 'hips', label: 'Xoay hông, dồn trọng tâm lên chân trước', spin: -1 },
      { t: [1.27, 1.4], part: 'armR', label: 'Chạm cầu dưới 1,15 m, trước chân trái' },
      { t: [1.45, 1.75], part: 'armR', label: 'Vợt theo đà lên vai trái' }
    ]
  }
},
{
  id: 'phong-cau', lv: 1, n: 'Phông cầu thuận tay', en: 'Forehand clear',
  s: 'Đánh cầu từ cuối sân mình bay cao và sâu sang cuối sân đối thủ, cho mình thời gian về giữa.',
  grip: ['Cầm vợt thuận tay, cầm lỏng', 'Cầm kiểu bắt tay, lòng bàn tay không áp sát cán. Lúc giương vợt và thả vợt cầm thật lỏng, chỉ siết các ngón tay ngay lúc chạm cầu để có lực.'],
  after: { h: 'Vợt về trước ngực, lùi về giữa sân', d: 'Vợt theo đà xuống bên trái người rồi đưa ngay lên trước ngực, đầu vợt ngang mặt. Lùi về giữa sân bằng bước đệm và nhún bật chờ cú tiếp theo.', t: 1.85 },
  steps: [
    { p: 0, h: 'Nhún bật, quay người', d: 'Thấy cầu bay cao về cuối sân, nhún bật rồi xoay người nghiêng, vai trái hướng về lưới.' },
    { p: 1, h: 'Lùi về sau cầu', d: 'Lùi bằng bước đệm (bước chân phải ra sau, chân trái đuổi theo) để cầu rơi ở phía trước vai phải.' },
    { p: 2, h: 'Giương vợt', d: 'Tay trái giơ cao chỉ vào cầu để căn khoảng cách. Tay phải đưa khuỷu lên ngang vai, vợt giơ sau đầu. Trọng tâm dồn lên chân phải phía sau.' },
    { p: 3, h: 'Thả vợt ra sau lưng', d: 'Ngay trước khi vung, thả lỏng cổ tay để đầu vợt rơi xuống sau lưng. Khoảng cách vung càng dài, cú đánh càng mạnh.' },
    { p: 4, h: 'Vung và chạm cầu ở điểm cao nhất', d: 'Xoay hông và ngực về phía lưới, kéo tay trái xuống, duỗi thẳng tay phải. Chạm cầu cao nhất có thể, hơi ra trước vai phải, mặt vợt hướng lên trên và về trước.' },
    { p: 5, h: 'Theo đà và về giữa', d: 'Vợt vung tiếp xuống phía bên trái người, chân phải bước lên trước. Rồi lùi nhanh về giữa sân, giơ vợt chuẩn bị.' }
  ],
  err: [
    ['Đứng thẳng mặt vào lưới khi đánh', 'Không xoay người thì chỉ dùng lực tay, cầu không đi sâu. Luôn đứng nghiêng, vai trái về lưới trước khi vung.',
      { part: 'hips', sai: 'Mặt vào lưới, chỉ vung tay', dung: 'Người nghiêng, vai trái hướng lưới', edit: k => { if (k.t >= .5 && k.t <= 1.6) { k.yaw *= .15; k.tw *= .3; } }, shuttle: { to: [-.3, 0, -3.6] } }],
    ['Chạm cầu khi cầu đã rơi thấp sau đầu', 'Lùi chưa đủ sâu. Lùi thêm một bước để cầu rơi ở phía trước vai.',
      { part: 'armR', sai: 'Lùi chưa đủ, cầu rơi sau đầu', dung: 'Lùi đủ sâu, cầu ở trước vai', edit: k => { if (k.pos[1] > 4.9) k.pos = [k.pos[0], 4.8]; if (k.t === 1.3) { k.rh = [.24, 1.98, .14]; k.rd = [.05, .88, .48]; k.rf = [0, .9, -.3]; k.ln = -12; } }, shuttle: { to: [-.3, 0, -3.3] } }],
    ['Cầm vợt quá chặt', 'Tay cứng thì cổ tay không vẩy được. Cầm lỏng, chỉ siết chặt đúng lúc chạm cầu.'],
    ['Đánh xong đứng nhìn', 'Cầu phông cao để mình có thời gian về giữa. Đánh xong phải lùi về ngay.',
      { part: 'feet', sai: 'Đánh xong đứng yên cuối sân', dung: 'Đánh xong lùi ngay về giữa sân', edit: k => { if (k.t >= 1.9) { k.pos = [.45, 5.3]; k.rh = [-.2, 1.0, -.3]; k.rd = [-.5, -.6, -.6]; k.rf = [-.5, 0, -1]; k.py = .9; } } }]
  ],
  dr: [
    'Tập vung không cầu trước gương 3 hiệp × 20 lần, chú ý xoay người và thả vợt ra sau lưng.',
    'Nhờ bạn phát cầu cao về cuối sân; bạn phông thẳng sang cuối sân đối diện, 3 hiệp × 15 quả.',
    'Phông qua lại với bạn liên tục, đếm xem được bao nhiêu quả không rơi trước vạch giao cầu xa.'
  ],
  anim: {
    dur: 3.2, view: 'q', dist: 5.2,
    phases: [[0, .35, 'Nhún, quay'], [.35, .85, 'Lùi về'], [.85, 1.05, 'Giương vợt'], [1.05, 1.2, 'Thả vợt'], [1.2, 1.32, 'Chạm cầu'], [1.32, 3.2, 'Theo đà, về giữa']],
    focus: [
      { t: [0, .3], part: 'wrist', label: 'Cầm vợt kiểu bắt tay, cầm lỏng' },
      { t: [.4, .8], part: 'feet', label: 'Lùi bằng bước đệm' },
      { t: [.86, 1.04], part: 'armL', label: 'Tay trái chỉ vào cầu' },
      { t: [1.06, 1.17], part: 'wrist', label: 'Thả lỏng cổ tay, vợt rơi sau lưng' },
      { t: [1.18, 1.27], part: 'hips', label: 'Xoay hông và ngực về lưới', spin: -1 },
      { t: [1.28, 1.38], part: 'wrist', label: 'Duỗi tay, xoay cẳng tay khi chạm cầu', spin: 1 },
      { t: [1.8, 2.2], part: 'armR', label: 'Đưa vợt lên trước ngực, về giữa sân' }
    ],
    shuttle: { tc: 1.3, from: [-.4, 2.4, -3.8], tin: 1.75, to: [-.3, 0, -6.35], tout: 1.8 },
    keys: [
      { t: 0, pos: [.25, 3.7], yaw: 0, py: .84, ln: 12, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], lh: [-.26, 1.06, -.32] },
      { t: .15, py: .9, fl: [-.27, .07, -.05], fr: [.28, .07, .06] },
      { t: .3, py: .82, fl: [-.32, 0, -.06], fr: [.33, 0, .08] },
      { t: .55, pos: [.35, 4.5], yaw: -50, py: .85, fr: [.3, .1, .32], fl: [-.27, 0, -.18], rh: [.33, 1.35, -.05], rd: [.35, .75, .45], rf: [1, 0, 0], re: [1, -.3, .3], lh: [-.38, 1.4, -.3] },
      { t: .85, pos: [.45, 5.3], yaw: -85, py: .86, pc: [.07, 0], tw: -18, ln: -4, fl: [-.4, 0, -.04], fr: [.32, 0, .1], rh: [.34, 1.47, .14], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.72, -.36], le: [-1, -.5, 0] },
      { t: 1.05, tw: -14, rh: [.3, 1.4, .2], rd: [.12, -.85, .45], rf: [1, 0, .2], re: [.5, 1, .3], lh: [-.42, 1.6, -.24] },
      { t: 1.3, yaw: -48, py: .9, pc: [-.04, 0], tw: 10, ln: 6, rh: [.22, 2.13, -.16], rd: [.04, .98, -.22], rf: [0, .55, -1], re: [1, -.1, .3], lh: [-.24, 1.22, .06], le: [-1, -1, .5], fr: [.3, .07, .12] },
      { t: 1.55, yaw: -12, py: .86, tw: 18, ln: 16, rh: [-.26, 1.12, -.36], rd: [-.55, -.55, -.6], rf: [-.5, 0, -1], re: [1, -.6, 0], lh: [-.26, 1.0, .12], fr: [.12, .04, -.28], fl: [-.32, 0, -.02] },
      { t: 1.95, pos: [.38, 4.8], yaw: 0, py: .85, tw: 0, ln: 12, pc: [0, 0], rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: 2.6, pos: [.28, 3.9], py: .84 },
      { t: 3.2 }
    ]
  }
},
{
  id: 'nang-cau', lv: 1, n: 'Nâng cầu cuối sân', en: 'Lift',
  s: 'Hất cầu từ gần lưới lên cao về cuối sân đối thủ khi bị bỏ nhỏ.',
  grip: ['Cầm vợt thuận tay, cầm lỏng', 'Cầm kiểu bắt tay, thả lỏng để cổ tay vẩy được nhanh từ dưới lên.'],
  after: { h: 'Lùi về giữa, chuẩn bị đỡ đập', d: 'Cầu nâng cao nên đối thủ có thể đập. Về giữa sân, hạ thấp người, vợt trước ngực.', t: 2.1 },
  steps: [
    { p: 0, h: 'Nhún bật, đọc cầu', d: 'Thấy đối thủ bỏ nhỏ, nhún bật rồi lao lên góc lưới.' },
    { p: 1, h: 'Lên lưới, bước chặn', d: 'Bước đệm lên lưới, bước cuối bằng chân phải thật dài. Vợt đưa ra trước sớm, chỉ lùi vợt một đoạn ngắn bằng cổ tay. Tay trái duỗi ra sau giữ thăng bằng.' },
    { p: 2, h: 'Hất cầu', d: 'Chạm cầu càng cao càng tốt, trước chân phải. Vung cẳng tay và vẩy cổ tay từ dưới lên, mặt vợt ngửa.' },
    { p: 3, h: 'Theo đà lên cao', d: 'Vợt theo đà lên trên đầu để cầu bay cao và sâu về cuối sân đối thủ.' },
    { p: 4, h: 'Về giữa sân', d: 'Đẩy chân phải lùi về giữa sân, giơ vợt chuẩn bị đỡ cú đập.' }
  ],
  err: [
    ['Cầu không đủ cao, không đủ sâu', 'Cầu rơi giữa sân là đối thủ đập dễ. Vẩy cổ tay mạnh hơn và theo đà lên cao.',
      { part: 'wrist', sai: 'Không theo đà, cầu thấp và ngắn', dung: 'Theo đà lên cao, cầu cao và sâu', edit: k => { if (k.t === 1.5) { k.rh = [.38, .95, -.85]; k.rd = [.15, .2, -.97]; } }, shuttle: { to: [-.4, 0, -4.2], tout: 1.2 } }],
    ['Chạm cầu quá thấp, sát sàn', 'Đợi cầu rơi thấp mới đánh thì khó nâng cao. Lên lưới nhanh để chạm cầu sớm.',
      { part: 'armR', sai: 'Lên chậm, chạm cầu sát sàn', dung: 'Lên nhanh, chạm cầu cao', edit: k => { if (k.t === 1.25) { k.rh = [.42, .55, -.68]; k.rd = [.25, -.55, -.8]; } } }],
    ['Bước chặn bằng chân trái', 'Bước bằng chân trái dễ mất thăng bằng và với không tới. Bước cuối luôn là chân phải (người thuận tay phải).',
      { part: 'legs', sai: 'Bước cuối bằng chân trái', dung: 'Bước cuối bằng chân phải', edit: k => { if (k.t >= 1.05 && k.t <= 1.5) { k.fr = [.28, 0, .3]; k.fl = [-.2, 0, -.7]; } } }]
  ],
  dr: [
    'Bạn tập tung cầu sát lưới, bạn bước chặn và nâng cầu về cuối sân, 3 hiệp × 15 quả.',
    'Tập bước chặn và vung không cầu 20 lần, chú ý gối không vượt quá mũi chân.'
  ],
  anim: {
    dur: 3, view: 'q', dist: 5,
    keys: [
      { t: 0, pos: [.2, 3.7], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: .2, py: .9, fl: [-.28, .06, -.05], fr: [.28, .06, .05] },
      { t: .35, py: .8, fl: [-.34, 0, -.05], fr: [.34, 0, .05] },
      { t: .7, pos: [.75, 3.0], yaw: -20, py: .82 },
      { t: 1.05, pos: [1.15, 2.35], yaw: -25, py: .72, ln: 22, fr: [.32, 0, -.8], fl: [-.26, 0, .35], rh: [.45, .95, -.58], rd: [.5, -.6, .35], rf: [0, .6, -.8], re: [1, -.6, .3], lh: [-.55, 1.05, .35], le: [-1, -.3, .5] },
      { t: 1.25, rh: [.4, .72, -.72], rd: [.2, -.3, -.93], rf: [0, 1, -.35], re: [1, -.8, .2] },
      { t: 1.5, rh: [.2, 1.35, -.65], rd: [-.15, .95, -.25], rf: [0, .3, -1], re: [1, -.6, .3] },
      { t: 2.1, pos: [.6, 3.2], yaw: -10, py: .82, ln: 14, fr: [.28, 0, .05], fl: [-.28, 0, -.05], rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2] },
      { t: 2.5, pos: [.2, 3.7], yaw: 0, py: .84 },
      { t: 3 }
    ],
    shuttle: { tc: 1.25, from: [.8, 2.3, -3.4], tin: 1.55, to: [-.4, 0, -6.3], tout: 1.95 },
    phases: [[0, .4, 'Nhún bật'], [.4, 1.05, 'Lên lưới'], [1.05, 1.3, 'Hất cầu'], [1.3, 1.6, 'Theo đà'], [1.6, 3, 'Về giữa']],
    focus: [
      { t: [.42, .98], part: 'feet', label: 'Bước đệm lên lưới' },
      { t: [1.0, 1.18], part: 'legR', label: 'Bước chặn bằng chân phải' },
      { t: [1.19, 1.32], part: 'wrist', label: 'Vẩy cổ tay từ dưới lên' },
      { t: [1.35, 1.6], part: 'armR', label: 'Theo đà lên cao' },
      { t: [1.9, 2.4], part: 'feet', label: 'Lùi về giữa sân' }
    ]
  }
},
{
  id: 'do-thap-tay', lv: 1, n: 'Đỡ cầu thấp tay', en: 'Underarm return',
  s: 'Dùng cổ tay đỡ những quả cầu rơi thấp ngang hông.',
  grip: ['Cầm vợt thuận tay, cầm ngắn', 'Cầm hơi nhích lên cán để vợt nhẹ, xoay nhanh. Cầm lỏng, siết lúc chạm cầu.'],
  after: { h: 'Rút về tư thế phòng thủ', d: 'Cầu thấp thường đến liên tục. Rút chân về ngay, vợt luôn ở trước ngực, không để vợt rơi xuống thấp.', t: 1.4 },
  steps: [
    { p: 0, h: 'Hạ thấp, nhún bật', d: 'Khi đối thủ tấn công, đứng thấp hơn bình thường, vợt trước ngực, nhún bật đúng lúc đối thủ chạm cầu.' },
    { p: 1, h: 'Bước sang, lùi vợt ngắn', d: 'Bước chân phải sang phía cầu bay tới, đưa vợt ra sau một đoạn ngắn, đầu vợt thấp.' },
    { p: 2, h: 'Vẩy cổ tay', d: 'Chạm cầu ngang hông, phía trước người. Dùng cẳng tay và cổ tay vẩy nhanh, không vung cả cánh tay.' },
    { p: 3, h: 'Theo đà ngắn', d: 'Vợt theo đà lên trước ngực rồi dừng, để kịp đỡ cú tiếp theo.' },
    { p: 4, h: 'Về tư thế phòng thủ', d: 'Rút chân phải về, hạ thấp người, vợt trước ngực.' }
  ],
  err: [
    ['Vung cả cánh tay', 'Vung dài thì chậm, không kịp đỡ cú sau. Chỉ dùng cẳng tay và cổ tay, động tác ngắn.',
      { part: 'armR', sai: 'Vung dài cả cánh tay', dung: 'Vung ngắn bằng cổ tay', edit: k => { if (k.t === .75) { k.rh = [.55, 1.05, .35]; k.rd = [.5, .4, .75]; } if (k.t === 1.2) { k.rh = [-.2, 1.45, -.45]; k.rd = [-.5, .8, -.2]; } } }],
    ['Đứng thẳng người', 'Cầu thấp ngang hông mà đứng cao thì phải cúi vợt xuống, mặt vợt không vững. Hạ thấp trọng tâm.',
      { part: 'legs', sai: 'Đứng cao, chân thẳng', dung: 'Hạ thấp, gối chùng', edit: k => { k.py = Math.min(k.py + .12, .94); k.ln = 4; } }],
    ['Không bước chân', 'Đứng yên với tay thì mất thăng bằng, cầu đi yếu. Luôn bước chân phải về phía cầu.',
      { part: 'feet', sai: 'Đứng yên, chỉ với tay', dung: 'Bước chân phải sang phía cầu', edit: k => { if (k.t >= .75 && k.t <= 1.2) { k.pos = [.1, 3.8]; k.fr = [.32, 0, .05]; k.fl = [-.32, 0, -.05]; k.sb = 12; } } }]
  ],
  dr: [
    'Bạn tập đứng cách 3 m ném cầu ngang hông hai bên, bạn đỡ trả lại, 3 hiệp × 20 quả.',
    'Tập vẩy cổ tay với vợt trước gương, 3 hiệp × 20 lần.'
  ],
  anim: {
    dur: 2.6, view: 'q', dist: 5,
    keys: [
      { t: 0, pos: [.1, 3.8], yaw: 0, py: .82, ln: 16, rh: [.27, 1.15, -.38], rd: [.15, .85, -.45], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.08, -.3], le: [-1, -1, .2], fl: [-.32, 0, -.05], fr: [.32, 0, .05] },
      { t: .25, py: .86, fl: [-.32, .05, -.05], fr: [.32, .05, .05] },
      { t: .4, py: .78, fl: [-.36, 0, -.05], fr: [.36, 0, .05] },
      { t: .75, pos: [.45, 3.75], yaw: -30, py: .74, ln: 14, fr: [.5, 0, -.3], fl: [-.3, 0, .08], rh: [.5, .9, .05], rd: [.6, -.2, .75], rf: [0, .5, -.8], re: [1, -.5, .3] },
      { t: .95, rh: [.5, .82, -.3], rd: [.4, -.1, -.9], rf: [0, .6, -.8], re: [1, -.7, .2] },
      { t: 1.2, rh: [.25, 1.15, -.5], rd: [-.1, .9, -.4], rf: [0, .3, -1], re: [1, -1, .3] },
      { t: 1.8, pos: [.1, 3.8], yaw: 0, py: .82, ln: 16, fr: [.32, 0, .05], fl: [-.32, 0, -.05], rh: [.27, 1.15, -.38], rd: [.15, .85, -.45], rf: [0, .2, -1] },
      { t: 2.6 }
    ],
    shuttle: { tc: .95, from: [-.4, 2.6, -3.6], tin: .85, to: [.3, 0, -5.6], tout: 1.6 },
    phases: [[0, .45, 'Nhún bật'], [.45, .8, 'Bước sang, lùi vợt'], [.8, 1.0, 'Vẩy cổ tay'], [1.0, 1.3, 'Theo đà'], [1.3, 2.6, 'Về tư thế']],
    focus: [
      { t: [.15, .42], part: 'legs', label: 'Hạ thấp, nhún bật' },
      { t: [.48, .78], part: 'legR', label: 'Bước chân phải sang phía cầu' },
      { t: [.8, .98], part: 'wrist', label: 'Vẩy cổ tay, chạm cầu ngang hông' },
      { t: [1.0, 1.28], part: 'armR', label: 'Vợt dừng trước ngực' }
    ]
  }
},

/* ===================== TRUNG CẤP ===================== */
{
  id: 'dap-cau', lv: 2, n: 'Đập cầu thuận tay', en: 'Smash',
  s: 'Cú tấn công mạnh nhất: đánh cầu cắm xuống thật nhanh và dốc sang sân đối thủ.',
  grip: ['Cầm vợt thuận tay, siết lúc chạm cầu', 'Giống phông cầu: cầm kiểu bắt tay, thả lỏng khi giương vợt. Ngay lúc chạm cầu siết các ngón tay và vẩy cổ tay để úp mặt vợt xuống.'],
  after: { h: 'Vợt lên trước ngực, sẵn sàng lên lưới', d: 'Vợt theo đà xuống bên trái người rồi đưa ngay lên trước ngực. Đối thủ thường chỉ đỡ được cầu ngắn sát lưới, nên tiến lên một bước, giữ vợt cao để chặn cầu.', t: 1.65 },
  steps: [
    { p: 0, h: 'Nhún bật, quay người', d: 'Thấy đối thủ nâng cầu lên cao, nhún bật rồi xoay người nghiêng, vai trái hướng về lưới.' },
    { p: 1, h: 'Vào vị trí ở sau cầu', d: 'Lùi để cầu rơi ở phía trước vai phải, xa hơn một chút so với khi phông cầu. Cầu càng ở trước, góc đập càng dốc.' },
    { p: 2, h: 'Giương vợt, dồn lực chân sau', d: 'Tay trái chỉ vào cầu, khuỷu tay phải nâng ngang vai, trọng tâm dồn lên chân phải. Ngực xoay ra sau để lấy đà.' },
    { p: 3, h: 'Thả vợt ra sau lưng', d: 'Thả lỏng cổ tay cho đầu vợt rơi sâu ra sau lưng, giống phông cầu nhưng nhanh và dứt khoát hơn.' },
    { p: 4, h: 'Vung mạnh, chạm cầu trước mặt', d: 'Bật chân sau, xoay hông và ngực thật nhanh về phía lưới, duỗi tay rồi vẩy cổ tay (xoay cẳng tay vào trong). Chạm cầu ở trước vai, mặt vợt úp xuống.' },
    { p: 5, h: 'Theo đà xuống và lên lưới', d: 'Vợt vung mạnh xuống phía trái người, người đổ về trước, chân phải bước lên. Sẵn sàng tiến lên chặn quả trả lại gần lưới.' }
  ],
  err: [
    ['Chạm cầu ở trên đầu hoặc sau đầu', 'Cầu sẽ bay ngang chứ không cắm xuống. Đứng lùi thêm để chạm cầu ở trước vai.',
      { part: 'armR', sai: 'Chạm cầu trên đầu, cầu bay ngang', dung: 'Chạm cầu trước vai, cầu cắm xuống', edit: k => { if (k.pos[1] > 4.6) k.pos = [k.pos[0], 4.55]; if (k.t === 1.2) { k.rh = [.22, 2.06, .06]; k.rd = [.04, .96, .26]; k.rf = [0, .3, -1]; k.ln = -2; } }, shuttle: { to: [-.5, 0, -5.4], tout: .85 } }],
    ['Chỉ dùng lực tay', 'Lực đập đến từ chân, hông, ngực rồi mới tới tay và cổ tay. Tập xoay người trước, tay theo sau.',
      { part: 'hips', sai: 'Hông, ngực đứng yên, chỉ vung tay', dung: 'Xoay hông, ngực trước rồi tay mới vung', edit: k => { if (k.t >= .8 && k.t <= 1.45) { k.yaw = -80; k.tw = -12; k.ln = 6; } }, shuttle: { to: [-.55, 0, -4.4], tout: .8 } }],
    ['Mặt vợt ngửa lên khi chạm cầu', 'Cầu bay lên thành phông. Úp mặt vợt xuống bằng cách vẩy cổ tay đúng lúc chạm.',
      { part: 'wrist', sai: 'Mặt vợt ngửa, cầu bay lên cao', dung: 'Úp mặt vợt, cầu cắm xuống', edit: k => { if (k.t === 1.2) { k.rd = [.04, .98, -.2]; k.rf = [0, .75, -.6]; } }, shuttle: { to: [-.4, 0, -5.9], tout: 1.6 } }],
    ['Đập xong đứng yên', 'Đối thủ hay chặn cầu ngắn sát lưới. Đập xong phải tiến lên ngay.',
      { part: 'feet', sai: 'Đập xong đứng yên cuối sân', dung: 'Đập xong tiến lên, giơ vợt chặn lưới', edit: k => { if (k.t >= 1.8) { k.pos = [.42, 4.95]; k.rh = [-.25, 1.0, -.35]; k.rd = [-.45, -.7, -.5]; k.rf = [-.5, -.2, -1]; k.py = .88; } } }]
  ],
  dr: [
    'Tập vung đập không cầu 3 hiệp × 15 lần, tập trung vào thứ tự: chân → hông → ngực → tay → cổ tay.',
    'Nhờ bạn phát cầu cao vừa phải tới giữa sân; bạn đập thẳng xuống, 3 hiệp × 12 quả.',
    'Đập xong tiến lên lưới chạm vào lưới bằng vợt rồi lùi về, 3 hiệp × 8 lần.'
  ],
  anim: {
    dur: 2.8, view: 'q', dist: 5.2,
    phases: [[0, .3, 'Nhún, quay'], [.3, .8, 'Vào vị trí'], [.8, 1.0, 'Giương vợt'], [1.0, 1.13, 'Thả vợt'], [1.13, 1.22, 'Chạm cầu'], [1.22, 2.8, 'Theo đà']],
    focus: [
      { t: [0, .28], part: 'wrist', label: 'Cầm vợt kiểu bắt tay, cầm lỏng' },
      { t: [.82, .98], part: 'armL', label: 'Tay trái chỉ vào cầu' },
      { t: [1.0, 1.09], part: 'legR', label: 'Bật chân sau' },
      { t: [1.1, 1.17], part: 'hips', label: 'Xoay hông thật nhanh', spin: -1 },
      { t: [1.18, 1.27], part: 'wrist', label: 'Vẩy cổ tay, úp mặt vợt xuống', spin: 1 },
      { t: [1.36, 1.6], part: 'legR', label: 'Chân phải bước lên' },
      { t: [1.65, 2.0], part: 'armR', label: 'Vợt lên trước ngực, sẵn sàng chặn lưới' }
    ],
    shuttle: { tc: 1.2, from: [-.2, .9, -2.2], tin: 1.85, to: [-.55, 0, -3.1], tout: .48 },
    keys: [
      { t: 0, pos: [.25, 3.6], yaw: 0, py: .84, ln: 12, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], lh: [-.26, 1.06, -.32] },
      { t: .14, py: .9, fl: [-.27, .07, -.05], fr: [.28, .07, .06] },
      { t: .28, py: .82, fl: [-.32, 0, -.06], fr: [.33, 0, .08] },
      { t: .5, pos: [.33, 4.3], yaw: -50, py: .85, fr: [.3, .1, .3], fl: [-.27, 0, -.18], rh: [.33, 1.35, -.05], rd: [.35, .75, .45], rf: [1, 0, 0], re: [1, -.3, .3], lh: [-.38, 1.45, -.3] },
      { t: .8, pos: [.42, 4.95], yaw: -88, py: .84, pc: [.09, 0], tw: -24, ln: -6, fl: [-.42, 0, -.04], fr: [.33, 0, .12], rh: [.35, 1.47, .15], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.74, -.4], le: [-1, -.4, 0] },
      { t: 1.0, tw: -18, rh: [.31, 1.38, .22], rd: [.1, -.88, .45], rf: [1, 0, .2], re: [.5, 1, .3], lh: [-.4, 1.58, -.26] },
      { t: 1.2, yaw: -38, py: .9, pc: [-.06, -.04], tw: 14, ln: 14, rh: [.22, 2.04, -.44], rd: [.04, .72, -.69], rf: [0, -.35, -1], re: [1, -.15, .25], lh: [-.22, 1.15, .1], le: [-1, -1, .5], fr: [.28, .09, .1] },
      { t: 1.42, yaw: -8, py: .82, tw: 22, ln: 28, rh: [-.3, .95, -.42], rd: [-.4, -.75, -.5], rf: [-.5, -.2, -1], re: [1, -.6, 0], lh: [-.28, .95, .12], fr: [.1, .03, -.4], fl: [-.33, 0, -.02] },
      { t: 1.8, pos: [.35, 4.3], yaw: 0, py: .85, tw: 0, ln: 12, pc: [0, 0], rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: 2.4, pos: [.28, 3.6], py: .84 },
      { t: 2.8 }
    ]
  }
},
{
  id: 'bo-nho', lv: 2, n: 'Bỏ nhỏ cuối sân', en: 'Drop shot',
  s: 'Giả động tác như phông cầu nhưng đánh nhẹ cho cầu rơi sát lưới.',
  grip: ['Cầm vợt thuận tay, cầm lỏng', 'Giống phông cầu: cầm kiểu bắt tay, lòng bàn tay không áp sát cán. Lúc chạm cầu không siết tay, chỉ để mặt vợt đỡ và đẩy cầu đi nhẹ.'],
  after: { h: 'Tiến lên giữa sân, vợt trước ngực', d: 'Cầu rơi sát lưới nên đối thủ chỉ có thể đánh lưới hoặc nâng cầu. Tiến lên giữa sân, hơi lệch về trước, giữ vợt trước ngực.', t: 1.85 },
  steps: [
    { p: 0, h: 'Nhún bật, quay người', d: 'Thấy cầu bay cao về cuối sân, nhún bật rồi xoay người nghiêng, vai trái hướng về lưới, giống hệt phông cầu.' },
    { p: 1, h: 'Lùi về sau cầu', d: 'Lùi bằng bước đệm để cầu rơi ở phía trước vai phải.' },
    { p: 2, h: 'Giương vợt như phông', d: 'Tay trái chỉ vào cầu, khuỷu tay phải nâng ngang vai, vợt giơ sau đầu. Đối thủ phải tưởng bạn sắp phông hoặc đập.' },
    { p: 3, h: 'Vung nhanh, chạm nhẹ', d: 'Vung tay nhanh như phông nhưng ngay trước lúc chạm thì giảm tốc, cổ tay mềm. Chạm cầu trước vai, mặt vợt hướng về lưới.' },
    { p: 4, h: 'Vợt dừng ngắn, tiến lên', d: 'Vợt chỉ đi theo một đoạn ngắn rồi dừng trước người. Tiến lên giữa sân chờ cú trả về.' }
  ],
  err: [
    ['Động tác khác hẳn phông cầu', 'Giương vợt nửa vời là đối thủ đoán ngay mình bỏ nhỏ. Chuẩn bị y hệt phông, chỉ khác lúc chạm cầu.',
      { part: 'armR', sai: 'Không giương vợt, lộ ý bỏ nhỏ', dung: 'Giương vợt đầy đủ như phông', edit: k => { if (k.t >= .5 && k.t <= 1.05) { k.rh = [.32, 1.25, -.3]; k.rd = [.2, .75, -.6]; k.rf = [0, .3, -1]; k.re = [1, -1, .3]; k.yaw = -30; } } }],
    ['Cầu bay xa lưới', 'Lực quá mạnh, cầu rơi giữa sân là đối thủ lao lên đập. Giảm tốc ngay trước lúc chạm, vợt dừng ngắn.',
      { part: 'wrist', sai: 'Đánh mạnh, cầu rơi giữa sân', dung: 'Chạm nhẹ, cầu rơi sát lưới', edit: k => { if (k.t === 1.55) { k.rh = [-.26, 1.12, -.36]; k.rd = [-.55, -.55, -.6]; k.rf = [-.5, 0, -1]; } }, shuttle: { to: [-.3, 0, -3.6], tout: 1.15 } }],
    ['Đánh xong đứng lại cuối sân', 'Cầu sát lưới, đối thủ trả lưới là mình không kịp. Bỏ nhỏ xong phải tiến lên ngay.',
      { part: 'feet', sai: 'Đứng lại cuối sân', dung: 'Tiến lên giữa sân', edit: k => { if (k.t >= 1.9) { k.pos = [.45, 5.2]; k.py = .9; } } }]
  ],
  dr: [
    'Nhờ bạn phát cầu cao về cuối sân, bạn bỏ nhỏ cho cầu rơi trước vạch giao cầu gần, 3 hiệp × 12 quả.',
    'Xen kẽ phông và bỏ nhỏ theo hiệu lệnh của bạn tập hô lúc bạn đã giương vợt, để tập giữ động tác giống nhau.'
  ],
  anim: {
    dur: 3.2, view: 'q', dist: 5.2,
    phases: [[0, .35, 'Nhún, quay'], [.35, .85, 'Lùi về'], [.85, 1.15, 'Giương vợt'], [1.15, 1.35, 'Chạm nhẹ'], [1.35, 3.2, 'Tiến lên giữa']],
    focus: [
      { t: [.4, .8], part: 'feet', label: 'Lùi bằng bước đệm' },
      { t: [.86, 1.1], part: 'armR', label: 'Giương vợt y như phông cầu' },
      { t: [1.18, 1.36], part: 'wrist', label: 'Giảm tốc, cổ tay mềm khi chạm' },
      { t: [1.42, 1.62], part: 'armR', label: 'Vợt dừng ngắn trước người' },
      { t: [1.9, 2.4], part: 'feet', label: 'Tiến lên giữa sân' }
    ],
    shuttle: { tc: 1.3, from: [-.4, 2.4, -3.8], tin: 1.75, to: [-.4, 0, -2.25], tout: .85 },
    keys: [
      { t: 0, pos: [.25, 3.7], yaw: 0, py: .84, ln: 12, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], lh: [-.26, 1.06, -.32] },
      { t: .15, py: .9, fl: [-.27, .07, -.05], fr: [.28, .07, .06] },
      { t: .3, py: .82, fl: [-.32, 0, -.06], fr: [.33, 0, .08] },
      { t: .55, pos: [.35, 4.5], yaw: -50, py: .85, fr: [.3, .1, .32], fl: [-.27, 0, -.18], rh: [.33, 1.35, -.05], rd: [.35, .75, .45], rf: [1, 0, 0], re: [1, -.3, .3], lh: [-.38, 1.4, -.3] },
      { t: .85, pos: [.45, 5.3], yaw: -85, py: .86, pc: [.07, 0], tw: -18, ln: -4, fl: [-.4, 0, -.04], fr: [.32, 0, .1], rh: [.34, 1.47, .14], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.72, -.36], le: [-1, -.5, 0] },
      { t: 1.05, tw: -14, rh: [.3, 1.4, .2], rd: [.12, -.85, .45], rf: [1, 0, .2], re: [.5, 1, .3], lh: [-.42, 1.6, -.24] },
      { t: 1.3, yaw: -50, py: .9, pc: [-.03, 0], tw: 6, ln: 6, rh: [.22, 2.1, -.2], rd: [.04, .96, -.28], rf: [0, .3, -1], re: [1, -.1, .3], lh: [-.24, 1.22, .06], le: [-1, -1, .5], fr: [.3, .07, .12] },
      { t: 1.55, yaw: -30, py: .86, tw: 10, ln: 10, rh: [.18, 1.62, -.48], rd: [.02, .62, -.78], rf: [0, .1, -1], re: [1, -.6, .2], lh: [-.26, 1.0, .1] },
      { t: 1.95, pos: [.35, 4.6], yaw: 0, py: .85, tw: 0, ln: 12, pc: [0, 0], rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: 2.5, pos: [.25, 3.4], py: .84 },
      { t: 3.2 }
    ]
  }
},
{
  id: 'danh-luoi', lv: 2, n: 'Đánh lưới', en: 'Net shot',
  s: 'Đặt cầu nhẹ qua lưới, cầu rơi sát mép lưới bên kia.',
  grip: ['Cầm vợt thuận tay, cầm ngắn và nhẹ', 'Nhích tay lên cán một chút, các ngón cầm thật nhẹ. Chỉ dùng ngón tay và cổ tay đẩy cầu, cánh tay gần như không cử động.'],
  after: { h: 'Giữ vợt cao trước lưới', d: 'Đánh xong lùi nửa bước, vợt vẫn giơ cao ngang lưới. Nếu đối thủ đánh lưới lại thì chặn ngay, nếu họ nâng cầu thì lùi về giữa sân.', t: 1.6 },
  steps: [
    { p: 0, h: 'Nhún bật ở giữa sân', d: 'Nhún bật đúng lúc đối thủ chạm cầu để xuất phát sớm.' },
    { p: 1, h: 'Lên lưới, vợt đưa ra trước', d: 'Lên lưới bằng bước đệm, tay phải đưa vợt ra trước sớm, mặt vợt ngửa lên.' },
    { p: 2, h: 'Bước chặn, chạm cầu cao', d: 'Bước chặn bằng chân phải, tay phải duỗi ra trước, tay trái duỗi ra sau giữ thăng bằng. Chạm cầu phía trước người, càng gần mép lưới càng tốt, đừng đợi cầu rơi thấp.' },
    { p: 3, h: 'Đẩy nhẹ bằng ngón tay', d: 'Không vung, gần như không theo đà. Chỉ đẩy nhẹ bằng ngón tay và cổ tay để cầu vượt lưới rồi rơi ngay xuống sát mép lưới bên kia.' },
    { p: 4, h: 'Giữ vợt cao, lùi nửa bước', d: 'Đẩy chân phải lùi lại một chút, vợt giữ cao trước lưới để chặn cú trả lưới.' }
  ],
  err: [
    ['Đợi cầu rơi thấp mới đánh', 'Chạm cầu thấp thì phải hất lên, cầu bổng cao qua lưới cho đối thủ đập. Lao lên sớm để chạm cầu cao.',
      { part: 'armR', sai: 'Chạm cầu thấp, cầu bổng lên', dung: 'Chạm cầu cao sát mép lưới', edit: k => { if (k.t >= 1.0 && k.t <= 1.45) { k.rh = [k.rh[0], k.rh[1] - .42, k.rh[2]]; k.rd = [.1, .55, -.82]; } }, shuttle: { to: [.6, 0, -2.4], tout: 1.25 } }],
    ['Vung tay khi đánh lưới', 'Vung là cầu bay xa khỏi lưới. Chỉ đẩy nhẹ bằng ngón tay, vợt gần như đứng yên.',
      { part: 'wrist', sai: 'Vung tay, cầu bay xa lưới', dung: 'Đẩy nhẹ, cầu rơi sát lưới', edit: k => { if (k.t === 1.45) { k.rh = [.2, 1.75, -.6]; k.rd = [-.1, .95, -.25]; k.rf = [0, .4, -1]; } }, shuttle: { to: [.6, 0, -3.3], tout: 1.15 } }],
    ['Không bước chặn, với tay ra đánh', 'Với tay thì mất thăng bằng và không về kịp. Bước chặn đủ dài bằng chân phải.',
      { part: 'legR', sai: 'Đứng xa, với tay ra', dung: 'Bước chặn đủ dài', edit: k => { if (k.t >= .95 && k.t <= 1.45) { k.pos = [k.pos[0], k.pos[1] + .45]; k.fr = [.3, 0, -.4]; k.fl = [-.26, 0, .15]; k.ln = 34; } } }]
  ],
  dr: [
    'Hai người đứng hai bên lưới, đánh lưới qua lại liên tục, đếm số quả không chạm lưới.',
    'Từ giữa sân lao lên đánh lưới một quả rồi lùi về, 3 hiệp × 10 lần mỗi góc.'
  ],
  anim: {
    dur: 3, view: 'q', dist: 4.6,
    phases: [[0, .35, 'Nhún bật'], [.35, .95, 'Lên lưới'], [.95, 1.12, 'Bước chặn'], [1.12, 1.4, 'Đẩy nhẹ'], [1.4, 3, 'Lùi nửa bước']],
    focus: [
      { t: [.1, .32], part: 'feet', label: 'Nhún bật trên mũi chân' },
      { t: [.5, .9], part: 'armR', label: 'Đưa vợt ra trước sớm' },
      { t: [.96, 1.1], part: 'legR', label: 'Bước chặn bằng chân phải' },
      { t: [1.12, 1.32], part: 'wrist', label: 'Đẩy nhẹ bằng ngón tay, không vung' },
      { t: [1.6, 2.1], part: 'armR', label: 'Vợt giữ cao trước lưới' }
    ],
    shuttle: { tc: 1.18, from: [-.3, 2.4, -4.6], tin: 1.0, to: [.7, 0, -.55], tout: .55 },
    keys: [
      { t: 0, pos: [.2, 3.4], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: .15, py: .9, fl: [-.28, .06, -.05], fr: [.28, .06, .05] },
      { t: .32, py: .8, fl: [-.34, 0, -.05], fr: [.34, 0, .05] },
      { t: .52, pos: [.36, 2.95], yaw: -8, py: .82, fl: [-.3, 0, .02], fr: [.3, 0, -.15] },
      { t: .74, pos: [.55, 2.35], yaw: -15, py: .8, fl: [-.28, 0, .15], fr: [.3, 0, -.42], rh: [.35, 1.2, -.5], rd: [.2, .5, -.85], rf: [0, .8, -.5] },
      { t: 1.0, pos: [.72, 1.65], yaw: -20, py: .74, ln: 22, fr: [.3, 0, -.82], fl: [-.26, 0, .38], rh: [.38, 1.42, -.72], rd: [.1, .3, -.95], rf: [0, 1, -.15], re: [1, -.4, .3], lh: [-.55, 1.05, .35], le: [-1, -.3, .5] },
      { t: 1.18, rh: [.38, 1.44, -.78], rd: [.1, .36, -.93], rf: [0, .95, -.3] },
      { t: 1.4, rh: [.36, 1.48, -.76], rd: [.08, .45, -.89], rf: [0, .9, -.4] },
      { t: 1.75, pos: [.6, 2.1], py: .8, ln: 16, fr: [.3, 0, -.4], fl: [-.27, 0, .2], rh: [.3, 1.35, -.5], rd: [.05, .9, -.4], rf: [0, .2, -1] },
      { t: 2.3, pos: [.25, 3.2], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: 3 }
    ]
  }
},
{
  id: 'tat-cau', lv: 2, n: 'Tạt cầu ngang', en: 'Drive',
  s: 'Đánh cầu bay thẳng, nhanh, ngang tầm lưới ở giữa sân.',
  grip: ['Cầm vợt thuận tay, cầm ngắn', 'Cầm kiểu bắt tay, nhích lên cán một chút để vợt gọn và quay nhanh. Siết ngón tay đúng lúc chạm cầu.'],
  after: { h: 'Vợt về ngay trước ngực', d: 'Tạt cầu là đôi công rất nhanh. Đánh xong thu vợt về trước ngực ngay, đứng thấp để đỡ quả tạt tiếp theo.', t: 1.5 },
  steps: [
    { p: 0, h: 'Đứng giữa sân, vợt trước ngực', d: 'Đứng thấp ở giữa sân, vợt giơ trước ngực ngang vai để kịp tạt cả hai bên.' },
    { p: 1, h: 'Bước sang, lùi vợt ngắn', d: 'Bước chân phải sang phía cầu. Lùi vợt ra sau một đoạn ngắn, khuỷu tay gập, không vung vòng rộng.' },
    { p: 2, h: 'Chạm cầu trước người', d: 'Vung cẳng tay và vẩy cổ tay, chạm cầu ngang vai ở phía trước thân, mặt vợt thẳng về lưới để cầu bay ngang.' },
    { p: 3, h: 'Thu vợt về ngay', d: 'Vợt đi theo một đoạn ngắn rồi thu về trước ngực, chân phải đẩy về giữa.' }
  ],
  err: [
    ['Vung vợt vòng rộng', 'Vung rộng thì chậm, không kịp quả tạt tiếp theo. Lùi vợt ngắn, dùng cẳng tay và cổ tay.',
      { part: 'armR', sai: 'Lùi vợt rộng ra sau lưng', dung: 'Lùi vợt ngắn, gọn', edit: k => { if (k.t === .95) { k.rh = [.55, 1.45, .4]; k.rd = [.2, .45, .87]; k.tw = -25; } if (k.t === 1.38) { k.rh = [-.3, 1.2, -.25]; k.rd = [-.95, .1, .1]; k.tw = 25; } } }],
    ['Chạm cầu sau người', 'Chạm muộn thì cầu đi chéo ra biên hoặc bổng lên. Chạm cầu ở phía trước thân.',
      { part: 'armR', sai: 'Chạm cầu muộn, ngang hông sau', dung: 'Chạm cầu phía trước người', edit: k => { if (k.t === 1.15) { k.rh = [.55, 1.32, -.05]; k.rd = [.85, .15, -.45]; k.rf = [.4, 0, -.9]; } }, shuttle: { to: [1.9, 0, -5.3], tout: .75 } }],
    ['Đứng thẳng người', 'Đứng cao thì phải với xuống, cầu dễ bổng. Hạ thấp người, vợt ngang vai.',
      { part: 'legs', sai: 'Đứng thẳng, vợt thấp', dung: 'Hạ thấp người, vợt ngang vai', edit: k => { k.py = .93; k.ln = 3; } }]
  ],
  dr: [
    'Hai người đứng giữa sân hai bên, tạt cầu thẳng qua lại liên tục, giữ cầu bay ngang mép lưới.',
    'Bạn tập tạt lần lượt sang trái, sang phải; bạn tạt trả, 3 hiệp × 30 giây.'
  ],
  anim: {
    dur: 2.6, view: 'q', dist: 5,
    phases: [[0, .4, 'Đứng chờ'], [.4, .98, 'Bước sang, lùi vợt'], [.98, 1.22, 'Chạm cầu'], [1.22, 2.6, 'Thu vợt']],
    focus: [
      { t: [.15, .4], part: 'legs', label: 'Đứng thấp, vợt trước ngực' },
      { t: [.6, .95], part: 'legR', label: 'Bước chân phải sang phía cầu' },
      { t: [.98, 1.18], part: 'wrist', label: 'Vẩy cẳng tay, chạm cầu phía trước', spin: 1 },
      { t: [1.3, 1.7], part: 'armR', label: 'Thu vợt về trước ngực' }
    ],
    shuttle: { tc: 1.15, kind: 'drive', from: [-.6, 1.35, -3.4], tin: .62, to: [-.9, 0, -5.9], tout: .7 },
    keys: [
      { t: 0, pos: [.15, 3.4], yaw: 0, py: .82, ln: 14, rh: [.2, 1.3, -.42], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.1, -.3], le: [-1, -1, .2], fl: [-.32, 0, -.05], fr: [.32, 0, .05] },
      { t: .2, py: .87, fl: [-.32, .05, -.05], fr: [.32, .05, .05] },
      { t: .38, py: .79, fl: [-.36, 0, -.05], fr: [.36, 0, .05] },
      { t: .95, pos: [.4, 3.35], yaw: -35, py: .78, ln: 12, fr: [.6, 0, -.05], fl: [-.32, 0, .05], rh: [.45, 1.38, .02], rd: [.55, .55, .62], rf: [1, 0, .2], re: [1, -.3, .4], lh: [-.38, 1.15, -.2] },
      { t: 1.15, yaw: -20, rh: [.5, 1.36, -.36], rd: [.55, .12, -.82], rf: [0, 0, -1], re: [1, -.5, .2] },
      { t: 1.38, yaw: -8, rh: [.12, 1.32, -.48], rd: [-.5, .3, -.8], rf: [-1, 0, -.2], re: [1, -.7, .2] },
      { t: 1.7, pos: [.2, 3.4], yaw: 0, py: .82, ln: 14, rh: [.2, 1.3, -.42], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.1, -.3], fl: [-.32, 0, -.05], fr: [.32, 0, .05] },
      { t: 2.6 }
    ]
  }
},
{
  id: 'day-cau', lv: 2, n: 'Chặn và đẩy cầu', en: 'Push',
  s: 'Đẩy cầu nhanh, thấp vào khoảng trống giữa sân đối thủ.',
  grip: ['Cầm vợt thuận tay, cầm ngắn', 'Nhích tay lên cán, cầm lỏng. Lực đẩy đến từ ngón tay và cẳng tay, không vung cả cánh tay.'],
  after: { h: 'Vợt giữ cao, chờ chặn', d: 'Cầu bay thấp và nhanh nên đối thủ thường chỉ kịp đỡ ngang. Giữ vợt cao trước người ở giữa sân trước, sẵn sàng chặn tiếp.', t: 1.55 },
  steps: [
    { p: 0, h: 'Nhún bật, chú ý cầu ngắn', d: 'Đứng giữa sân hơi lệch lên trước, nhún bật khi đối thủ đánh lưới.' },
    { p: 1, h: 'Bước lên, vợt cao trước mặt', d: 'Bước chân phải lên trước, vợt giơ cao trước mặt, mặt vợt dựng đứng hướng về lưới.' },
    { p: 2, h: 'Đẩy cầu khi cầu vừa qua lưới', d: 'Chạm cầu ngay khi cầu vừa qua lưới, ở ngang hoặc trên mép lưới. Đẩy ngắn, dứt khoát về trước để cầu bay thấp, nhanh vào giữa sân đối thủ.' },
    { p: 3, h: 'Lùi về, vợt giữ cao', d: 'Đẩy xong lùi về giữa sân trước, vợt vẫn giơ cao.' }
  ],
  err: [
    ['Đẩy cầu bổng lên', 'Mặt vợt ngửa lên thì cầu bay cao, đối thủ đập xuống. Giữ mặt vợt dựng đứng, đẩy thẳng về trước.',
      { part: 'wrist', sai: 'Mặt vợt ngửa, cầu bổng cao', dung: 'Mặt vợt dựng, cầu bay thấp', edit: k => { if (k.t >= 1.0 && k.t <= 1.35) k.rf = [0, .85, -.5]; }, shuttle: { to: [-1.6, 0, -5.8], tout: 1.35 } }],
    ['Lùi vợt ra sau lấy đà', 'Lấy đà thì chậm, cầu đã rơi thấp. Vợt giơ sẵn trước mặt, chỉ đẩy một đoạn ngắn.',
      { part: 'armR', sai: 'Lùi vợt ra sau, chạm muộn', dung: 'Vợt giơ sẵn, đẩy ngắn', edit: k => { if (k.t === .85) { k.rh = [.45, 1.4, .1]; k.rd = [.4, .6, .7]; k.rf = [1, 0, .1]; k.re = [1, -.2, .4]; } }, shuttle: { to: [-1.6, 0, -4.8], tout: .95 } }],
    ['Đứng chờ cầu rơi', 'Cầu rơi thấp thì không đẩy được nữa mà phải nâng. Bước lên sớm, chạm cầu cao.',
      { part: 'feet', sai: 'Đứng yên chờ cầu', dung: 'Bước lên sớm', edit: k => { if (k.t >= .5 && k.t <= 1.4) { k.pos = [.3, 2.9]; k.fr = [.3, 0, -.25]; } } }]
  ],
  dr: [
    'Bạn tập đứng bên kia đánh lưới nhẹ; bạn lên đẩy cầu vào giữa sân, 3 hiệp × 12 quả.',
    'Đặt hai đích ở hai bên giữa sân đối diện, đẩy luân phiên vào từng đích.'
  ],
  anim: {
    dur: 2.6, view: 'q', dist: 4.8,
    phases: [[0, .4, 'Nhún bật'], [.4, .95, 'Bước lên'], [.95, 1.22, 'Đẩy cầu'], [1.22, 2.6, 'Lùi về']],
    focus: [
      { t: [.12, .38], part: 'feet', label: 'Nhún bật khi đối thủ đánh' },
      { t: [.55, .9], part: 'armR', label: 'Vợt giơ cao, mặt vợt dựng đứng' },
      { t: [.98, 1.18], part: 'wrist', label: 'Đẩy ngắn, dứt khoát về trước' },
      { t: [1.4, 1.8], part: 'feet', label: 'Lùi về giữa sân trước' }
    ],
    shuttle: { tc: 1.08, from: [-.4, .7, -.8], tin: .75, to: [-1.5, 0, -4.5], tout: .75 },
    keys: [
      { t: 0, pos: [.2, 2.9], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: .15, py: .9, fl: [-.28, .06, -.05], fr: [.28, .06, .05] },
      { t: .32, py: .8, fl: [-.34, 0, -.05], fr: [.34, 0, .05] },
      { t: .85, pos: [.45, 2.2], yaw: -12, py: .8, ln: 16, fr: [.3, 0, -.55], fl: [-.27, 0, .25], rh: [.38, 1.15, -.45], rd: [.08, .9, -.42], rf: [0, .1, -1], re: [1, -.8, .3], lh: [-.4, 1.05, -.1] },
      { t: 1.08, rh: [.36, 1.15, -.7], rd: [.05, .85, -.52], rf: [0, -.45, -.9], re: [1, -.6, .2] },
      { t: 1.25, rh: [.34, 1.17, -.75], rd: [.04, .87, -.5] },
      { t: 1.7, pos: [.25, 2.9], yaw: 0, py: .84, ln: 14, fr: [.28, 0, .05], fl: [-.28, 0, -.05], rh: [.27, 1.3, -.4], rd: [.08, .95, -.3], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3] },
      { t: 2.6 }
    ]
  }
},
{
  id: 'do-dap', lv: 2, n: 'Đỡ đập', en: 'Smash defence',
  s: 'Hạ thấp người, đỡ cú đập ngắn sát lưới hoặc đẩy dài.',
  grip: ['Cầm trái tay, cầm ngắn và lỏng', 'Ngón cái áp lên mặt rộng sau cán (hoặc lệch một chút về phía cầm thuận tay để đổi nhanh khi cầu sang phải). Cầm ngắn, lỏng. Đỡ cầu bằng lực bật của ngón cái, lùi vợt rất ngắn, không vung cả tay.'],
  after: { h: 'Vợt về trước người, sẵn sàng đỡ tiếp', d: 'Đỡ xong đưa vợt về ngay trước bụng, vẫn đứng thấp. Nếu cầu rơi sát lưới thì tiến lên nửa bước chờ đối thủ nâng hoặc đánh lưới.', t: 1.6 },
  steps: [
    { p: 1, h: 'Hạ thấp, chân rộng', d: 'Thấy đối thủ chuẩn bị đập, hạ thấp trọng tâm, gối chùng, hai chân rộng bằng hoặc hơn vai một chút, người quay thẳng về phía đối thủ.' },
    { p: 1, h: 'Vợt trước bụng, đầu vợt chếch trái', d: 'Giơ vợt trước bụng, đầu vợt hơi chếch sang trái, cầm trái tay hoặc hơi lệch về trái tay. Mặt trái vợt che được cả trước người lẫn bên trái nên phản xạ nhanh hơn.' },
    { p: 2, h: 'Nhún bật khi đối thủ đập', d: 'Nhún nhẹ đúng lúc đối thủ chạm cầu để phản xạ kịp.' },
    { p: 3, h: 'Chặn cầu phía trước người', d: 'Đưa mặt vợt ra trước đón cầu, chỉ bật nhẹ ngón cái. Mặt vợt hơi ngửa để cầu rơi sát lưới.' },
    { p: 4, h: 'Vợt về, sẵn sàng', d: 'Không vung theo. Thu vợt về trước bụng, đứng thấp chờ cú tiếp theo.' }
  ],
  err: [
    ['Đứng thẳng người', 'Đứng cao thì cầu cắm thấp không kịp đỡ. Hạ thấp, hai chân rộng.',
      { part: 'legs', sai: 'Đứng thẳng, chân hẹp', dung: 'Hạ thấp, chân rộng', edit: k => { if (k.t >= .4 && k.t <= 1.6) { k.py = .92; k.ln = 4; k.fl = [-.27, k.fl[1], k.fl[2]]; k.fr = [.27, k.fr[1], k.fr[2]]; } } }],
    ['Vung vợt khi đỡ', 'Vung thì cầu bay dài, bổng, đối thủ đập tiếp. Chỉ chặn, mặt vợt đón cầu.',
      { part: 'armR', sai: 'Vung vợt, cầu bổng cao', dung: 'Chặn nhẹ, cầu rơi sát lưới', edit: k => { if (k.t === 1.0) { k.rh = [-.35, .95, -.1]; k.rd = [-.85, -.2, .4]; } if (k.t === 1.4) { k.rh = [.15, 1.6, -.45]; k.rd = [.2, .9, -.3]; } }, shuttle: { to: [-.8, 0, -4.6], tout: 1.35 } }],
    ['Vợt để thấp, thả xuôi', 'Vợt chúc xuống thì không kịp đưa lên. Luôn giơ vợt trước bụng.',
      { part: 'armR', sai: 'Vợt thả xuôi, phản xạ chậm', dung: 'Vợt giơ trước bụng', edit: k => { if (k.t >= .4 && k.t <= .95) { k.rh = [.3, .82, -.2]; k.rd = [.1, -.85, -.3]; k.rf = [1, 0, 0]; } } }]
  ],
  dr: [
    'Bạn tập đứng trên ghế hoặc ở giữa sân đập cầu xuống; bạn đỡ ngắn sát lưới, 3 hiệp × 15 quả.',
    'Đỡ luân phiên một quả ngắn, một quả đẩy dài, để quen điều chỉnh mặt vợt.'
  ],
  anim: {
    dur: 2.4, view: 'q', dist: 5,
    phases: [[0, .3, 'Đứng chờ'], [.3, .7, 'Hạ thấp'], [.7, .95, 'Nhún bật'], [.95, 1.25, 'Chặn cầu'], [1.25, 2.4, 'Sẵn sàng']],
    focus: [
      { t: [.32, .65], part: 'legs', label: 'Hạ thấp, hai chân rộng' },
      { t: [.66, .9], part: 'armR', label: 'Vợt trước bụng, chếch sang trái' },
      { t: [1.0, 1.18], part: 'wrist', label: 'Chặn nhẹ bằng ngón cái' },
      { t: [1.3, 1.7], part: 'armR', label: 'Không vung theo, vợt về trước bụng' }
    ],
    shuttle: { tc: 1.15, from: [-.3, 2.6, -4.6], tin: .45, to: [-.5, 0, -.75], tout: .85 },
    keys: [
      { t: 0, pos: [.1, 3.5], yaw: 0, py: .84, ln: 12, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: .55, py: .74, ln: 18, fl: [-.42, 0, 0], fr: [.42, 0, 0], rh: [.05, 1.0, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25] },
      { t: .72, py: .78 },
      { t: .9, py: .72, rh: [-.02, 1.0, -.4], rd: [-.6, .35, -.72], rf: [-.2, .3, -1] },
      { t: 1.15, rh: [-.1, 1.0, -.55], rd: [-.55, .3, -.78], rf: [-.1, .45, -1], re: [1, -.3, .5] },
      { t: 1.4, rh: [-.08, 1.02, -.56], rd: [-.5, .35, -.79] },
      { t: 1.8, py: .76, rh: [.05, 1.0, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1] },
      { t: 2.4 }
    ]
  }
},
{
  id: 'di-chuyen-6-goc', lv: 2, n: 'Di chuyển 6 góc sân', en: '6-corner footwork',
  s: 'Chuỗi bước chân ra 6 góc sân rồi về giữa.',
  after: { h: 'Về giữa sau mỗi góc', d: 'Sau mỗi góc đều về điểm giữa sân và nhún bật, rồi mới ra góc tiếp theo. Đây là thói quen quan trọng nhất của bước chân.', t: 8.8 },
  steps: [
    { p: 0, h: 'Góc lưới phải', d: 'Nhún bật, bước đệm lên góc lưới bên phải, bước chặn bằng chân phải, vợt đưa ra trước. Đẩy chân phải lùi về giữa.' },
    { p: 1, h: 'Góc lưới trái', d: 'Lên góc lưới bên trái, vẫn bước chặn bằng chân phải, vợt đưa ra trước kiểu trái tay. Về giữa.' },
    { p: 2, h: 'Ngang sân bên phải', d: 'Bước ngang một bước dài sang phải bằng chân phải, hạ thấp người, rồi đẩy về giữa.' },
    { p: 3, h: 'Ngang sân bên trái', d: 'Xoay trên chân trái cho người quay sang trái, rồi bước dài bằng chân phải sang trái. Bước cuối luôn là chân phải. Về giữa.' },
    { p: 4, h: 'Cuối sân phải', d: 'Xoay người nghiêng, lùi bằng bước đệm về góc cuối bên phải, giương vợt. Về giữa.' },
    { p: 5, h: 'Cuối sân trái', d: 'Xoay người, lùi về góc cuối bên trái (đánh vòng qua đầu hoặc trái tay). Về giữa và nhún bật.' }
  ],
  err: [
    ['Chạy bắt chéo chân khi lên lưới hoặc lùi', 'Chạy bắt chéo chân dễ vấp và chậm. Dùng bước đệm: chân sau đuổi theo chân trước, bước cuối là chân phải.'],
    ['Không về giữa giữa các góc', 'Đi thẳng từ góc này sang góc kia thì không tập được phản xạ thật. Luôn chạm điểm giữa rồi mới đi tiếp.'],
    ['Quay lưng về lưới khi về giữa', 'Mặt luôn hướng về lưới để nhìn đối thủ. Lùi về bằng bước nhỏ, không quay người chạy.']
  ],
  dr: [
    'Bạn tập chỉ tay ngẫu nhiên vào một góc, bạn chạy ra góc đó rồi về giữa, 4 hiệp × 45 giây.',
    'Đặt 6 quả cầu ở 6 góc, chạy ra lấy từng quả mang về giữa sân.'
  ],
  anim: {
    dur: 9.4, view: 'top', dist: 8, prints: true, poster: 1.1, opp: false,
    phases: [[0, 1.5, 'Lưới phải'], [1.5, 3.0, 'Lưới trái'], [3.0, 4.3, 'Ngang phải'], [4.3, 5.6, 'Ngang trái'], [5.6, 7.3, 'Cuối phải'], [7.3, 9.4, 'Cuối trái']],
    focus: [
      { t: [.6, 1.0], part: 'legR', label: 'Bước chặn bằng chân phải' },
      { t: [2.1, 2.5], part: 'legR', label: 'Góc trái vẫn chặn bằng chân phải' },
      { t: [3.5, 3.8], part: 'legR', label: 'Bước ngang dài, hạ thấp' },
      { t: [6.0, 6.6], part: 'feet', label: 'Xoay người, lùi bằng bước đệm' },
      { t: [8.6, 9.1], part: 'feet', label: 'Về giữa, nhún bật' }
    ],
    keys: [
      { t: 0, pos: [0, 3.6], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: .15, py: .9 }, { t: .3, py: .8 },
      { t: .85, pos: [1.2, 2.3], yaw: -25, py: .72, ln: 22, fr: [.32, 0, -.78], fl: [-.26, 0, .35], rh: [.4, 1.0, -.7], rd: [.35, .25, -.9], rf: [0, .8, -.6] },
      { t: 1.05 },
      { t: 1.5, pos: [0, 3.6], yaw: 0, py: .82, ln: 14, fr: [.28, 0, .05], fl: [-.28, 0, -.05], rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1] },
      { t: 2.35, pos: [-1.0, 2.25], yaw: 25, py: .72, ln: 22, fr: [.32, 0, -.78], fl: [-.26, 0, .35], rh: [-.1, 1.05, -.7], rd: [-.55, .3, -.78], rf: [0, .8, -.6] },
      { t: 2.55 },
      { t: 3.0, pos: [0, 3.6], yaw: 0, py: .82, ln: 14, fr: [.28, 0, .05], fl: [-.28, 0, -.05], rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1] },
      { t: 3.6, pos: [1.0, 3.6], yaw: -70, py: .72, ln: 16, fr: [.3, 0, -.7], fl: [-.27, 0, .3], rh: [.45, 1.3, -.6], rd: [.4, .5, -.77], rf: [0, .3, -1] },
      { t: 3.85 },
      { t: 4.3, pos: [0, 3.6], yaw: 0, py: .82, ln: 14, fr: [.28, 0, .05], fl: [-.28, 0, -.05], rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1] },
      { t: 4.9, pos: [-.95, 3.6], yaw: 70, py: .72, ln: 16, fr: [.3, 0, -.7], fl: [-.27, 0, .3], rh: [-.05, 1.25, -.6], rd: [-.55, .4, -.73], rf: [0, .3, -1] },
      { t: 5.15 },
      { t: 5.6, pos: [0, 3.6], yaw: 0, py: .82, ln: 14, fr: [.28, 0, .05], fl: [-.28, 0, -.05], rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1] },
      { t: 6.0, pos: [.6, 4.5], yaw: -60, py: .84 },
      { t: 6.45, pos: [1.2, 5.35], yaw: -85, py: .86, ln: -2, rh: [.34, 1.47, .14], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.72, -.36], le: [-1, -.5, 0], fl: [-.4, 0, -.04], fr: [.32, 0, .1] },
      { t: 6.7 },
      { t: 7.3, pos: [0, 3.6], yaw: 0, py: .82, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: 7.75, pos: [-.55, 4.5], yaw: -40, py: .84 },
      { t: 8.2, pos: [-1.15, 5.3], yaw: -60, py: .86, ln: -6, tw: -20, rh: [.05, 1.6, .25], rd: [-.3, .8, .5], rf: [1, .2, 0], re: [1, .4, .3], lh: [-.4, 1.4, -.3], le: [-1, -.5, 0], fl: [-.38, 0, -.02], fr: [.32, 0, .12] },
      { t: 8.4 },
      { t: 8.9, pos: [0, 3.6], yaw: 0, py: .84, ln: 14, tw: 0, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: 9.1, py: .9 }, { t: 9.25, py: .8 },
      { t: 9.4, py: .84 }
    ]
  }
},
{
  id: 'phong-trai-tay', lv: 2, n: 'Phông cầu trái tay', en: 'Backhand clear',
  s: 'Đánh cầu cao sâu từ góc trái cuối sân bằng mặt trái vợt.',
  grip: ['Cầm trái tay kiểu cạnh vát', 'Ngón cái áp chéo lên cạnh vát (giữa mặt rộng sau cán và cạnh hẹp), không áp phẳng như khi đánh trái tay trước người. Cầm gần đuôi cán. Lực đánh đến từ cẳng tay xoay ra ngoài và ngón cái đẩy.'],
  after: { h: 'Quay người, chạy về giữa', d: 'Đánh xong xoay người lại mặt về lưới ngay và về giữa sân bằng những bước nhanh. Cú trái tay khó nên càng phải về sớm.', t: 2.1 },
  steps: [
    { p: 0, h: 'Nhún bật, đổi cầm trái tay', d: 'Thấy cầu bay về góc trái cuối sân, nhún bật và xoay vợt sang cầm trái tay kiểu cạnh vát.' },
    { p: 1, h: 'Quay lưng về lưới, lùi vào góc', d: 'Xoay người sang trái cho lưng hướng về lưới. Bước dài cuối cùng bằng chân phải vào góc sân.' },
    { p: 2, h: 'Vợt trước ngực, khuỷu tay cao', d: 'Tay phải co lại trước ngực, khuỷu tay nâng cao chỉ về phía cầu, đầu vợt chúc xuống.' },
    { p: 3, h: 'Duỗi tay, bật ngón cái', d: 'Khuỷu tay dẫn lên trước, rồi cẳng tay xoay ra ngoài và ngón cái đẩy. Tay gần duỗi nhưng không khoá cứng, cổ tay giữ một góc nhỏ. Chạm cầu trên cao, phía trên vai phải.' },
    { p: 4, h: 'Dừng vợt, quay người về giữa', d: 'Vợt dừng ngắn sau khi chạm cầu. Xoay người lại mặt về lưới, chạy về giữa sân.' }
  ],
  err: [
    ['Chạm cầu thấp', 'Cầu xuống thấp thì không đủ lực phông sâu. Lùi vào sớm, chạm cầu cao nhất có thể.',
      { part: 'armR', sai: 'Chạm cầu thấp ngang vai', dung: 'Chạm cầu cao trên vai', edit: k => { if (k.t >= 1.15 && k.t <= 1.35) { k.rh = [k.rh[0], k.rh[1] - .45, k.rh[2]]; k.rd = [.4, .7, .6]; } }, shuttle: { to: [-1.2, 0, -3.6], tout: 1.3 } }],
    ['Không quay lưng về lưới', 'Đứng mặt về lưới thì không duỗi tay được, chỉ đánh bằng cổ tay. Xoay người cho lưng hướng về lưới.',
      { part: 'hips', sai: 'Mặt vẫn hướng về lưới', dung: 'Quay lưng về lưới', edit: k => { if (k.t >= .5 && k.t <= 1.5) k.yaw = 40; }, shuttle: { to: [-1.4, 0, -3.8], tout: 1.3 } }],
    ['Vung cả cánh tay, duỗi thẳng cứng', 'Vung rộng hoặc khoá thẳng tay thì chậm và yếu. Khuỷu tay dẫn trước, lực đến từ cẳng tay xoay và ngón cái đẩy, cổ tay giữ một góc nhỏ.']
  ],
  dr: [
    'Tập động tác duỗi tay, bật ngón cái không cầu trước gương, 3 hiệp × 20 lần.',
    'Bạn tập nâng cầu vào góc trái cuối sân; bạn phông trái tay rồi chạy về giữa, 3 hiệp × 10 quả.'
  ],
  anim: {
    dur: 3.4, view: 'q', dist: 5.4,
    phases: [[0, .35, 'Nhún bật'], [.35, .95, 'Quay lưng, lùi vào góc'], [.95, 1.15, 'Vợt trước ngực'], [1.15, 1.35, 'Duỗi tay, chạm cầu'], [1.35, 3.4, 'Về giữa']],
    focus: [
      { t: [.05, .3], part: 'wrist', label: 'Đổi sang cầm trái tay' },
      { t: [.45, .9], part: 'hips', label: 'Xoay người, lưng hướng về lưới' },
      { t: [.95, 1.14], part: 'elbow', label: 'Khuỷu tay cao, chỉ về phía cầu' },
      { t: [1.16, 1.34], part: 'wrist', label: 'Khuỷu dẫn trước, xoay cẳng tay ra ngoài', spin: -1 },
      { t: [1.7, 2.3], part: 'feet', label: 'Quay người, về giữa sân' }
    ],
    shuttle: { tc: 1.28, from: [.8, .85, -1.3], tin: 1.6, to: [-1.0, 0, -6.2], tout: 1.9 },
    keys: [
      { t: 0, pos: [0, 3.7], yaw: 0, py: .84, ln: 12, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: .15, py: .9 }, { t: .3, py: .82 },
      { t: .6, pos: [-.6, 4.4], yaw: 80, py: .85, rh: [-.05, 1.25, -.25], rd: [-.4, -.5, -.6], rf: [0, 0, -1], re: [.2, .3, -1] },
      { t: .8, pos: [-.95, 4.75], yaw: 125, py: .83, fr: [.3, 0, -.3], fl: [-.27, 0, .15] },
      { t: .95, pos: [-1.2, 5.0], yaw: 150, py: .82, ln: 10, fr: [.3, 0, -.6], fl: [-.27, 0, .3], rh: [-.12, 1.38, -.22], rd: [-.35, -.75, -.4], rf: [-1, 0, 0], re: [.3, .6, -.8], lh: [-.4, 1.1, .1] },
      { t: 1.12, rh: [-.02, 1.5, -.2], rd: [-.5, -.55, -.5], re: [.2, .8, -.6] },
      { t: 1.28, rh: [.22, 1.88, -.02], rd: [.1, .9, .4], rf: [0, -.2, 1], re: [1, .3, -.3] },
      { t: 1.45, rh: [.3, 1.85, .05], rd: [.4, .75, .52], rf: [.4, -.3, 1] },
      { t: 1.9, pos: [-.9, 4.6], yaw: 60, py: .84, ln: 10, fr: [.28, 0, .07], fl: [-.28, 0, -.06], rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32] },
      { t: 2.6, pos: [0, 3.8], yaw: 0, py: .84 },
      { t: 3.4 }
    ]
  }
},

/* ===================== NÂNG CAO ===================== */
{
  id: 'dap-nhay', lv: 3, n: 'Đập nhảy', en: 'Jump smash',
  s: 'Bật nhảy để chạm cầu cao hơn, góc đập dốc hơn.',
  grip: ['Cầm vợt thuận tay, siết lúc chạm cầu', 'Giống đập cầu: cầm kiểu bắt tay, thả lỏng khi giương vợt và khi bật lên, chỉ siết các ngón tay đúng lúc chạm cầu.'],
  after: { h: 'Tiếp đất gối chùng, lao lên ngay', d: 'Tiếp đất bằng chân trái với gối chùng để đỡ lực, rồi chân phải bước ngay lên trước. Giơ vợt trước ngực, tiến lên chặn quả đỡ ngắn của đối thủ.', t: 1.62 },
  steps: [
    { p: 0, h: 'Nhún bật, quay người', d: 'Thấy đối thủ nâng cầu, nhún bật rồi xoay người nghiêng, vai trái hướng về lưới.' },
    { p: 1, h: 'Vào vị trí sớm', d: 'Lùi nhanh để đứng ngay dưới, hơi sau điểm cầu rơi. Phải đến sớm mới có thời gian bật nhảy.' },
    { p: 2, h: 'Hạ gối lấy đà', d: 'Chùng gối, dồn trọng tâm, vợt giương sau đầu, tay trái chỉ vào cầu.' },
    { p: 3, h: 'Bật thẳng lên', d: 'Bật lên bằng cả hai chân (hoặc chân phải), nhảy thẳng lên chứ không ngả ra sau. Đầu vợt thả sâu ra sau lưng.' },
    { p: 4, h: 'Chạm cầu ở điểm cao nhất', d: 'Trên không xoay hông, ngực về lưới, duỗi tay và vẩy cổ tay. Chạm cầu ở trước vai, lúc người lên cao nhất, mặt vợt úp xuống.' },
    { p: 5, h: 'Đổi chân trên không, tiếp đất', d: 'Hai chân đổi chỗ trên không như cắt kéo: chân trái ra sau, chân phải ra trước. Tiếp đất bằng chân trái, gối chùng.' },
    { p: 6, h: 'Lao lên', d: 'Chân phải bước ngay lên trước, vợt lên trước ngực, sẵn sàng chặn lưới.' }
  ],
  err: [
    ['Nhảy ngả ra sau', 'Ngả ra sau thì chạm cầu trên đầu, cầu bay ngang và tiếp đất mất thăng bằng. Vào vị trí sớm, bật thẳng lên.',
      { part: 'legs', sai: 'Nhảy ngả ra sau, chạm cầu trên đầu', dung: 'Bật thẳng lên, chạm cầu trước vai', edit: k => { if (k.t >= 1.08 && k.t <= 1.42) { k.pos = [k.pos[0], k.pos[1] + .35]; k.ln = Math.min(k.ln, -4); } if (k.t === 1.22) { k.rh = [.22, 2.44, .02]; k.rd = [.04, .98, .2]; k.rf = [0, .4, -1]; } }, shuttle: { to: [-.5, 0, -5.0], tout: .75 } }],
    ['Tiếp đất thẳng chân', 'Tiếp đất với gối thẳng dồn toàn bộ lực lên khớp gối, rất dễ chấn thương. Luôn chùng gối khi chạm đất.',
      { part: 'legL', sai: 'Tiếp đất thẳng chân', dung: 'Tiếp đất gối chùng', edit: k => { if (k.t >= 1.38 && k.t <= 1.55) { k.py = .97; k.ln = 6; } } }],
    ['Nhảy khi chưa vào vị trí', 'Nhảy vội khi chưa đứng dưới cầu thì chạm cầu lệch, mất lực. Vào vị trí trước rồi mới bật.'],
    ['Đập nhảy cả khi đuối sức', 'Đập nhảy tốn rất nhiều sức và khó về giữa sân kịp. Chỉ dùng khi cầu đủ cao và mình đã vào vị trí sớm.']
  ],
  dr: [
    'Tập bật nhảy đổi chân không vợt, 3 hiệp × 10 lần, chú ý tiếp đất chân trái gối chùng.',
    'Nhờ bạn phát cầu cao vừa phải tới giữa sân; bạn đập nhảy rồi lao lên chạm lưới, 3 hiệp × 8 quả.'
  ],
  anim: {
    dur: 3, view: 'side', dist: 5.6,
    phases: [[0, .3, 'Nhún, quay'], [.3, .8, 'Vào vị trí'], [.8, 1.0, 'Hạ gối'], [1.0, 1.17, 'Bật lên'], [1.17, 1.28, 'Chạm cầu'], [1.28, 1.5, 'Tiếp đất'], [1.5, 3, 'Lao lên']],
    focus: [
      { t: [.82, 1.0], part: 'legs', label: 'Chùng gối lấy đà' },
      { t: [1.01, 1.15], part: 'legs', label: 'Bật thẳng lên, vợt thả sau lưng' },
      { t: [1.17, 1.27], part: 'wrist', label: 'Chạm cầu ở điểm cao nhất, trước vai', spin: 1 },
      { t: [1.3, 1.47], part: 'legL', label: 'Tiếp đất chân trái, gối chùng' },
      { t: [1.5, 1.75], part: 'legR', label: 'Chân phải bước lên, lao lên lưới' }
    ],
    shuttle: { tc: 1.22, from: [-.2, .9, -2.2], tin: 1.85, to: [-.5, 0, -2.7], tout: .42 },
    keys: [
      { t: 0, pos: [.25, 3.6], yaw: 0, py: .84, ln: 12, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], lh: [-.26, 1.06, -.32] },
      { t: .14, py: .9, fl: [-.27, .07, -.05], fr: [.28, .07, .06] },
      { t: .28, py: .82, fl: [-.32, 0, -.06], fr: [.33, 0, .08] },
      { t: .5, pos: [.33, 4.3], yaw: -50, py: .85, fr: [.3, .1, .3], fl: [-.27, 0, -.18], rh: [.33, 1.35, -.05], rd: [.35, .75, .45], rf: [1, 0, 0], re: [1, -.3, .3], lh: [-.38, 1.45, -.3] },
      { t: .8, pos: [.42, 4.9], yaw: -88, py: .84, pc: [.06, 0], tw: -24, ln: -4, fl: [-.4, 0, -.04], fr: [.33, 0, .1], rh: [.35, 1.47, .15], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.74, -.4], le: [-1, -.4, 0] },
      { t: .97, py: .72, ln: 2, rh: [.35, 1.36, .15], lh: [-.46, 1.62, -.4] },
      { t: 1.1, py: 1.08, ln: -4, fl: [-.4, .12, -.04], fr: [.33, .14, .1], tw: -18, rh: [.32, 1.82, .22], rd: [.12, -.85, .45], rf: [1, 0, .2], re: [.5, 1, .3], lh: [-.42, 2.05, -.26] },
      { t: 1.22, yaw: -40, py: 1.22, pc: [-.06, -.04], tw: 14, ln: 12, fl: [-.36, .32, .08], fr: [.3, .36, -.06], rh: [.22, 2.42, -.44], rd: [.04, .72, -.69], rf: [0, -.35, -1], re: [1, -.15, .25], lh: [-.22, 1.52, .1], le: [-1, -1, .5] },
      { t: 1.38, yaw: -12, py: .84, tw: 22, ln: 26, fl: [-.32, 0, .24], fr: [.22, .14, -.3], rh: [-.3, .98, -.42], rd: [-.4, -.75, -.5], rf: [-.5, -.2, -1], re: [1, -.6, 0], lh: [-.28, .95, .12] },
      { t: 1.52, py: .8, fr: [.18, 0, -.42] },
      { t: 1.95, pos: [.35, 4.1], yaw: 0, py: .85, tw: 0, ln: 12, pc: [0, 0], sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: 2.5, pos: [.28, 3.6], py: .84 },
      { t: 3 }
    ]
  }
},
{
  id: 'cat-cau', lv: 3, n: 'Cắt cầu', en: 'Slice / Reverse slice',
  s: 'Cắt chéo mặt vợt để cầu rơi nhanh, đổi hướng bất ngờ.',
  grip: ['Cầm vợt thuận tay, cầm lỏng', 'Cầm kiểu bắt tay như đập cầu. Mặt vợt được nghiêng bằng cách xoay cẳng tay lúc chạm cầu chứ không đổi cách cầm.'],
  after: { h: 'Tiến lên giữa sân', d: 'Cầu cắt rơi nhanh, sát lưới. Đối thủ thường chỉ kịp đánh lưới hoặc nâng cầu, nên tiến lên giữa sân, vợt trước ngực.', t: 1.85 },
  steps: [
    { p: 0, h: 'Nhún bật, quay người', d: 'Giống phông và đập cầu: nhún bật rồi xoay người nghiêng, vai trái hướng về lưới.' },
    { p: 1, h: 'Lùi về sau cầu', d: 'Lùi bằng bước đệm để cầu rơi phía trước vai phải.' },
    { p: 2, h: 'Giương vợt như đập', d: 'Chuẩn bị y hệt đập cầu, vung nhanh để đối thủ tưởng sắp đập.' },
    { p: 3, h: 'Cắt chéo mặt vợt', d: 'Lúc chạm cầu, mặt vợt nghiêng chứ không thẳng, lướt chéo qua đáy cầu. Cắt thuận (mặt vợt nghiêng vào trong) cho cầu bay chéo sân. Cắt ngược (mặt vợt nghiêng ra ngoài) cho cầu bay thẳng, dốc, trông như đập.' },
    { p: 4, h: 'Theo đà, tiến lên', d: 'Vợt vung tiếp sang trái theo đường cắt. Rồi tiến lên giữa sân.' }
  ],
  err: [
    ['Mặt vợt thẳng, không cắt', 'Mặt vợt thẳng mà vung nhẹ thì thành bỏ nhỏ chậm, cầu bay bổng. Nghiêng mặt vợt để cầu rơi nhanh và dốc.',
      { part: 'wrist', sai: 'Mặt vợt thẳng, cầu bay chậm, bổng', dung: 'Mặt vợt nghiêng, cầu rơi nhanh', edit: k => { if (k.t === 1.3) { k.rf = [0, .3, -1]; } }, shuttle: { to: [-1.6, 0, -3.1], tout: 1.15 } }],
    ['Vung chậm lại trước khi cắt', 'Vung chậm là lộ ý định ngay. Giữ tốc độ vung như đập, chỉ mặt vợt làm cầu chậm lại.'],
    ['Cắt quá mỏng', 'Mặt vợt chỉ lướt mép cầu thì cầu rúc lưới hoặc đi chệch hướng. Tập cắt vừa phải trước rồi mới tăng dần.']
  ],
  dr: [
    'Nhờ bạn phát cầu cao về góc phải cuối sân; bạn cắt chéo sang góc lưới đối diện, 3 hiệp × 12 quả.',
    'Xen kẽ đập và cắt ngược cùng một động tác chuẩn bị, nhờ bạn tập đoán xem cú nào.'
  ],
  anim: {
    dur: 3.2, view: 'q', dist: 5.2,
    phases: [[0, .35, 'Nhún, quay'], [.35, .85, 'Lùi về'], [.85, 1.15, 'Giương vợt'], [1.15, 1.35, 'Cắt cầu'], [1.35, 3.2, 'Tiến lên']],
    focus: [
      { t: [.86, 1.1], part: 'armR', label: 'Giương vợt y như đập cầu' },
      { t: [1.2, 1.36], part: 'wrist', label: 'Mặt vợt nghiêng, lướt chéo qua cầu', spin: 1 },
      { t: [1.38, 1.62], part: 'armR', label: 'Vợt vung tiếp sang trái' },
      { t: [1.9, 2.4], part: 'feet', label: 'Tiến lên giữa sân' }
    ],
    shuttle: { tc: 1.3, from: [-.4, 2.4, -3.8], tin: 1.75, to: [-1.7, 0, -2.3], tout: .72 },
    keys: [
      { t: 0, pos: [.25, 3.7], yaw: 0, py: .84, ln: 12, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], lh: [-.26, 1.06, -.32] },
      { t: .15, py: .9, fl: [-.27, .07, -.05], fr: [.28, .07, .06] },
      { t: .3, py: .82, fl: [-.32, 0, -.06], fr: [.33, 0, .08] },
      { t: .55, pos: [.35, 4.5], yaw: -50, py: .85, fr: [.3, .1, .32], fl: [-.27, 0, -.18], rh: [.33, 1.35, -.05], rd: [.35, .75, .45], rf: [1, 0, 0], re: [1, -.3, .3], lh: [-.38, 1.4, -.3] },
      { t: .85, pos: [.45, 5.3], yaw: -85, py: .86, pc: [.07, 0], tw: -18, ln: -4, fl: [-.4, 0, -.04], fr: [.32, 0, .1], rh: [.34, 1.47, .14], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.72, -.36], le: [-1, -.5, 0] },
      { t: 1.05, tw: -14, rh: [.3, 1.4, .2], rd: [.12, -.85, .45], rf: [1, 0, .2], re: [.5, 1, .3], lh: [-.42, 1.6, -.24] },
      { t: 1.3, yaw: -45, py: .9, pc: [-.04, 0], tw: 10, ln: 10, rh: [.2, 2.08, -.26], rd: [-.06, .92, -.38], rf: [-.65, .15, -.75], re: [1, -.1, .3], lh: [-.24, 1.22, .06], le: [-1, -1, .5], fr: [.3, .07, .12] },
      { t: 1.55, yaw: -15, py: .86, tw: 18, ln: 16, rh: [-.22, 1.25, -.4], rd: [-.65, -.3, -.7], rf: [-.6, 0, -1], re: [1, -.6, 0], lh: [-.26, 1.0, .12], fr: [.14, .04, -.26], fl: [-.32, 0, -.02] },
      { t: 1.95, pos: [.35, 4.6], yaw: 0, py: .85, tw: 0, ln: 12, pc: [0, 0], sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: 2.5, pos: [.25, 3.4], py: .84 },
      { t: 3.2 }
    ]
  }
},
{
  id: 'luoi-xoay', lv: 3, n: 'Đánh lưới xoáy', en: 'Spinning net shot',
  s: 'Đánh lưới làm cầu lộn vòng, đối thủ khó đỡ.',
  grip: ['Cầm vợt thuận tay, cầm thật nhẹ', 'Nhích tay lên cán, các ngón cầm nhẹ. Cầu xoáy nhờ mặt vợt lướt chéo qua đầu cầu, cần cảm giác chứ không cần lực.'],
  after: { h: 'Giữ vợt cao, chờ cầu nâng', d: 'Cầu lộn vòng trên lưới nên đối thủ khó đánh lưới lại, thường phải nâng cầu. Lùi nửa bước, vợt giơ cao, sẵn sàng lùi về đập.', t: 1.65 },
  steps: [
    { p: 0, h: 'Nhún bật ở giữa sân', d: 'Nhún bật đúng lúc đối thủ chạm cầu.' },
    { p: 1, h: 'Lên lưới, vợt ra trước sớm', d: 'Lên lưới bằng bước đệm, vợt đưa ra trước và hơi sang phải, mặt vợt ngửa.' },
    { p: 2, h: 'Bước chặn, chạm cầu thật cao', d: 'Bước chặn bằng chân phải, tay trái duỗi ra sau. Lưới xoáy chỉ hiệu quả khi chạm cầu sát mép lưới, càng cao càng tốt.' },
    { p: 3, h: 'Lướt mặt vợt qua đầu cầu', d: 'Không đẩy thẳng mà lướt mặt vợt chéo qua đầu cầu: đẩy vợt từ trong ra phía cột lưới, hoặc chặt nhẹ từ ngoài vào trong. Cầu sẽ lộn vòng khi bay qua lưới.' },
    { p: 4, h: 'Giữ vợt cao, lùi nửa bước', d: 'Gần như không theo đà. Lùi nửa bước, vợt vẫn giơ cao.' }
  ],
  err: [
    ['Chạm cầu thấp mới xoáy', 'Cầu thấp thì xoáy dễ rúc lưới hoặc bổng lên. Chỉ đánh xoáy khi chạm được cầu cao sát mép lưới.',
      { part: 'armR', sai: 'Chạm cầu thấp, cầu bổng lên', dung: 'Chạm cầu cao sát mép lưới', edit: k => { if (k.t >= 1.0 && k.t <= 1.45) { k.rh = [k.rh[0], k.rh[1] - .42, k.rh[2]]; k.rd = [.1, .55, -.82]; } }, shuttle: { to: [.6, 0, -2.4], tout: 1.25 } }],
    ['Dùng lực đẩy thay vì lướt', 'Đẩy mạnh thì cầu không xoáy mà bay xa khỏi lưới. Chỉ lướt nhẹ mặt vợt qua đầu cầu.',
      { part: 'wrist', sai: 'Đẩy mạnh, cầu bay xa, không xoáy', dung: 'Lướt nhẹ, cầu lộn vòng sát lưới', edit: k => { if (k.t === 1.4) { k.rh = [.2, 1.7, -.6]; k.rd = [-.1, .95, -.25]; } }, shuttle: { to: [.6, 0, -3.2], tout: 1.1, spin: false } }],
    ['Đánh xoáy từ xa lưới', 'Đứng xa lưới mà xoáy thì rất khó kiểm soát. Lưới xoáy dùng khi đứng sát lưới.']
  ],
  dr: [
    'Hai người đánh lưới xoáy qua lại, đếm số quả cầu lộn vòng mà không chạm lưới.',
    'Tập lướt mặt vợt theo hai chiều (trong ra ngoài, ngoài vào trong) mỗi chiều 20 quả.'
  ],
  anim: {
    dur: 3, view: 'q', dist: 4.4,
    phases: [[0, .35, 'Nhún bật'], [.35, .95, 'Lên lưới'], [.95, 1.12, 'Bước chặn'], [1.12, 1.4, 'Lướt mặt vợt'], [1.4, 3, 'Lùi nửa bước']],
    focus: [
      { t: [.5, .9], part: 'armR', label: 'Vợt ra trước sớm' },
      { t: [.96, 1.1], part: 'legR', label: 'Bước chặn, chạm cầu thật cao' },
      { t: [1.12, 1.36], part: 'wrist', label: 'Lướt mặt vợt chéo qua đầu cầu', spin: -1 },
      { t: [1.6, 2.1], part: 'armR', label: 'Vợt giữ cao' }
    ],
    shuttle: { tc: 1.18, from: [-.3, 2.4, -4.6], tin: 1.0, to: [.55, 0, -.45], tout: .55, spin: true },
    keys: [
      { t: 0, pos: [.2, 3.4], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: .15, py: .9, fl: [-.28, .06, -.05], fr: [.28, .06, .05] },
      { t: .32, py: .8, fl: [-.34, 0, -.05], fr: [.34, 0, .05] },
      { t: .52, pos: [.36, 2.95], yaw: -8, py: .82, fl: [-.3, 0, .02], fr: [.3, 0, -.15] },
      { t: .74, pos: [.55, 2.35], yaw: -15, py: .8, fl: [-.28, 0, .15], fr: [.3, 0, -.42], rh: [.35, 1.2, -.5], rd: [.2, .5, -.85], rf: [0, .8, -.5] },
      { t: 1.0, pos: [.72, 1.62], yaw: -20, py: .74, ln: 22, fr: [.3, 0, -.82], fl: [-.26, 0, .38], rh: [.32, 1.46, -.74], rd: [.02, .3, -.95], rf: [0, 1, -.15], re: [1, -.4, .3], lh: [-.55, 1.05, .35], le: [-1, -.3, .5] },
      { t: 1.18, rh: [.38, 1.47, -.78], rd: [.15, .32, -.93], rf: [.4, .9, -.1] },
      { t: 1.4, rh: [.44, 1.48, -.76], rd: [.22, .38, -.9], rf: [.5, .85, -.1] },
      { t: 1.75, pos: [.6, 2.1], py: .8, ln: 16, fr: [.3, 0, -.4], fl: [-.27, 0, .2], rh: [.3, 1.35, -.5], rd: [.05, .9, -.4], rf: [0, .2, -1], lh: [-.3, 1.1, -.2], le: [-1, -1, .2] },
      { t: 2.3, pos: [.25, 3.2], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], re: [1, -1, .3], lh: [-.26, 1.12, -.3], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: 3 }
    ]
  }
},
{
  id: 'bo-nho-trai-tay', lv: 3, n: 'Bỏ nhỏ trái tay trên đầu', en: 'Backhand drop',
  s: 'Bỏ nhỏ từ góc trái cuối sân bằng trái tay.',
  grip: ['Cầm trái tay kiểu cạnh vát', 'Ngón cái áp chéo lên cạnh vát sau cán, giống phông trái tay. Lúc chạm cầu không siết tay, để cầu đi nhẹ.'],
  after: { h: 'Quay người, về giữa ngay', d: 'Bỏ nhỏ trái tay xong mình đang quay lưng về lưới. Xoay người lại ngay và về giữa sân vì đối thủ sẽ lên lưới.', t: 2.0 },
  steps: [
    { p: 0, h: 'Nhún bật, đổi cầm trái tay', d: 'Thấy cầu về góc trái cuối sân mà không kịp vòng qua đầu, nhún bật và đổi sang cầm trái tay kiểu cạnh vát.' },
    { p: 1, h: 'Quay lưng về lưới, vào góc', d: 'Xoay người cho lưng hướng về lưới, bước dài cuối cùng bằng chân phải vào góc.' },
    { p: 2, h: 'Chuẩn bị như phông trái tay', d: 'Khuỷu tay nâng cao chỉ về phía cầu, vợt trước ngực. Đối thủ phải tưởng bạn sắp phông trái tay.' },
    { p: 3, h: 'Chạm nhẹ, vợt dừng ngắn', d: 'Khuỷu tay dẫn lên, nhưng ngay lúc chạm thì giảm lực, chỉ bật nhẹ ngón cái. Chạm cầu trên cao, vợt dừng ngay.' },
    { p: 4, h: 'Quay người về giữa', d: 'Xoay người lại mặt về lưới, chạy về giữa sân.' }
  ],
  err: [
    ['Động tác khác hẳn phông trái tay', 'Chuẩn bị nửa vời là lộ ý bỏ nhỏ. Chuẩn bị y như phông trái tay, chỉ khác lúc chạm.',
      { part: 'armR', sai: 'Không nâng khuỷu, lộ ý bỏ nhỏ', dung: 'Nâng khuỷu như phông trái tay', edit: k => { if (k.t >= .95 && k.t <= 1.15) { k.rh = [-.2, 1.25, -.35]; k.rd = [-.3, .6, -.75]; k.re = [.5, -.5, -.5]; } } }],
    ['Cầu bay xa lưới', 'Bật ngón cái quá mạnh thì cầu rơi giữa sân. Chạm thật nhẹ, vợt dừng ngắn.',
      { part: 'wrist', sai: 'Đánh mạnh, cầu rơi giữa sân', dung: 'Chạm nhẹ, cầu rơi sát lưới', edit: k => { if (k.t === 1.45) { k.rh = [.3, 1.85, .05]; k.rd = [.4, .75, .52]; } }, shuttle: { to: [-1.4, 0, -3.8], tout: 1.2 } }],
    ['Chạm cầu thấp', 'Cầu thấp thì phải đánh vồng lên, cầu bổng chậm. Vào góc sớm, chạm cầu trên cao.',
      { part: 'armR', sai: 'Chạm cầu thấp ngang vai', dung: 'Chạm cầu cao trên vai', edit: k => { if (k.t >= 1.15 && k.t <= 1.35) { k.rh = [k.rh[0], k.rh[1] - .45, k.rh[2]]; k.rd = [.4, .7, .6]; } }, shuttle: { to: [-1.4, 0, -2.6], tout: 1.3 } }]
  ],
  dr: [
    'Bạn tập nâng cầu vào góc trái cuối sân; bạn bỏ nhỏ trái tay thẳng xuống lưới, 3 hiệp × 10 quả.',
    'Xen kẽ phông trái tay và bỏ nhỏ trái tay theo hiệu lệnh của bạn tập.'
  ],
  anim: {
    dur: 3.4, view: 'q', dist: 5.4,
    phases: [[0, .35, 'Nhún bật'], [.35, .95, 'Quay lưng, vào góc'], [.95, 1.15, 'Chuẩn bị'], [1.15, 1.35, 'Chạm nhẹ'], [1.35, 3.4, 'Về giữa']],
    focus: [
      { t: [.05, .3], part: 'wrist', label: 'Đổi sang cầm trái tay' },
      { t: [.45, .9], part: 'hips', label: 'Lưng hướng về lưới' },
      { t: [.96, 1.14], part: 'elbow', label: 'Khuỷu tay cao như phông trái tay' },
      { t: [1.16, 1.34], part: 'wrist', label: 'Giảm lực, chỉ bật nhẹ ngón cái' },
      { t: [1.7, 2.3], part: 'feet', label: 'Quay người, về giữa sân' }
    ],
    shuttle: { tc: 1.28, from: [.8, .85, -1.3], tin: 1.6, to: [-1.5, 0, -2.3], tout: 1.0 },
    keys: [
      { t: 0, pos: [0, 3.7], yaw: 0, py: .84, ln: 12, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: .15, py: .9 }, { t: .3, py: .82 },
      { t: .6, pos: [-.6, 4.4], yaw: 80, py: .85, rh: [-.05, 1.25, -.25], rd: [-.4, -.5, -.6], rf: [0, 0, -1], re: [.2, .3, -1] },
      { t: .8, pos: [-.95, 4.75], yaw: 125, py: .83, fr: [.3, 0, -.3], fl: [-.27, 0, .15] },
      { t: .95, pos: [-1.2, 5.0], yaw: 150, py: .82, ln: 10, fr: [.3, 0, -.6], fl: [-.27, 0, .3], rh: [-.12, 1.38, -.22], rd: [-.35, -.75, -.4], rf: [-1, 0, 0], re: [.3, .6, -.8], lh: [-.4, 1.1, .1] },
      { t: 1.12, rh: [-.02, 1.5, -.2], rd: [-.5, -.55, -.5], re: [.2, .8, -.6] },
      { t: 1.28, rh: [.2, 1.86, -.02], rd: [.08, .92, .38], rf: [0, -.2, 1], re: [1, .3, -.3] },
      { t: 1.45, rh: [.22, 1.84, 0], rd: [.14, .9, .4], rf: [.1, -.2, 1] },
      { t: 1.9, pos: [-.9, 4.6], yaw: 60, py: .84, ln: 10, fr: [.28, 0, .07], fl: [-.28, 0, -.06], rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32] },
      { t: 2.6, pos: [0, 3.6], yaw: 0, py: .84 },
      { t: 3.4 }
    ]
  }
},
{
  id: 'vong-qua-dau', lv: 3, n: 'Đánh vòng qua đầu', en: 'Around-the-head',
  s: 'Đánh thuận tay ở góc trái cuối sân bằng cách vòng vợt qua đầu.',
  grip: ['Cầm vợt thuận tay', 'Cầm kiểu bắt tay như đập cầu. Đánh thuận tay ở góc trái mạnh hơn, nhìn cầu rõ hơn và về lưới nhanh hơn đánh trái tay.'],
  after: { h: 'Chân phải bước lên, về giữa', d: 'Tiếp đất chân trái ở phía sau, chân phải bước ngay lên trước rồi lao về giữa sân. Đây là ưu điểm lớn so với trái tay: mặt vẫn hướng về lưới.', t: 1.7 },
  steps: [
    { p: 0, h: 'Nhún bật', d: 'Thấy cầu bay về góc trái cuối sân, nhún bật và quyết định đánh vòng qua đầu nếu cầu đủ cao và mình kịp tới.' },
    { p: 1, h: 'Lùi về góc trái, chuẩn bị sớm', d: 'Xoay người, lùi về góc trái bằng bước đệm. Giương vợt sớm, khuỷu tay cao.' },
    { p: 2, h: 'Vợt vòng ra sau đầu', d: 'Đầu vợt thả xuống sau đầu, phía trên vai trái. Người hơi ngả sang trái để đưa vợt tới cầu.' },
    { p: 3, h: 'Bật lên, chạm cầu trên vai trái', d: 'Bật lên, xoay ngực về lưới, vung vợt vòng qua đầu và chạm cầu phía trên vai trái.' },
    { p: 4, h: 'Đổi chân, tiếp đất', d: 'Hai chân đổi chỗ trên không: chân trái ra sau, chân phải ra trước. Tiếp đất chân trái, gối chùng.' },
    { p: 5, h: 'Về giữa sân', d: 'Đẩy chân trái, bước chân phải lên và về ngay giữa sân.' }
  ],
  err: [
    ['Không ngả người, với tay', 'Đứng thẳng mà với tay sang trái thì chạm cầu yếu và dễ đau vai. Ngả người sang trái, đưa cả vai và vợt tới cầu.',
      { part: 'armR', sai: 'Người thẳng, chỉ với tay', dung: 'Ngả người sang trái', edit: k => { if (k.t >= 1.0 && k.t <= 1.35) { k.sb = 0; k.tw = 0; } } }],
    ['Đến muộn, cầu đã sau người', 'Cầu đã xuống sau đầu thì không vòng qua đầu được nữa, phải chuyển sang trái tay. Chuẩn bị sớm.'],
    ['Đánh xong đứng lại góc', 'Góc trái cuối sân rất xa lưới. Đánh xong phải về giữa ngay.',
      { part: 'feet', sai: 'Đứng lại ở góc trái', dung: 'Bước chân phải lên, về giữa', edit: k => { if (k.t >= 1.8) { k.pos = [-1.05, 5.1]; k.py = .9; } } }]
  ],
  dr: [
    'Nhờ bạn nâng cầu về góc trái cuối sân; bạn đánh vòng qua đầu rồi về giữa, 3 hiệp × 10 quả.',
    'Tập riêng bước đổi chân trên không ở góc trái không vợt, 3 hiệp × 10 lần.'
  ],
  anim: {
    dur: 3.2, view: 'back', dist: 5.6,
    phases: [[0, .35, 'Nhún bật'], [.35, .95, 'Lùi về góc trái'], [.95, 1.12, 'Vợt sau đầu'], [1.12, 1.3, 'Chạm cầu'], [1.3, 1.55, 'Tiếp đất'], [1.55, 3.2, 'Về giữa']],
    focus: [
      { t: [.45, .9], part: 'feet', label: 'Lùi về góc trái, chuẩn bị sớm' },
      { t: [.96, 1.12], part: 'hips', label: 'Người ngả sang trái' },
      { t: [1.14, 1.28], part: 'wrist', label: 'Chạm cầu phía trên vai trái', spin: 1 },
      { t: [1.32, 1.52], part: 'legL', label: 'Tiếp đất chân trái, gối chùng' },
      { t: [1.6, 2.0], part: 'legR', label: 'Chân phải bước lên, về giữa' }
    ],
    shuttle: { tc: 1.24, from: [.8, .85, -1.3], tin: 1.6, to: [-1.6, 0, -3.4], tout: .5 },
    keys: [
      { t: 0, pos: [0, 3.7], yaw: 0, py: .84, ln: 12, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: .15, py: .9 }, { t: .3, py: .82 },
      { t: .55, pos: [-.5, 4.5], yaw: -40, py: .85, rh: [.3, 1.4, -.05], rd: [.3, .8, .45], rf: [1, 0, 0], re: [1, -.2, .3], lh: [-.4, 1.4, -.3] },
      { t: .92, pos: [-1.05, 5.2], yaw: -55, py: .84, tw: -22, ln: -8, sb: 8, fl: [-.38, 0, -.02], fr: [.32, 0, .15], rh: [.08, 1.62, .28], rd: [-.15, .82, .55], rf: [1, .2, 0], re: [1, .6, .3], lh: [-.45, 1.55, -.35], le: [-1, -.4, 0] },
      { t: 1.1, py: .95, sb: 16, tw: -18, rh: [-.02, 1.72, .24], rd: [-.35, -.6, .7], rf: [1, 0, .2], re: [.6, 1, .2], fl: [-.38, .06, -.02], fr: [.32, .08, .15] },
      { t: 1.24, yaw: -35, py: 1.08, sb: 24, tw: 14, ln: 10, fl: [-.36, .2, .1], fr: [.3, .24, -.04], rh: [-.26, 2.14, -.2], rd: [-.35, .76, -.55], rf: [0, -.3, -1], re: [1, .3, .2], lh: [-.25, 1.25, .12], le: [-1, -1, .5] },
      { t: 1.42, yaw: -15, py: .84, sb: 4, tw: 20, ln: 22, fl: [-.34, 0, .3], fr: [.24, .12, -.25], rh: [-.3, 1.0, -.4], rd: [-.4, -.72, -.55], rf: [-.5, -.2, -1], re: [1, -.6, 0], lh: [-.28, .95, .12] },
      { t: 1.55, py: .8, fr: [.2, 0, -.35] },
      { t: 2.0, pos: [-.5, 4.3], yaw: 0, py: .85, tw: 0, ln: 12, pc: [0, 0], sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: 2.6, pos: [0, 3.7], py: .84 },
      { t: 3.2 }
    ]
  }
},
{
  id: 'chan-luoi', lv: 3, n: 'Đập dứt điểm trên lưới', en: 'Net kill',
  s: 'Chặn cầu cao trên lưới, đánh cắm xuống ngay.',
  grip: ['Cầm vợt thuận tay, cầm ngắn', 'Nhích tay lên cán, cầm lỏng. Lực đến từ cổ tay và ngón tay, chỉ siết ngón tay đúng lúc chạm cầu để chụp cầu xuống.'],
  after: { h: 'Rút vợt về, giữ vợt cao', d: 'Chạm cầu xong rút vợt về ngay để không chạm lưới. Giữ vợt cao trước lưới vì đối thủ có thể chặn lại.', t: 1.4 },
  steps: [
    { p: 0, h: 'Đứng trước sân, vợt giơ cao', d: 'Đứng gần lưới, vợt giơ cao trước mặt, đầu vợt hướng lên. Vợt cao sẵn thì mới kịp chụp cầu.' },
    { p: 1, h: 'Lao lên sớm', d: 'Thấy đối thủ đánh lưới bổng lên, lao ngay lên bằng chân phải. Tay trái duỗi ra sau giữ thăng bằng.' },
    { p: 2, h: 'Chụp cầu sớm, đánh xuống', d: 'Chạm cầu ngay khi cầu vừa sang sân mình và còn cao hơn mép lưới. Vung rất ngắn bằng cổ tay, đánh cắm xuống.' },
    { p: 3, h: 'Rút vợt về', d: 'Không vung theo về phía lưới. Chạm xong rút vợt về ngay, nếu không vợt sẽ chạm lưới và bị tính lỗi.' },
    { p: 4, h: 'Sẵn sàng', d: 'Lùi nửa bước, vợt vẫn giơ cao trước lưới.' }
  ],
  err: [
    ['Vung theo đà, vợt chạm lưới', 'Chạm lưới khi cầu đang trong cuộc là lỗi. Chỉ vung ngắn rồi rút vợt về.',
      { part: 'armR', sai: 'Vung theo đà, vợt lao vào lưới', dung: 'Vung ngắn, rút vợt về', edit: k => { if (k.t === 1.15) { k.rh = [.38, 1.32, -.86]; k.rd = [.02, -.35, -.94]; k.rf = [0, -1, -.2]; } } }],
    ['Đập khi cầu đã thấp', 'Cầu đã xuống thấp hơn mép lưới thì không đập được nữa, đập là cầu đi ra ngoài hoặc vào lưới. Lúc đó chuyển sang đánh lưới hoặc đẩy.',
      { part: 'armR', sai: 'Chạm cầu thấp, cầu bay ra ngoài', dung: 'Chạm cầu cao trên mép lưới', edit: k => { if (k.t >= .95 && k.t <= 1.15) { k.rh = [k.rh[0], k.rh[1] - .4, k.rh[2]]; } }, shuttle: { to: [-.3, 0, -7.2], tout: .7 } }],
    ['Vợt để thấp', 'Vợt để thấp thì không kịp đưa lên chụp cầu. Luôn giơ vợt cao khi đứng trước lưới.',
      { part: 'armR', sai: 'Vợt buông thấp, chạm cầu muộn', dung: 'Vợt giơ cao sẵn', edit: k => { if (k.t <= .75) { k.rh = [.3, 1.0, -.3]; k.rd = [.15, -.6, -.75]; k.rf = [1, 0, 0]; } } }]
  ],
  dr: [
    'Bạn tập đứng bên kia ném cầu bổng nhẹ qua lưới; bạn lao lên chụp cầu xuống, 3 hiệp × 15 quả.',
    'Tập chạm vợt vào cầu treo trên lưới rồi rút vợt về mà không chạm lưới.'
  ],
  anim: {
    dur: 2.4, view: 'q', dist: 4.4,
    phases: [[0, .35, 'Vợt giơ cao'], [.35, .9, 'Lao lên'], [.9, 1.06, 'Chụp cầu'], [1.06, 1.35, 'Rút vợt'], [1.35, 2.4, 'Sẵn sàng']],
    focus: [
      { t: [.05, .33], part: 'armR', label: 'Vợt giơ cao trước lưới' },
      { t: [.5, .88], part: 'legR', label: 'Lao lên bằng chân phải' },
      { t: [.92, 1.05], part: 'wrist', label: 'Vung ngắn, đánh cắm xuống' },
      { t: [1.07, 1.3], part: 'armR', label: 'Rút vợt về, không chạm lưới' }
    ],
    shuttle: { tc: 1.0, from: [-.3, .62, -.75], tin: .72, to: [-.4, 0, -1.6], tout: .3 },
    keys: [
      { t: 0, pos: [.3, 2.6], yaw: 0, py: .84, ln: 14, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: .15, py: .9, fl: [-.28, .06, -.05], fr: [.28, .06, .05] },
      { t: .32, py: .8, fl: [-.34, 0, -.05], fr: [.34, 0, .05] },
      { t: .78, pos: [.45, 1.75], yaw: -10, py: .8, ln: 18, fr: [.3, 0, -.6], fl: [-.27, 0, .25], rh: [.4, 1.62, -.5], rd: [.05, .95, -.25], rf: [0, .1, -1], lh: [-.55, 1.15, .3], le: [-1, -.3, .5] },
      { t: 1.0, rh: [.4, 1.56, -.68], rd: [.03, .45, -.89], rf: [0, -.85, -.5], re: [1, -.6, .2] },
      { t: 1.15, rh: [.38, 1.6, -.55], rd: [.05, .85, -.5], rf: [0, -.2, -1] },
      { t: 1.65, pos: [.3, 2.5], yaw: 0, py: .84, ln: 14, fr: [.28, 0, .05], fl: [-.28, 0, -.05], rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2] },
      { t: 2.4 }
    ]
  }
},

/* ===================== ĐÁNH ĐÔI =====================
   team: đồng đội nữ (áo vàng) và hai đối thủ (một nam một nữ), tư thế ghi trên sân (pos là toạ độ thật, đối thủ yaw 180).
   rally.hits: [[t, người], ...] ai chạm cầu lúc nào: 0 là người chính, 1.. là team[người - 1]. */
{
  id: 'giao-doi', lv: 4, n: 'Giao cầu đánh đôi', en: 'Doubles serve',
  s: 'Giao thấp sát lưới rồi lên lưới ngay, đồng đội lùi sau thành đội hình tấn công trước – sau.',
  grip: ['Cầm trái tay, cầm ngắn', 'Giống giao cầu thấp đánh đơn: cầm trái tay, nhích lên gần cổ vợt, ngón cái áp sau cán để đẩy cầu nhẹ.'],
  after: { h: 'Lên lưới, vợt giơ cao', d: 'Giao xong bước ngay lên, vợt giơ cao trước lưới để chặn cú đỡ giao. Đồng đội đứng giữa sân phía sau, lo các cú cầu cao và cầu dài.', t: 1.7 },
  steps: [
    { p: 0, h: 'Đứng sát vạch giao cầu', d: 'Đánh đôi đứng sát ngay sau vạch giao cầu gần, gần vạch giữa, để cầu bay quãng ngắn nhất. Đồng đội đứng phía sau, giữa sân.' },
    { p: 1, h: 'Giao thấp, cầu sát mép lưới', d: 'Giao trái tay, đẩy nhẹ cho cầu vừa qua mép lưới và rơi ngay sau vạch giao cầu gần. Ô giao cầu đánh đôi ngắn hơn đánh đơn: cầu không được vượt vạch giao cầu xa dành cho đánh đôi. Chạm cầu dưới 1,15 m, hai chân chạm sàn.' },
    { p: 2, h: 'Giao xong lên lưới', d: 'Ngay sau khi giao, bước lên, giơ vợt cao trước mặt. Người đỡ giao đứng rất gần nên cú trả về sẽ đến rất nhanh.' },
    { p: 3, h: 'Chặn cầu sớm', d: 'Cầu đỡ giao vừa qua lưới là chặn ngay: đẩy hoặc chụp cầu xuống, không để cầu rơi thấp.' },
    { p: 4, h: 'Trước – sau', d: 'Người giao lo phía trước, đồng đội lo phía sau. Đây là đội hình tấn công.' }
  ],
  err: [
    ['Đứng xa vạch giao cầu', 'Đứng xa thì cầu bay lâu, người đỡ giao kịp lao lên tấn công. Đứng sát vạch giao cầu gần.',
      { part: 'feet', sai: 'Đứng lùi xa, cầu bay lâu', dung: 'Đứng sát vạch giao cầu', edit: k => { if (k.t <= 1.3) k.pos = [k.pos[0], k.pos[1] + .9]; } }],
    ['Giao xong hạ vợt', 'Vợt thả xuống thì không kịp chặn cú đỡ giao nhanh. Giao xong đưa vợt lên ngay.',
      { part: 'armR', sai: 'Giao xong vợt buông thấp', dung: 'Giao xong giơ vợt cao', edit: k => { if (k.t >= 1.3 && k.t <= 1.65) { k.rh = [.28, .85, -.3]; k.rd = [.2, -.6, -.75]; k.rf = [1, 0, 0]; } } }],
    ['Giao cầu bổng', 'Cầu bổng qua lưới là người đỡ giao đập xuống ngay. Đẩy nhẹ, cầu đi sát mép lưới.'],
    ['Đồng đội đứng cạnh thay vì phía sau', 'Khi mình giao thấp, đồng đội phải đứng phía sau để lo cầu dài. Đứng cạnh nhau thì bỏ trống cuối sân.']
  ],
  dr: [
    'Giao 20 quả đánh đôi, đặt đích ở góc chữ T (giao giữa vạch giao cầu gần và vạch giữa).',
    'Giao xong lao lên chạm vợt vào lưới rồi giơ vợt cao, lặp lại 3 hiệp × 10 lần.'
  ],
  anim: {
    dur: 3, view: 'wide', dist: 11.5, target: [0, 1, .4],
    phases: [[0, .95, 'Chuẩn bị giao'], [.95, 1.3, 'Giao thấp'], [1.3, 1.7, 'Lên lưới'], [1.7, 2.2, 'Chặn cầu'], [2.2, 3, 'Trước – sau']],
    focus: [
      { t: [.15, .85], part: 'feet', label: 'Đứng sát vạch giao cầu, gần vạch giữa' },
      { t: [.98, 1.16], part: 'wrist', label: 'Giao thấp, cầu sát mép lưới' },
      { t: [1.3, 1.62], part: 'armR', label: 'Giao xong giơ vợt, lên lưới' },
      { t: [1.92, 2.12], part: 'wrist', label: 'Chặn cầu sớm, đánh xuống' }
    ],
    rally: { held: true, hits: [[1.1, 0], [1.6, 2], [2.07, 0]], to: [.95, 0, -3.6], tout: .5 },
    team: [
      { who: 'mate', female: true, keys: [
        { t: 0, pos: [-.15, 3.95], yaw: 0, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: 1 },
        { t: 1.15, py: .9 },
        { t: 1.3, py: .8 },
        { t: 1.7, pos: [-.05, 3.75], py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: 3 }
      ] },
      { who: 'opp', female: true, keys: [
        { t: 0, pos: [-.45, -2.3], yaw: 180, py: .8, pc: [0, 0], tw: 0, ln: 18, rh: [.32, 1.55, -.3], rd: [.05, .95, -.2], rf: [0, .2, -1], re: [1, -.6, .3], lh: [-.3, 1.25, -.3], le: [-1, -1, .2], fl: [-.2, 0, -.3], fr: [.25, 0, .25] },
        { t: .95 },
        { t: 1.05, py: .86 },
        { t: 1.18, py: .76 },
        { t: 1.5, pos: [-.35, -1.75], py: .74, ln: 22, rh: [.38, 1.2, -.7], rd: [.1, .3, -.95], rf: [0, 1, -.15], re: [1, -.4, .3], lh: [-.55, 1.05, .35], le: [-1, -.3, .5], fl: [-.26, 0, .38], fr: [.3, 0, -.82] },
        { t: 1.6, rh: [.38, 1.24, -.74], rd: [.1, .36, -.93] },
        { t: 1.75 },
        { t: 2.15, pos: [-.45, -2.2], py: .8, pc: [0, 0], tw: 0, ln: 18, rh: [.32, 1.55, -.3], rd: [.05, .95, -.2], rf: [0, .2, -1], re: [1, -.6, .3], lh: [-.3, 1.25, -.3], le: [-1, -1, .2], fl: [-.2, 0, -.3], fr: [.25, 0, .25] },
        { t: 3 }
      ] },
      { who: 'opp', keys: [
        { t: 0, pos: [.35, -3.9], yaw: 180, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: 1.05, py: .9 },
        { t: 1.2, py: .8 },
        { t: 1.7, pos: [.2, -3.5], py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: 3 }
      ] }
    ],
    keys: [
      { t: 0, pos: [.3, 2.35], yaw: 8, py: .9, pc: [0, 0], tw: 0, ln: 12, rh: [.1, 1.05, -.3], rd: [-.3, .6, -.75], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.25, 1.05, -.3], le: [-1, -1, .2], fl: [-.2, 0, .16], fr: [.17, 0, -.2] },
      { t: .6, rh: [.04, 1, -.28], rd: [-.72, -.25, -.65], rf: [-.2, .1, -1], re: [1, 0, .3], lh: [-.3, .98, -.5], le: [-1, -.6, .4] },
      { t: .95, rh: [.06, .99, -.2] },
      { t: 1.1, rh: [0, 1.01, -.36] },
      { t: 1.3, rh: [.2, 1.3, -.45], rd: [-.1, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.25, 1.05, -.3], le: [-1, -1, .2] },
      { t: 1.65, pos: [.12, 1.75], yaw: 0, py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
      { t: 1.95, pos: [-.05, 1.45], rh: [.32, 1.55, -.6], rd: [0, .8, -.6], rf: [0, -.2, -1], fl: [-.27, 0, .18], fr: [.3, 0, -.45] },
      { t: 2.07, rh: [.32, 1.5, -.72], rd: [0, .5, -.87], rf: [0, -.6, -.8] },
      { t: 2.3, pos: [0, 1.6], py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
      { t: 3 }
    ]
  }
},
{
  id: 'tan-cong-doi', lv: 4, n: 'Tấn công trước – sau', en: 'Front-back attack',
  s: 'Một người đập ở phía sau, một người đứng trước lưới chặn cầu yếu.',
  grip: ['Cầm vợt thuận tay', 'Người sau cầm như đập cầu. Người trước cầm ngắn, vợt luôn giơ cao để chụp cầu ở lưới.'],
  after: { h: 'Người sau theo vào, người trước giữ lưới', d: 'Đập xong người sau tiến lên giữa sân nhưng vẫn ở phía sau đồng đội. Người trước giữ vợt cao ở lưới. Hai người luôn một trước một sau.', t: 2.3 },
  steps: [
    { p: 0, h: 'Đối thủ nâng cầu: chuyển trước – sau', d: 'Khi đối thủ nâng cầu lên cao, bên mình tấn công. Người gần cầu hơn lùi về sau để đập, người kia lên trước lưới.' },
    { p: 1, h: 'Người sau vào vị trí đập', d: 'Lùi về sau cầu, xoay người nghiêng, giương vợt. Đập dốc xuống, thường đập thẳng hoặc vào giữa hai người phòng thủ.' },
    { p: 2, h: 'Người trước đứng ở giữa, vợt cao', d: 'Người trước đứng quanh chữ T (chỗ vạch giữa gặp vạch giao cầu gần), vợt giơ cao. Không đứng sát lưới quá để còn chặn được cú đỡ nhanh.' },
    { p: 3, h: 'Chặn cú đỡ ngắn', d: 'Đối thủ đỡ ngắn hoặc đỡ ngang là người trước chụp cầu xuống ngay.' },
    { p: 4, h: 'Giữ đội hình', d: 'Người sau đập xong theo vào giữa sân, người trước giữ lưới. Còn tấn công thì còn giữ trước – sau. Cặp nam nữ thường để nữ đứng trước, nam đứng sau.' }
  ],
  err: [
    ['Đập xong đứng yên cuối sân', 'Đứng lại cuối sân thì để trống giữa sân, cú đỡ dài một chút là không kịp. Đập xong theo vào giữa sân.',
      { part: 'feet', sai: 'Đập xong đứng yên cuối sân', dung: 'Đập xong theo vào giữa sân', edit: k => { if (k.t >= 2.2) { k.pos = [.42, 4.95]; k.py = .9; } } }],
    ['Người trước đứng sát lưới quá', 'Sát lưới thì cầu đỡ ngang nhanh vượt qua đầu, không kịp chặn. Đứng quanh chữ T, vợt cao.'],
    ['Cả hai cùng lùi về sau', 'Hai người cùng ở sau là bỏ trống lưới, đối thủ chỉ cần đỡ ngắn. Phải một trước một sau.'],
    ['Người trước quay lại nhìn đồng đội', 'Quay đầu nhìn người sau đập là mất thời gian phản xạ. Người trước luôn nhìn về phía đối thủ.']
  ],
  dr: [
    'Tập 2 đánh 2: một bên chỉ nâng cầu, bên kia tấn công trước – sau, 3 hiệp × 2 phút.',
    'Người trước tập chụp cầu ở lưới khi bạn tập đỡ ngắn liên tục, 3 hiệp × 15 quả.'
  ],
  anim: {
    dur: 3.3, view: 'wide', dist: 12.5, target: [0, 1, 1.3],
    phases: [[0, .45, 'Đối thủ nâng cầu'], [.45, 1.35, 'Vào vị trí'], [1.35, 1.75, 'Đập cầu'], [1.75, 2.55, 'Người trước chặn'], [2.55, 3.3, 'Giữ đội hình']],
    focus: [
      { t: [.5, 1.1], part: 'feet', label: 'Lùi về sau cầu để đập' },
      { t: [1.47, 1.62], part: 'wrist', label: 'Đập dốc xuống', spin: 1 },
      { t: [1.85, 2.45], part: 'feet', label: 'Theo vào giữa sân, vẫn ở phía sau' }
    ],
    rally: { hits: [[.2, 2], [1.55, 0], [1.95, 3], [2.4, 1]], to: [-.6, 0, -2.5], tout: .35 },
    team: [
      { who: 'mate', female: true, keys: [
        { t: 0, pos: [-.05, 2.05], yaw: 0, py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
        { t: .15, py: .88 },
        { t: .28, py: .78 },
        { t: .6, py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
        { t: 1.6, pos: [0, 1.95] },
        { t: 2.05, pos: [.18, 1.6], fl: [-.27, 0, .12], fr: [.3, 0, -.35] },
        { t: 2.4, pos: [.25, 1.4], rh: [.4, 1.56, -.68], rd: [.03, .45, -.89], rf: [0, -.85, -.5], re: [1, -.6, .2], fl: [-.27, 0, .2], fr: [.3, 0, -.5] },
        { t: 2.55, rh: [.38, 1.6, -.55], rd: [.05, .85, -.5], rf: [0, -.2, -1] },
        { t: 3.3, pos: [.05, 1.85], py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] }
      ] },
      { who: 'opp', female: true, keys: [
        { t: 0, pos: [-.85, -3.2], yaw: 180, py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.45, .95, -.58], rd: [.5, -.6, .35], rf: [0, .6, -.8], re: [1, -.6, .3], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: .2, rh: [.4, .72, -.72], rd: [.2, -.3, -.93], rf: [0, 1, -.35], re: [1, -.8, .2] },
        { t: .45, rh: [.2, 1.35, -.65], rd: [-.15, .95, -.25], rf: [0, .3, -1], re: [1, -.6, .3] },
        { t: 1, pos: [-.9, -3.4], py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: 3.3 }
      ] },
      { who: 'opp', keys: [
        { t: 0, pos: [.9, -3.4], yaw: 180, py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: 1.3 },
        { t: 1.45, py: .7 },
        { t: 1.75, py: .72, rh: [.4, .95, -.3], rd: [.6, .2, -.5], rf: [0, .4, -1], re: [1, -.5, .3] },
        { t: 1.95, rh: [.4, .95, -.5], rd: [.5, .1, -.85], rf: [0, .4, -1], re: [1, -.5, .3] },
        { t: 2.2, py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: 3.3 }
      ] }
    ],
    keys: [
      { t: 0, pos: [.3, 3.4], yaw: 0, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: .15, py: .9 },
      { t: .28, py: .82 },
      { t: .5, pos: [.35, 4.1], yaw: -50, py: .85, rh: [.33, 1.35, -.05], rd: [.35, .75, .45], rf: [1, 0, 0], re: [1, -.3, .3], lh: [-.38, 1.45, -.3], fl: [-.27, 0, -.18], fr: [.3, .1, .3] },
      { t: 1.15, pos: [.42, 4.95], yaw: -88, py: .86, pc: [.07, 0], tw: -20, ln: -4, rh: [.34, 1.47, .14], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.72, -.36], le: [-1, -.5, 0], fl: [-.4, 0, -.04], fr: [.32, 0, .1] },
      { t: 1.35, tw: -14, rh: [.3, 1.4, .2], rd: [.12, -.85, .45], rf: [1, 0, .2], re: [.5, 1, .3], lh: [-.42, 1.6, -.24] },
      { t: 1.55, yaw: -38, py: .9, pc: [-.06, -.04], tw: 14, ln: 14, rh: [.22, 2.04, -.44], rd: [.04, .72, -.69], rf: [0, -.35, -1], re: [1, -.15, .25], lh: [-.22, 1.15, .1], le: [-1, -1, .5], fr: [.28, .09, .1] },
      { t: 1.77, yaw: -8, py: .82, tw: 22, ln: 26, rh: [-.3, .95, -.42], rd: [-.4, -.75, -.5], rf: [-.5, -.2, -1], re: [1, -.6, 0], lh: [-.28, .95, .12], fl: [-.33, 0, -.02], fr: [.1, .03, -.4] },
      { t: 2.25, pos: [.4, 4], yaw: 0, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: 2.9, pos: [.3, 3.6] },
      { t: 3.3 }
    ]
  }
},
{
  id: 'phong-thu-doi', lv: 4, n: 'Phòng thủ ngang hàng', en: 'Side-by-side defence',
  s: 'Khi bên mình nâng cầu, hai người đứng ngang hàng, mỗi người lo một nửa sân để đỡ đập.',
  grip: ['Cầm trái tay hoặc hơi lệch về trái tay', 'Ngón cái áp lên mặt rộng sau cán, cầm ngắn và lỏng. Mặt trái vợt che được cả trước người lẫn bên trái nên đỡ nhanh hơn.'],
  after: { h: 'Giữ thế thấp, chờ cơ hội', d: 'Đỡ xong vẫn đứng thấp, vợt trước người. Nếu đối thủ buộc phải nâng cầu thì bên mình chuyển sang tấn công trước – sau.', t: 1.7 },
  steps: [
    { p: 0, h: 'Mình nâng cầu: chuyển ngang hàng', d: 'Bên nào vừa nâng cầu lên thì phải phòng thủ. Hai người lùi về giữa sân, đứng ngang hàng, mỗi người lo một nửa sân theo chiều dọc.' },
    { p: 1, h: 'Hạ thấp, vợt trước người', d: 'Hạ thấp trọng tâm, chân rộng bằng hoặc hơn vai, người quay thẳng về phía người đập. Vợt trước bụng, chếch sang trái.' },
    { p: 2, h: 'Nhún bật khi đối thủ đập', d: 'Nhún nhẹ đúng lúc đối thủ chạm cầu để phản xạ kịp.' },
    { p: 3, h: 'Chặn ngắn hoặc đỡ dài', d: 'Chặn nhẹ cho cầu rơi xa người đứng lưới của đối thủ, hoặc đẩy dài, đỡ ngang để lấy lại thế chủ động.' },
    { p: 4, h: 'Chờ cơ hội phản công', d: 'Đỡ xong vẫn giữ thế thấp. Đối thủ nâng cầu là chuyển ngay sang trước – sau.' }
  ],
  err: [
    ['Đứng thẳng người', 'Cú đập trong đánh đôi rất nhanh, đứng cao là không kịp đỡ cầu thấp. Hạ thấp, chân rộng.',
      { part: 'legs', sai: 'Đứng thẳng, chân hẹp', dung: 'Hạ thấp, chân rộng', edit: k => { if (k.t >= .35) { k.py = .92; k.ln = 4; k.fl = [-.27, 0, k.fl[2]]; k.fr = [.27, 0, k.fr[2]]; } } }],
    ['Vung vợt khi đỡ', 'Vung thì cầu bổng lên, đối thủ đập tiếp. Chỉ chặn ngắn, lùi vợt rất ít.',
      { part: 'armR', sai: 'Vung vợt, cầu bổng giữa sân', dung: 'Chặn ngắn, cầu rơi gần lưới', edit: k => { if (k.t === 1.1) { k.rh = [-.35, .95, -.1]; k.rd = [-.85, -.2, .4]; } if (k.t === 1.55) { k.rh = [.15, 1.6, -.45]; k.rd = [.2, .9, -.3]; k.rf = [0, .3, -1]; } }, rally: { hits: [[.9, 2], [1.3, 0]], to: [-1.0, 0, -3.4], tout: 1.2 } }],
    ['Đứng lệch một trước một sau', 'Phòng thủ mà đứng trước – sau thì đối thủ đập vào người đứng trước hoặc vào khoảng trống bên cạnh. Đứng ngang hàng.'],
    ['Cả hai cùng đỡ một quả', 'Cầu vào giữa hai người dễ chạm vợt nhau hoặc cùng bỏ. Thống nhất trước: thường người đứng bên trái (thuận tay phải) đỡ cầu giữa bằng trái tay, hoặc gọi to “của tôi”.']
  ],
  dr: [
    'Bạn tập đứng trên ghế đập xuống liên tục; hai người đứng ngang hàng đỡ, 3 hiệp × 1 phút.',
    'Đỡ luân phiên ngắn và dài theo hiệu lệnh, để quen đổi mặt vợt.'
  ],
  anim: {
    dur: 2.8, view: 'wide', dist: 11.5, target: [0, 1, .3],
    phases: [[0, .4, 'Lùi về ngang hàng'], [.4, .82, 'Hạ thấp'], [.82, 1.15, 'Nhún bật'], [1.15, 1.55, 'Chặn cầu'], [1.55, 2.8, 'Giữ thế thấp']],
    focus: [
      { t: [.38, .78], part: 'legs', label: 'Hạ thấp, đứng ngang hàng với đồng đội' },
      { t: [.95, 1.2], part: 'armR', label: 'Vợt trước người, chếch sang trái' },
      { t: [1.24, 1.4], part: 'wrist', label: 'Chặn ngắn, cầu rơi xa người đứng lưới' }
    ],
    rally: { hits: [[.9, 2], [1.3, 0]], to: [-1.3, 0, -.9], tout: .85 },
    team: [
      { who: 'mate', female: true, keys: [
        { t: 0, pos: [-.85, 3.6], yaw: 0, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: .35, py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: .75, py: .8 },
        { t: .88, py: .71 },
        { t: 1.1, py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: 2.8 }
      ] },
      { who: 'opp', keys: [
        { t: 0, pos: [.2, -4.3], yaw: 180, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: .35, pos: [.3, -4.85], yaw: 92, py: .86, pc: [.07, 0], tw: -20, ln: -4, rh: [.34, 1.47, .14], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.72, -.36], le: [-1, -.5, 0], fl: [-.4, 0, -.04], fr: [.32, 0, .1] },
        { t: .7, tw: -14, rh: [.3, 1.4, .2], rd: [.12, -.85, .45], rf: [1, 0, .2], re: [.5, 1, .3], lh: [-.42, 1.6, -.24] },
        { t: .9, yaw: 142, py: .9, pc: [-.06, -.04], tw: 14, ln: 14, rh: [.22, 2.04, -.44], rd: [.04, .72, -.69], rf: [0, -.35, -1], re: [1, -.15, .25], lh: [-.22, 1.15, .1], le: [-1, -1, .5], fr: [.28, .09, .1] },
        { t: 1.12, yaw: 172, py: .82, tw: 22, ln: 26, rh: [-.3, .95, -.42], rd: [-.4, -.75, -.5], rf: [-.5, -.2, -1], re: [1, -.6, 0], lh: [-.28, .95, .12], fl: [-.33, 0, -.02], fr: [.1, .03, -.4] },
        { t: 1.7, pos: [.25, -4.2], yaw: 180, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: 2.8 }
      ] },
      { who: 'opp', female: true, keys: [
        { t: 0, pos: [-.1, -1.95], yaw: 180, py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
        { t: .8, py: .86 },
        { t: .95, py: .78 },
        { t: 1.2, py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
        { t: 2.8 }
      ] }
    ],
    keys: [
      { t: 0, pos: [.85, 3.6], yaw: 0, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: .35, py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
      { t: .75, py: .8 },
      { t: .88, py: .71 },
      { t: 1.1, rh: [-.02, 1, -.4], rd: [-.6, .35, -.72], rf: [-.2, .3, -1] },
      { t: 1.3, rh: [-.1, 1, -.55], rd: [-.55, .3, -.78], rf: [-.1, .45, -1], re: [1, -.3, .5] },
      { t: 1.55, rh: [-.08, 1.02, -.56], rd: [-.55, .3, -.78], rf: [-.1, .45, -1], re: [1, -.3, .5] },
      { t: 2.1, py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
      { t: 2.8 }
    ]
  }
},
{
  id: 'danh-doi', lv: 4, n: 'Xoay vòng khi đánh đôi', en: 'Doubles rotation',
  s: 'Đổi đội hình trước sau và hai bên khi tấn công, phòng thủ.',
  after: { h: 'Luôn xem ai vừa nâng cầu', d: 'Quy tắc dễ nhớ: bên nào vừa nâng cầu lên thì đứng ngang hàng phòng thủ; bên nào được đánh cầu từ trên xuống thì đứng trước – sau tấn công.', t: 4.2 },
  steps: [
    { p: 0, h: 'Mình nâng cầu', d: 'Bạn đang đứng trước lưới mà phải nâng cầu lên. Từ lúc này bên mình mất thế tấn công.' },
    { p: 1, h: 'Chuyển sang ngang hàng', d: 'Người nâng cầu lùi về một bên giữa sân, đồng đội từ phía sau dịch sang bên còn lại. Hai người đứng ngang hàng để đỡ đập.' },
    { p: 2, h: 'Đỡ đập', d: 'Người bị đập vào phía mình thì đỡ. Đỡ ngắn hoặc đỡ ngang để buộc đối thủ phải nâng cầu.' },
    { p: 3, h: 'Đối thủ nâng cầu', d: 'Khi đối thủ buộc phải nâng cầu lên, bên mình lấy lại thế tấn công.' },
    { p: 4, h: 'Chuyển sang trước – sau', d: 'Người ở phía cầu bay tới lùi về sau để đập, người kia lên trước lưới, đứng quanh chữ T, vợt giơ cao.' },
    { p: 5, h: 'Tấn công', d: 'Người sau đập, người trước chờ chặn cú đỡ yếu.' }
  ],
  err: [
    ['Nâng cầu xong vẫn đứng ở lưới', 'Đứng lại lưới khi bên mình đang phòng thủ thì đồng đội phải một mình lo cả sân sau. Nâng cầu xong lùi về ngay.',
      { part: 'feet', sai: 'Nâng cầu xong vẫn đứng lưới', dung: 'Lùi về đứng ngang hàng', edit: k => { if (k.t >= 1.6 && k.t <= 3.05) { k.pos = [.3, 1.8]; k.py = .82; k.rh = [.3, 1.5, -.45]; k.rd = [.05, .95, -.3]; k.rf = [0, .2, -1]; k.re = [1, -.8, .3]; k.fl = [-.27, 0, .02]; k.fr = [.3, 0, -.12]; } } }],
    ['Đối thủ nâng cầu mà vẫn đứng ngang hàng', 'Đứng ngang hàng khi được tấn công thì không ai giữ lưới, cú đập của đồng đội bị đỡ ngắn dễ dàng. Lên lưới ngay.',
      { part: 'feet', sai: 'Vẫn đứng ngang hàng, bỏ trống lưới', dung: 'Lên lưới, thành trước – sau', edit: k => { if (k.t >= 3.5) { k.pos = [.85, 3.4]; k.py = .74; k.rh = [.05, 1.0, -.42]; k.rd = [-.45, .45, -.77]; k.rf = [0, .3, -1]; k.fl = [-.42, 0, 0]; k.fr = [.42, 0, 0]; } } }],
    ['Không gọi nhau', 'Cầu vào giữa hai người mà không ai gọi thì dễ cùng bỏ hoặc va vợt. Gọi to “của tôi” hoặc “của bạn”.']
  ],
  dr: [
    'Tập 2 đánh 2 chậm: huấn luyện viên hô “nâng” hoặc “đập”, cả đội chuyển đội hình theo, 3 hiệp × 2 phút.',
    'Đánh đôi tự do, sau mỗi pha nhắc nhau ai vừa nâng cầu và đội hình đúng là gì.'
  ],
  anim: {
    dur: 5.2, view: 'wide', dist: 12.5, target: [0, 1, 1.3],
    phases: [[0, .95, 'Mình nâng cầu'], [.95, 2.05, 'Chuyển ngang hàng'], [2.05, 2.55, 'Đỡ đập'], [2.55, 3.05, 'Đối thủ nâng cầu'], [3.05, 4.15, 'Chuyển trước – sau'], [4.15, 5.2, 'Tấn công']],
    focus: [
      { t: [.75, .98], part: 'wrist', label: 'Mình nâng cầu lên' },
      { t: [1.2, 2.0], part: 'feet', label: 'Lùi về, đứng ngang hàng với đồng đội' },
      { t: [3.1, 3.95], part: 'feet', label: 'Đối thủ nâng cầu: lên lưới' },
      { t: [4.0, 4.5], part: 'armR', label: 'Đứng quanh chữ T, vợt giơ cao' }
    ],
    rally: { hits: [[.2, 2], [.9, 0], [2.05, 3], [2.45, 1], [3.0, 2], [4.15, 1]], to: [.6, 0, -3.6], tout: .4 },
    team: [
      { who: 'mate', female: true, keys: [
        { t: 0, pos: [-.1, 4.4], yaw: 0, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: 1 },
        { t: 1.6, pos: [-.6, 3.8], py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: 2, pos: [-.85, 3.45], py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: 2.25, py: .71, rh: [-.02, 1, -.4], rd: [-.6, .35, -.72], rf: [-.2, .3, -1] },
        { t: 2.45, rh: [-.1, 1, -.55], rd: [-.55, .3, -.78], rf: [-.1, .45, -1], re: [1, -.3, .5] },
        { t: 2.7, py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: 3.05 },
        { t: 3.35, pos: [-.7, 4.1], yaw: -50, py: .85, rh: [.33, 1.35, -.05], rd: [.35, .75, .45], rf: [1, 0, 0], re: [1, -.3, .3], lh: [-.38, 1.45, -.3], fl: [-.27, 0, -.18], fr: [.3, .1, .3] },
        { t: 3.75, pos: [-.55, 4.85], yaw: -88, py: .86, pc: [.07, 0], tw: -20, ln: -4, rh: [.34, 1.47, .14], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.72, -.36], le: [-1, -.5, 0], fl: [-.4, 0, -.04], fr: [.32, 0, .1] },
        { t: 3.95, tw: -14, rh: [.3, 1.4, .2], rd: [.12, -.85, .45], rf: [1, 0, .2], re: [.5, 1, .3], lh: [-.42, 1.6, -.24] },
        { t: 4.15, yaw: -38, py: .9, pc: [-.06, -.04], tw: 14, ln: 14, rh: [.22, 2.04, -.44], rd: [.04, .72, -.69], rf: [0, -.35, -1], re: [1, -.15, .25], lh: [-.22, 1.15, .1], le: [-1, -1, .5], fr: [.28, .09, .1] },
        { t: 4.37, yaw: -8, py: .82, tw: 22, ln: 26, rh: [-.3, .95, -.42], rd: [-.4, -.75, -.5], rf: [-.5, -.2, -1], re: [1, -.6, 0], lh: [-.28, .95, .12], fl: [-.33, 0, -.02], fr: [.1, .03, -.4] },
        { t: 5.2, pos: [-.4, 4.2], yaw: 0, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] }
      ] },
      { who: 'opp', female: true, keys: [
        { t: 0, pos: [-.35, -1.5], yaw: 180, py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.38, 1.25, -.72], rd: [.1, .3, -.95], rf: [0, 1, -.15], re: [1, -.4, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
        { t: .2, rh: [.38, 1.28, -.76], rd: [.1, .36, -.93] },
        { t: .6, pos: [-.3, -2], py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
        { t: 2.3 },
        { t: 2.75, pos: [-.6, -1.45], py: .74, ln: 22, rh: [.45, .95, -.58], rd: [.5, -.6, .35], rf: [0, .6, -.8], re: [1, -.6, .3], lh: [-.55, 1.05, .35], le: [-1, -.3, .5], fl: [-.26, 0, .38], fr: [.3, 0, -.82] },
        { t: 3, rh: [.4, .72, -.72], rd: [.2, -.3, -.93], rf: [0, 1, -.35], re: [1, -.8, .2] },
        { t: 3.2, rh: [.2, 1.35, -.65], rd: [-.15, .95, -.25], rf: [0, .3, -1], re: [1, -.6, .3] },
        { t: 3.75, pos: [-.8, -3.3], py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: 5.2 }
      ] },
      { who: 'opp', keys: [
        { t: 0, pos: [.4, -3.8], yaw: 180, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: 1.2, pos: [.45, -4.4], yaw: 120, py: .85 },
        { t: 1.6, pos: [.5, -4.95], yaw: 92, py: .86, pc: [.07, 0], tw: -20, ln: -4, rh: [.34, 1.47, .14], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.72, -.36], le: [-1, -.5, 0], fl: [-.4, 0, -.04], fr: [.32, 0, .1] },
        { t: 1.85, tw: -14, rh: [.3, 1.4, .2], rd: [.12, -.85, .45], rf: [1, 0, .2], re: [.5, 1, .3], lh: [-.42, 1.6, -.24] },
        { t: 2.05, yaw: 142, py: .9, pc: [-.06, -.04], tw: 14, ln: 14, rh: [.22, 2.04, -.44], rd: [.04, .72, -.69], rf: [0, -.35, -1], re: [1, -.15, .25], lh: [-.22, 1.15, .1], le: [-1, -1, .5], fr: [.28, .09, .1] },
        { t: 2.27, yaw: 172, py: .82, tw: 22, ln: 26, rh: [-.3, .95, -.42], rd: [-.4, -.75, -.5], rf: [-.5, -.2, -1], re: [1, -.6, 0], lh: [-.28, .95, .12], fl: [-.33, 0, -.02], fr: [.1, .03, -.4] },
        { t: 2.8, pos: [.45, -4.2], yaw: 180, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: 3.75, pos: [.85, -3.35], py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: 5.2 }
      ] }
    ],
    keys: [
      { t: 0, pos: [.2, 2], yaw: 0, py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
      { t: .15, py: .88 },
      { t: .28, py: .78 },
      { t: .55, pos: [.35, 1.45], yaw: -10, py: .74, ln: 22, rh: [.45, .95, -.58], rd: [.5, -.6, .35], rf: [0, .6, -.8], re: [1, -.6, .3], lh: [-.55, 1.05, .35], le: [-1, -.3, .5], fl: [-.26, 0, .38], fr: [.3, 0, -.82] },
      { t: .9, rh: [.4, .72, -.72], rd: [.2, -.3, -.93], rf: [0, 1, -.35], re: [1, -.8, .2] },
      { t: 1.1, rh: [.2, 1.35, -.65], rd: [-.15, .95, -.25], rf: [0, .3, -1], re: [1, -.6, .3] },
      { t: 1.6, pos: [.7, 2.8], yaw: 0, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: 2, pos: [.85, 3.4], py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
      { t: 2.6 },
      { t: 3.05 },
      { t: 3.5, pos: [.4, 2.5], py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
      { t: 4, pos: [.1, 2] },
      { t: 5.2 }
    ]
  }
},

/* Thêm cho cặp nam nữ. female: true ở anim (người chính) hoặc ở thành viên team: vẽ tóc buộc đuôi ngựa. */
{
  id: 'nam-giao', lv: 4, n: 'Nam giao, nữ đứng trước', en: 'Mixed: man serves',
  s: 'Nam giao từ xa hơn một chút, nữ ngồi thấp phía trước rồi giữ lưới ngay sau cú giao.',
  grip: ['Cầm trái tay, cầm ngắn', 'Nam giao thấp trái tay như đánh đôi. Nữ cầm vợt thuận tay, giơ vợt lên trước mặt.'],
  after: { h: 'Vào đúng đội hình ngay', d: 'Giao xong nữ đã ở lưới, nam lùi về giữa sân sau. Đôi nam nữ có ngay đội hình tấn công nữ trước, nam sau.', t: 1.75 },
  steps: [
    { p: 0, h: 'Nam đứng lùi, nữ ngồi thấp phía trước', d: 'Nam đứng sau vạch giao cầu gần khoảng một bước (không quá hai chiều dài vợt). Nữ đứng trước nam, gần vạch giao cầu, hạ thấp người để không che cầu, vợt giơ lên.' },
    { p: 1, h: 'Nam giao thấp', d: 'Giao trái tay, cầu sát mép lưới. Vì đứng lùi hơn đánh đôi nam nên càng phải giao thật thấp.' },
    { p: 2, h: 'Nữ chặn cú trả ở lưới', d: 'Cú đỡ giao về lưới là của nữ: đứng dậy, bước lên chặn hoặc đẩy cầu xuống ngay.' },
    { p: 3, h: 'Nữ trước, nam sau', d: 'Nam lo cầu về giữa và cuối sân, nữ lo phần lưới. Không ai chạy sang phần của người kia.' }
  ],
  err: [
    ['Nữ đứng cao che tầm giao', 'Nữ đứng thẳng ngay trước thì nam không thấy đích, cầu có thể chạm người. Ngồi thấp, lệch một chút về giữa sân.'],
    ['Nam giao xong lao lên lưới', 'Nữ đã giữ lưới, nam lao lên thì hai người cùng ở trước, bỏ trống cuối sân. Nam giao xong lùi về.',
      { part: 'feet', sai: 'Nam giao xong lao lên lưới', dung: 'Nam giao xong lùi về sau', edit: k => { if (k.t >= 1.75) { k.pos = [.4, 2.25]; k.py = .82; } } }],
    ['Nam đứng quá xa', 'Đứng quá xa thì cầu bay lâu, đối thủ lao lên đập. Chỉ lùi khoảng một bước sau vạch giao cầu gần.']
  ],
  dr: [
    'Nam giao 20 quả, nữ ngồi trước; mỗi quả nữ bật lên chạm vợt vào lưới ngay sau cú giao.',
    'Đối thủ tập trả lưới, nữ chặn; nam chỉ lùi về giữa sân sau, 3 hiệp × 10 quả.'
  ],
  anim: {
    dur: 3, view: 'wide', dist: 11.5, target: [0, 1, .6],
    phases: [[0, .95, 'Chuẩn bị'], [.95, 1.3, 'Nam giao'], [1.3, 2.2, 'Nữ chặn lưới'], [2.2, 3, 'Nữ trước, nam sau']],
    focus: [
      { t: [.15, .85], part: 'feet', label: 'Nam đứng lùi khoảng một bước' },
      { t: [.98, 1.16], part: 'wrist', label: 'Giao thấp, sát mép lưới' },
      { t: [1.8, 2.4], part: 'feet', label: 'Nam lùi về, để nữ giữ lưới' }
    ],
    rally: { held: true, hits: [[1.1, 0], [1.6, 2], [2.05, 1]], to: [.9, 0, -3.4], tout: .5 },
    team: [
      { who: 'mate', female: true, keys: [
        { t: 0, pos: [0, 2.3], yaw: 0, py: .66, pc: [0, 0], tw: 0, ln: 26, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.34, 0, .05], fr: [.34, 0, -.1] },
        { t: 1.15 },
        { t: 1.3, py: .72 },
        { t: 1.6, pos: [-.05, 1.9], py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
        { t: 1.9, pos: [-.2, 1.55], py: .74, ln: 22, rh: [.36, 1.34, -.72], rd: [.1, .5, -.86], rf: [0, .6, -.8], re: [1, -.4, .3], lh: [-.55, 1.05, .35], le: [-1, -.3, .5], fl: [-.26, 0, .38], fr: [.3, 0, -.82] },
        { t: 2.05, rh: [.36, 1.36, -.8], rd: [.1, .3, -.95], rf: [0, .95, -.3] },
        { t: 2.2 },
        { t: 2.6, pos: [0, 1.85], py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
        { t: 3 }
      ] },
      { who: 'opp', female: true, keys: [
        { t: 0, pos: [-.5, -2.3], yaw: 180, py: .8, pc: [0, 0], tw: 0, ln: 18, rh: [.32, 1.55, -.3], rd: [.05, .95, -.2], rf: [0, .2, -1], re: [1, -.6, .3], lh: [-.3, 1.25, -.3], le: [-1, -1, .2], fl: [-.2, 0, -.3], fr: [.25, 0, .25] },
        { t: .95 },
        { t: 1.05, py: .86 },
        { t: 1.18, py: .76 },
        { t: 1.5, pos: [-.4, -1.75], py: .74, ln: 22, rh: [.38, 1.2, -.7], rd: [.1, .3, -.95], rf: [0, 1, -.15], re: [1, -.4, .3], lh: [-.55, 1.05, .35], le: [-1, -.3, .5], fl: [-.26, 0, .38], fr: [.3, 0, -.82] },
        { t: 1.6, rh: [.38, 1.24, -.74], rd: [.1, .36, -.93] },
        { t: 1.75 },
        { t: 2.15, pos: [-.5, -2.2], py: .8, pc: [0, 0], tw: 0, ln: 18, rh: [.32, 1.55, -.3], rd: [.05, .95, -.2], rf: [0, .2, -1], re: [1, -.6, .3], lh: [-.3, 1.25, -.3], le: [-1, -1, .2], fl: [-.2, 0, -.3], fr: [.25, 0, .25] },
        { t: 3 }
      ] },
      { who: 'opp', keys: [
        { t: 0, pos: [.35, -3.9], yaw: 180, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: 1.05, py: .9 },
        { t: 1.2, py: .8 },
        { t: 1.7, pos: [.2, -3.5], py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: 3 }
      ] }
    ],
    keys: [
      { t: 0, pos: [.55, 2.95], yaw: 8, py: .9, pc: [0, 0], tw: 0, ln: 12, rh: [.1, 1.05, -.3], rd: [-.3, .6, -.75], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.25, 1.05, -.3], le: [-1, -1, .2], fl: [-.2, 0, .16], fr: [.17, 0, -.2] },
      { t: .6, rh: [.04, 1, -.28], rd: [-.72, -.25, -.65], rf: [-.2, .1, -1], re: [1, 0, .3], lh: [-.3, .98, -.5], le: [-1, -.6, .4] },
      { t: .95, rh: [.06, .99, -.2] },
      { t: 1.1, rh: [0, 1.01, -.36] },
      { t: 1.3, rh: [.2, 1.3, -.45], rd: [-.1, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.25, 1.05, -.3], le: [-1, -1, .2] },
      { t: 1.75, pos: [.45, 3.45], yaw: 0, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: 2.4, pos: [.25, 3.75], py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: 3 }
    ]
  }
},
{
  id: 'nu-luoi', lv: 4, n: 'Nữ giữ lưới', en: 'Mixed: woman at the net',
  s: 'Nữ đứng quanh chữ T, vợt giơ cao, chặn mọi cú cầu về lưới khi nam đang tấn công.',
  grip: ['Cầm ngắn, thuận tay', 'Nhích tay lên gần cổ vợt, cầm lỏng để đổi nhanh giữa thuận tay và trái tay. Đầu vợt luôn ở trên mép lưới.'],
  after: { h: 'Trở lại chữ T', d: 'Chặn xong lùi nửa bước về chữ T, vợt vẫn giơ cao. Không quay đầu nhìn đồng đội đập.', t: 2.9 },
  steps: [
    { p: 0, h: 'Đứng quanh chữ T, vợt cao', d: 'Đứng gần chỗ vạch giữa gặp vạch giao cầu gần, chân trước chân sau, đầu vợt cao ngang mặt. Nhìn về phía đối thủ.' },
    { p: 1, h: 'Cầu qua đầu là của nam', d: 'Cầu cao về sau thì để nam đánh. Nữ không quay lại nhìn, giữ nguyên vị trí và dịch ngang theo hướng cầu đi.' },
    { p: 2, h: 'Đoán hướng đỡ', d: 'Nam đập thẳng thì cú đỡ thường về cùng phía. Dịch sang phía đó một chút để chặn sớm.' },
    { p: 3, h: 'Chặn cầu trên mép lưới', d: 'Bước lên, đón cầu khi cầu còn cao hơn mép lưới, chụp hoặc đẩy dốc xuống. Động tác ngắn, chủ yếu bằng cổ tay và ngón tay.' },
    { p: 4, h: 'Về lại chữ T', d: 'Chặn xong lùi về, vợt vẫn giơ cao, sẵn sàng cho cú tiếp theo.' }
  ],
  err: [
    ['Hạ vợt khi chờ', 'Vợt thả thấp thì cầu đỡ ngang nhanh vượt qua trước khi kịp đưa vợt lên. Đầu vợt luôn ngang mặt.',
      { part: 'armR', sai: 'Vợt thả thấp khi chờ', dung: 'Vợt giơ ngang mặt', edit: k => { if (k.t <= 1.75) { k.rh = [.28, .85, -.3]; k.rd = [.2, -.6, -.75]; k.rf = [1, 0, 0]; } } }],
    ['Quay lại nhìn đồng đội đập', 'Quay đầu là mất nửa nhịp, cú đỡ ngắn đã qua lưới. Luôn nhìn về phía đối thủ, nghe tiếng đập.'],
    ['Đứng sát lưới quá', 'Sát lưới thì cầu đỡ ngang bay qua đầu. Đứng quanh chữ T, bước lên khi chặn.'],
    ['Lùi về đuổi cầu cao', 'Cầu qua đầu là của nam. Lùi về là bỏ trống lưới và có thể va vợt với đồng đội.']
  ],
  dr: [
    'Bạn đứng bên kia trả lưới ngắn và đỡ ngang luân phiên, nữ đứng chữ T chặn, 3 hiệp × 20 quả.',
    'Tập 2 đánh 2: nam đập, đối thủ đỡ; nữ chỉ được chặn ở lưới, không lùi qua vạch giao cầu gần.'
  ],
  anim: {
    dur: 3.3, view: 'wide', dist: 12.5, target: [0, 1, 1.1], female: true,
    phases: [[0, .45, 'Đối thủ nâng cầu'], [.45, 1.45, 'Giữ lưới'], [1.45, 1.95, 'Đoán hướng đỡ'], [1.95, 2.4, 'Chặn cầu'], [2.4, 3.3, 'Về chữ T']],
    focus: [
      { t: [.5, 1.4], part: 'armR', label: 'Đứng chữ T, vợt cao, không quay lại' },
      { t: [1.6, 1.95], part: 'feet', label: 'Dịch về phía cú đỡ' },
      { t: [2.08, 2.3], part: 'wrist', label: 'Chặn khi cầu còn trên mép lưới' }
    ],
    rally: { hits: [[.2, 2], [1.55, 1], [1.95, 3], [2.2, 0]], to: [-.6, 0, -2.5], tout: .35 },
    team: [
      { who: 'mate', keys: [
        { t: 0, pos: [.1, 3.4], yaw: 0, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: .15, py: .9 },
        { t: .28, py: .82 },
        { t: .5, pos: [.15, 4.1], yaw: -50, py: .85, rh: [.33, 1.35, -.05], rd: [.35, .75, .45], rf: [1, 0, 0], re: [1, -.3, .3], lh: [-.38, 1.45, -.3], fl: [-.27, 0, -.18], fr: [.3, .1, .3] },
        { t: 1.15, pos: [.25, 4.95], yaw: -88, py: .86, pc: [.07, 0], tw: -20, ln: -4, rh: [.34, 1.47, .14], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.72, -.36], le: [-1, -.5, 0], fl: [-.4, 0, -.04], fr: [.32, 0, .1] },
        { t: 1.35, tw: -14, rh: [.3, 1.4, .2], rd: [.12, -.85, .45], rf: [1, 0, .2], re: [.5, 1, .3], lh: [-.42, 1.6, -.24] },
        { t: 1.55, yaw: -38, py: .9, pc: [-.06, -.04], tw: 14, ln: 14, rh: [.22, 2.04, -.44], rd: [.04, .72, -.69], rf: [0, -.35, -1], re: [1, -.15, .25], lh: [-.22, 1.15, .1], le: [-1, -1, .5], fr: [.28, .09, .1] },
        { t: 1.77, yaw: -8, py: .82, tw: 22, ln: 26, rh: [-.3, .95, -.42], rd: [-.4, -.75, -.5], rf: [-.5, -.2, -1], re: [1, -.6, 0], lh: [-.28, .95, .12], fl: [-.33, 0, -.02], fr: [.1, .03, -.4] },
        { t: 2.25, pos: [.2, 4], yaw: 0, py: .84, pc: [0, 0], tw: 0, ln: 12, sb: 0, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
        { t: 3.3 }
      ] },
      { who: 'opp', female: true, keys: [
        { t: 0, pos: [-.85, -3.2], yaw: 180, py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.45, .95, -.58], rd: [.5, -.6, .35], rf: [0, .6, -.8], re: [1, -.6, .3], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: .2, rh: [.4, .72, -.72], rd: [.2, -.3, -.93], rf: [0, 1, -.35], re: [1, -.8, .2] },
        { t: .45, rh: [.2, 1.35, -.65], rd: [-.15, .95, -.25], rf: [0, .3, -1], re: [1, -.6, .3] },
        { t: 1, pos: [-.9, -3.4], py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: 3.3 }
      ] },
      { who: 'opp', keys: [
        { t: 0, pos: [.9, -3.4], yaw: 180, py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: 1.3 },
        { t: 1.45, py: .7 },
        { t: 1.75, py: .72, rh: [.4, .95, -.3], rd: [.6, .2, -.5], rf: [0, .4, -1], re: [1, -.5, .3] },
        { t: 1.95, rh: [.4, .95, -.5], rd: [.5, .1, -.85], rf: [0, .4, -1], re: [1, -.5, .3] },
        { t: 2.2, py: .74, pc: [0, 0], tw: 0, ln: 18, rh: [.05, 1, -.42], rd: [-.45, .45, -.77], rf: [0, .3, -1], re: [1, -.4, .5], lh: [-.3, .98, -.25], le: [-1, -1, .2], fl: [-.42, 0, 0], fr: [.42, 0, 0] },
        { t: 3.3 }
      ] }
    ],
    keys: [
      { t: 0, pos: [.05, 1.95], yaw: 0, py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
      { t: .15, py: .88 },
      { t: .28, py: .78 },
      { t: .6, py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
      { t: 1.45 },
      { t: 1.75, pos: [.15, 1.75], fl: [-.27, 0, .05], fr: [.3, 0, -.25] },
      { t: 2, pos: [.28, 1.45], rh: [.38, 1.62, -.6], rd: [.05, .85, -.5], rf: [0, -.2, -1], re: [1, -.6, .2], fl: [-.27, 0, .2], fr: [.3, 0, -.5] },
      { t: 2.2, rh: [.4, 1.56, -.68], rd: [.03, .45, -.89], rf: [0, -.85, -.5], re: [1, -.6, .2] },
      { t: 2.35, rh: [.38, 1.6, -.55], rd: [.05, .85, -.5], rf: [0, -.2, -1] },
      { t: 2.9, pos: [.1, 1.9], py: .82, pc: [0, 0], tw: 0, ln: 16, rh: [.3, 1.5, -.45], rd: [.05, .95, -.3], rf: [0, .2, -1], re: [1, -.8, .3], lh: [-.3, 1.2, -.3], le: [-1, -1, .2], fl: [-.27, 0, .02], fr: [.3, 0, -.12] },
      { t: 3.3 }
    ]
  }
},

/* ===================== KỸ THUẬT LỪA ===================== */
{
  id: 'lua', lv: 5, n: 'Giữ vợt, hất cầu', en: 'Hold and flick',
  s: 'Lên lưới y như sắp đánh lưới nhẹ, giữ vợt đứng yên một nhịp rồi bất ngờ vẩy cổ tay hất cầu cao ra cuối sân.',
  trick: ['Bạn lao lên lưới, vợt đưa ra trước, mặt vợt ngửa sát dưới cầu, giống hệt một cú đánh lưới nhẹ. Họ bước lên để chặn cú lưới.', 'Một cú hất cầu cao, sâu ra cuối sân, vượt qua đầu họ.', 'Giữ vợt đứng yên khoảng nửa giây ngay dưới cầu. Mọi cú đánh ở lưới đều bắt đầu từ tư thế này, nên đối thủ không đoán được, và thường bước lên trước khi bạn đánh.', 'Cầu đối thủ bỏ nhỏ còn cao, ngang hoặc trên mép lưới. Cầu đã rơi thấp thì không còn thời gian giữ.'],
  grip: ['Cầm vợt thuận tay, cầm thật lỏng', 'Cầm lỏng để cổ tay đổi hướng vợt vào phút cuối. Ở lưới, cầm ngắn một chút để vẩy nhanh.'],
  after: { h: 'Lùi về giữa ngay', d: 'Cú lừa hất cầu ra cuối sân nên đối thủ phải lùi gấp. Mình cũng lùi về giữa sân ngay, chuẩn bị cho quả trả về.', t: 1.95 },
  steps: [
    { p: 0, h: 'Lên lưới như sắp đánh lưới', d: 'Lên lưới bằng bước đệm rồi bước chặn chân phải. Tay cầm vợt duỗi ra trước, mặt vợt ngửa, đầu vợt cao ngang mép lưới, y hệt lúc chuẩn bị đánh lưới.' },
    { p: 1, h: 'Giữ vợt đứng yên một nhịp', d: 'Dừng vợt ngay dưới cầu khoảng nửa giây, tay và vợt không nhúc nhích. Mắt nhìn cầu, không nhìn ra cuối sân. Đối thủ thấy vậy sẽ tưởng bạn đánh lưới và bước lên.' },
    { p: 2, h: 'Vẩy cổ tay hất cầu ra sau', d: 'Khi đối thủ vừa nhích lên, siết nhanh các ngón tay và vẩy cổ tay từ dưới lên. Cánh tay gần như không vung. Cầu bay cao, sâu ra cuối sân.' },
    { p: 3, h: 'Lùi về giữa', d: 'Đẩy chân phải lùi về giữa sân, vợt trước ngực, chuẩn bị cho cú trả về.' }
  ],
  err: [
    ['Lùi vợt ra sau sớm', 'Lùi vợt lấy đà là đối thủ biết ngay mình sắp nâng cầu. Giữ vợt ở tư thế đánh lưới, chỉ vẩy cổ tay vào phút cuối.',
      { part: 'armR', sai: 'Lùi vợt sớm, lộ ý nâng cầu', dung: 'Giữ vợt như đánh lưới đến phút cuối', edit: k => { if (k.t === 1.0 || k.t === 1.25) { k.rh = [.45, .95, -.55]; k.rd = [.5, -.6, .35]; k.rf = [0, .6, -.8]; } } }],
    ['Giữ vợt quá lâu', 'Giữ lâu thì cầu rơi thấp, không còn đánh được cú nào tốt. Chỉ giữ một nhịp rất ngắn khi cầu còn cao.'],
    ['Cú nào cũng lừa', 'Lừa nhiều thì đối thủ quen và chờ sẵn. Đánh thật nhiều lần rồi mới xen một cú lừa.']
  ],
  dr: [
    'Bạn tập bỏ nhỏ; bạn lên lưới giữ vợt rồi theo hiệu lệnh đánh lưới hoặc hất cầu, 3 hiệp × 12 quả.',
    'Ghi hình bản thân: cú đánh lưới và cú hất cầu phải giống nhau cho tới lúc chạm cầu.'
  ],
  anim: {
    dur: 3.2, view: 'q', dist: 4.6,
    phases: [[0, .95, 'Lên lưới'], [.95, 1.3, 'Giữ vợt'], [1.3, 1.5, 'Hất cầu'], [1.5, 3.2, 'Lùi về']],
    focus: [
      { t: [.5, .9], part: 'armR', label: 'Vợt ra trước như sắp đánh lưới' },
      { t: [1.0, 1.28], part: 'wrist', label: 'Giữ vợt đứng yên một nhịp' },
      { t: [1.3, 1.45], part: 'wrist', label: 'Vẩy cổ tay hất cầu ra sau' },
      { t: [1.7, 2.2], part: 'feet', label: 'Lùi về giữa sân' }
    ],
    shuttle: { tc: 1.38, from: [-.3, 2.4, -4.6], tin: 1.2, to: [-.9, 0, -6.2], tout: 1.5 },
    keys: [
      { t: 0, pos: [.2, 3.4], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: .15, py: .9, fl: [-.28, .06, -.05], fr: [.28, .06, .05] },
      { t: .32, py: .8, fl: [-.34, 0, -.05], fr: [.34, 0, .05] },
      { t: .52, pos: [.36, 2.95], yaw: -8, py: .82, fl: [-.3, 0, .02], fr: [.3, 0, -.15] },
      { t: .74, pos: [.55, 2.35], yaw: -15, py: .8, fl: [-.28, 0, .15], fr: [.3, 0, -.42], rh: [.35, 1.2, -.5], rd: [.2, .5, -.85], rf: [0, .8, -.5] },
      { t: 1.0, pos: [.72, 1.65], yaw: -20, py: .74, ln: 22, fr: [.3, 0, -.82], fl: [-.26, 0, .38], rh: [.38, 1.36, -.72], rd: [.1, .3, -.95], rf: [0, 1, -.15], re: [1, -.4, .3], lh: [-.55, 1.05, .35], le: [-1, -.3, .5] },
      { t: 1.25, rh: [.38, 1.33, -.74], rd: [.12, .22, -.97] },
      { t: 1.38, rh: [.38, 1.3, -.72], rd: [.1, .55, -.83], rf: [0, .95, .3] },
      { t: 1.55, rh: [.32, 1.6, -.6], rd: [.02, .97, -.2], rf: [0, .3, -1] },
      { t: 2.0, pos: [.5, 2.6], yaw: -10, py: .8, ln: 16, fr: [.3, 0, -.3], fl: [-.27, 0, .15], rh: [.3, 1.3, -.45], rd: [.1, .9, -.4], rf: [0, .2, -1], lh: [-.3, 1.1, -.25], le: [-1, -1, .2] },
      { t: 2.6, pos: [.25, 3.4], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], re: [1, -1, .3], lh: [-.26, 1.12, -.3], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: 3.2 }
    ]
  }
},
{
  id: 'lua-cheo', lv: 5, n: 'Giả đẩy thẳng, đánh chéo', en: 'Fake straight, cross-court push',
  s: 'Bước lên đẩy cầu với mặt vợt hướng thẳng, đến lúc chạm cầu mới xoay mặt vợt để cầu bay chéo sân.',
  trick: ['Mặt vợt của bạn hướng thẳng về phía trước, giống một cú đẩy thẳng xuống giữa sân. Họ dịch sang phía cú thẳng.', 'Một cú đẩy chéo, thấp, rơi ở góc giữa sân bên kia.', 'Cánh tay và người vẫn hướng thẳng. Chỉ có ngón cái, ngón trỏ xoay cán vợt khoảng một phần tám vòng vào lúc chạm cầu, quá muộn để đối thủ đọc được.', 'Đối thủ bỏ nhỏ hoặc đỡ ngắn lên giữa sân trước, cầu còn ngang mặt. Hay dùng trong đánh đôi.'],
  grip: ['Cầm vợt thuận tay, cầm ngắn, thật lỏng', 'Ngón cái và ngón trỏ xoay cán vợt để đổi hướng mặt vợt, cánh tay gần như giữ nguyên.'],
  after: { h: 'Về giữa, vợt giữ cao', d: 'Cầu chéo bay thấp và nhanh, đối thủ thường chỉ kịp đỡ yếu. Lùi về giữa sân trước, vợt giơ cao chờ chặn tiếp.', t: 1.55 },
  steps: [
    { p: 0, h: 'Nhún bật, đọc cầu ngắn', d: 'Đứng giữa sân hơi lệch lên trước, nhún bật đúng lúc đối thủ chạm cầu để bật lên nhanh.' },
    { p: 1, h: 'Bước lên, mặt vợt hướng thẳng', d: 'Bước chân phải lên, vợt giơ cao trước mặt, mặt vợt dựng đứng nhìn thẳng về lưới, y như sắp đẩy thẳng.' },
    { p: 2, h: 'Giữ một nhịp ngắn', d: 'Giữ vợt đứng yên một chút, chưa tới nửa giây. Đối thủ thấy mặt vợt hướng thẳng sẽ dịch về phía đó.' },
    { p: 3, h: 'Xoay mặt vợt, đẩy chéo', d: 'Lúc chạm cầu, ngón cái và ngón trỏ xoay cán vợt cho mặt vợt quay sang chéo, rồi đẩy ngắn. Vai và người không xoay theo. Cầu bay chéo, thấp, ngược phía đối thủ vừa dịch.' },
    { p: 4, h: 'Lùi về', d: 'Lùi về giữa sân trước, vợt vẫn giơ cao, chờ chặn tiếp.' }
  ],
  err: [
    ['Xoay người theo hướng cầu', 'Xoay vai hay xoay người sang chéo là đối thủ đọc được ngay. Người và vai vẫn hướng thẳng, chỉ cổ tay đổi hướng.',
      { part: 'hips', sai: 'Xoay người sớm, lộ hướng chéo', dung: 'Người giữ thẳng, chỉ cổ tay xoay', edit: k => { if (k.t >= .85 && k.t <= 1.25) k.yaw = 18; } }],
    ['Đổi hướng quá sớm', 'Xoay mặt vợt từ lúc bước lên thì không còn là lừa nữa. Giữ mặt vợt hướng thẳng đến sát lúc chạm cầu.'],
    ['Đánh chéo mạnh tay', 'Đánh chéo quá mạnh thì cầu bay ra ngoài biên dọc. Chỉ đẩy ngắn, cầu đi chéo là đủ.']
  ],
  dr: [
    'Bạn tập đánh lưới nhẹ; bạn lên đẩy, lúc thẳng lúc chéo, bạn tập đoán hướng. Ai đoán sai nhiều là bạn lừa tốt.',
    'Ghi hình từ phía trước: cú đẩy thẳng và cú đẩy chéo phải giống nhau cho tới lúc chạm cầu.'
  ],
  anim: {
    dur: 2.9, view: 'q', dist: 4.8,
    phases: [[0, .4, 'Nhún bật'], [.4, .95, 'Bước lên'], [.95, 1.2, 'Giữ vợt'], [1.2, 1.4, 'Đánh chéo'], [1.4, 2.9, 'Lùi về']],
    focus: [
      { t: [.55, .92], part: 'armR', label: 'Mặt vợt nhìn thẳng như sắp đẩy thẳng' },
      { t: [.97, 1.18], part: 'wrist', label: 'Giữ vợt đứng yên một nhịp' },
      { t: [1.2, 1.38], part: 'wrist', label: 'Xoay cổ tay, đưa cầu chéo sân' },
      { t: [1.6, 2.0], part: 'feet', label: 'Lùi về giữa sân trước' }
    ],
    shuttle: { tc: 1.3, from: [-.4, .7, -.8], tin: .95, to: [-2.2, 0, -3.9], tout: .75 },
    keys: [
      { t: 0, pos: [.2, 2.9], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: .15, py: .9, fl: [-.28, .06, -.05], fr: [.28, .06, .05] },
      { t: .32, py: .8, fl: [-.34, 0, -.05], fr: [.34, 0, .05] },
      { t: .9, pos: [.45, 2.2], yaw: -12, py: .8, ln: 16, fr: [.3, 0, -.55], fl: [-.27, 0, .25], rh: [.38, 1.15, -.45], rd: [.08, .9, -.42], rf: [0, .1, -1], re: [1, -.8, .3], lh: [-.4, 1.05, -.1] },
      { t: 1.18, rh: [.38, 1.15, -.5], rd: [.08, .9, -.43], rf: [0, .1, -1] },
      { t: 1.3, rh: [.3, 1.15, -.68], rd: [-.2, .86, -.47], rf: [-.65, -.3, -.7], re: [1, -.6, .2] },
      { t: 1.45, rh: [.24, 1.17, -.7], rd: [-.28, .86, -.42], rf: [-.7, -.2, -.68] },
      { t: 1.9, pos: [.25, 2.9], yaw: 0, py: .84, ln: 14, fr: [.28, 0, .05], fl: [-.28, 0, -.05], rh: [.27, 1.3, -.4], rd: [.08, .95, -.3], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3] },
      { t: 2.9 }
    ]
  }
},
{
  id: 'lua-bo-nho', lv: 5, n: 'Giả nâng cầu, bỏ nhỏ', en: 'Fake lift, net drop',
  s: 'Lùi vợt lấy đà như sắp nâng cầu cao ra cuối sân, đến sát lúc chạm thì hãm vợt lại, đặt nhẹ cầu rơi sát lưới.',
  trick: ['Bạn hạ thấp người, lùi vợt ra sau lấy đà như sắp hất cầu cao. Họ lùi về sau để đón cầu cao.', 'Một cú bỏ nhỏ nhẹ, cầu qua sát mép lưới rồi rơi ngay.', 'Phần lấy đà phải giống hệt cú nâng cầu thật. Chỉ trong khoảng 10 cm cuối trước khi chạm cầu, bạn mới hãm vợt và nới lỏng tay.', 'Đối thủ đánh cầu xuống giữa sân hoặc sân trước và đang chờ bạn nâng cao, ví dụ sau cú đập hoặc cú cắt của họ.'],
  grip: ['Cầm vợt thuận tay, cầm lỏng', 'Cầm lỏng để hãm vợt vào phút cuối. Lúc chạm cầu chỉ siết nhẹ các ngón tay, không vung.'],
  after: { h: 'Lên giữ lưới', d: 'Đối thủ đã lùi về sau chờ cầu cao nên phải lao lên vội, thường chỉ nâng được cầu yếu. Đứng lại ở giữa sân trước, vợt giơ cao chờ đập.', t: 1.95 },
  steps: [
    { p: 0, h: 'Nhún bật', d: 'Đứng giữa sân, nhún bật đúng lúc đối thủ đánh cầu xuống.' },
    { p: 1, h: 'Bước lên, lấy đà như nâng cầu', d: 'Bước chặn bằng chân phải, hạ thấp người, vợt lùi ra sau và xuống thấp như sắp hất cầu cao. Đối thủ thấy vậy sẽ lùi về sau.' },
    { p: 2, h: 'Hãm vợt, đặt cầu', d: 'Ngay trước khi chạm cầu, hãm vợt lại và nới lỏng tay. Chỉ đẩy nhẹ mặt vợt ngửa dưới cầu, như đặt cầu qua lưới. Cầu qua sát mép lưới rồi rơi ngay.' },
    { p: 3, h: 'Theo đà ngắn', d: 'Vợt dừng ngay trước người, không vung lên cao. Vung theo là cầu bay bổng.' },
    { p: 4, h: 'Lùi về giữa sân trước', d: 'Lùi nửa bước, vợt giơ cao, chờ cú nâng yếu của đối thủ để tấn công.' }
  ],
  err: [
    ['Không lấy đà', 'Không lùi vợt ra sau thì đối thủ biết ngay là bỏ nhỏ và đứng chờ ở lưới. Lấy đà giống hệt lúc nâng cầu.',
      { part: 'armR', sai: 'Không lấy đà, lộ ý bỏ nhỏ', dung: 'Lấy đà như sắp nâng cầu', edit: k => { if (k.t === 1.0 || k.t === 1.18) { k.rh = [.4, 1.0, -.72]; k.rd = [.15, .35, -.92]; k.rf = [0, .95, -.3]; } } }],
    ['Hãm vợt không kịp', 'Vung hết lực thì cầu bay cao ra giữa sân, đối thủ đập ngay. Hãm vợt trước khi chạm cầu, chỉ đặt nhẹ.',
      { part: 'wrist', sai: 'Không hãm, cầu bay bổng', dung: 'Hãm vợt, cầu rơi sát lưới', shuttle: { to: [.4, 0, -3.6], tout: 1.2 } }],
    ['Đứng nhìn cầu', 'Bỏ nhỏ xong mà đứng nhìn thì không kịp chặn cú trả. Lùi về giữa sân trước ngay.']
  ],
  dr: [
    'Bạn tập bỏ nhỏ vào giữa sân; bạn lên lấy đà như nâng, xen kẽ nâng thật và bỏ nhỏ, 3 hiệp × 12 quả.',
    'Nhờ bạn tập đứng giữa sân bên kia và đoán: ai đoán đúng ít nghĩa là động tác chuẩn bị đã giống nhau.'
  ],
  anim: {
    dur: 3.1, view: 'q', dist: 5,
    phases: [[0, .4, 'Nhún bật'], [.4, 1.2, 'Lấy đà như nâng'], [1.2, 1.4, 'Hãm vợt, đặt cầu'], [1.4, 1.7, 'Theo đà ngắn'], [1.7, 3.1, 'Lùi về']],
    focus: [
      { t: [.95, 1.18], part: 'armR', label: 'Vợt lùi ra sau như sắp nâng cầu' },
      { t: [1.22, 1.38], part: 'wrist', label: 'Hãm vợt, chỉ đặt nhẹ' },
      { t: [1.42, 1.65], part: 'armR', label: 'Vợt dừng trước người' },
      { t: [1.9, 2.4], part: 'feet', label: 'Lùi về giữa sân trước' }
    ],
    shuttle: { tc: 1.3, from: [.8, 2.3, -3.4], tin: 1.55, to: [.7, 0, -.7], tout: .95 },
    keys: [
      { t: 0, pos: [.2, 3.7], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: .2, py: .9, fl: [-.28, .06, -.05], fr: [.28, .06, .05] },
      { t: .35, py: .8, fl: [-.34, 0, -.05], fr: [.34, 0, .05] },
      { t: .7, pos: [.75, 3.0], yaw: -20, py: .82 },
      { t: 1.0, pos: [1.15, 2.35], yaw: -25, py: .72, ln: 22, fr: [.32, 0, -.8], fl: [-.26, 0, .35], rh: [.45, .95, -.58], rd: [.5, -.6, .35], rf: [0, .6, -.8], re: [1, -.6, .3], lh: [-.55, 1.05, .35], le: [-1, -.3, .5] },
      { t: 1.18, rh: [.46, .92, -.6], rd: [.52, -.55, .4] },
      { t: 1.3, rh: [.42, .8, -.74], rd: [.25, -.3, -.92], rf: [0, 1, -.15], re: [1, -.8, .2] },
      { t: 1.5, rh: [.38, .86, -.8], rd: [.2, -.1, -.97], rf: [0, 1, -.2] },
      { t: 2.1, pos: [.6, 2.9], yaw: -8, py: .82, ln: 14, fr: [.28, 0, .05], fl: [-.28, 0, -.05], rh: [.27, 1.3, -.4], rd: [.08, .95, -.3], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2] },
      { t: 2.5, pos: [.4, 3.0], yaw: 0, py: .84 },
      { t: 3.1 }
    ]
  }
},
{
  id: 'lua-kep', lv: 5, n: 'Động tác kép ở lưới', en: 'Double motion at the net',
  s: 'Làm hai động tác liền nhau: đưa vợt như sắp đánh lưới chéo, rồi rút vợt về hất cầu thẳng ra cuối sân.',
  trick: ['Đầu vợt của bạn đưa sang trái, mặt vợt quay về phía chéo sân, như sắp đánh một cú lưới chéo. Họ dịch sang phía cú chéo.', 'Một cú hất cầu thẳng, cao ra cuối sân, đúng phía họ vừa bỏ trống.', 'Động tác thứ nhất phải đủ rõ để đối thủ tin. Động tác thứ hai rút về phải thật nhanh, chủ yếu bằng cổ tay. Cả hai chỉ mất khoảng nửa giây.', 'Cầu đối thủ bỏ nhỏ còn cao trên mép lưới, bạn lên lưới sớm và còn dư thời gian. Cầu thấp thì không kịp làm hai động tác.'],
  grip: ['Cầm vợt thuận tay, cầm ngắn, thật lỏng', 'Cầm lỏng để đưa vợt đi một hướng rồi rút về thật nhanh. Chỉ siết tay lúc chạm cầu.'],
  after: { h: 'Lùi về giữa ngay', d: 'Đối thủ đã dịch sang phía cú chéo nên phải quay lại chạy ra cuối sân. Mình lùi về giữa sân, chờ quả trả yếu.', t: 1.95 },
  steps: [
    { p: 0, h: 'Lên lưới', d: 'Lên lưới bằng bước đệm, bước chặn bằng chân phải, vợt đưa ra trước, mặt vợt ngửa, chạm cầu càng cao càng tốt.' },
    { p: 1, h: 'Động tác thứ nhất: giả đánh chéo', d: 'Đưa đầu vợt sang trái khoảng một gang tay, mặt vợt quay về phía chéo sân như sắp đánh lưới chéo. Đối thủ thấy vậy sẽ dịch sang phía đó.' },
    { p: 2, h: 'Động tác thứ hai: rút vợt, hất thẳng', d: 'Rút vợt về bên phải thật nhanh rồi vẩy cổ tay từ dưới lên, hất cầu thẳng, cao ra cuối sân, phía ngược với chỗ đối thủ vừa dịch tới.' },
    { p: 3, h: 'Lùi về giữa', d: 'Đẩy chân phải lùi về giữa sân, vợt trước ngực.' }
  ],
  err: [
    ['Động tác giả quá nhỏ', 'Đưa vợt chỉ một chút thì đối thủ không tin là đánh chéo. Động tác thứ nhất phải rõ ràng, giống một cú đánh chéo thật.',
      { part: 'wrist', sai: 'Giả quá nhỏ, đối thủ không tin', dung: 'Đưa vợt rõ sang phía chéo', edit: k => { if (k.t === 1.12) { k.rh = [.36, 1.36, -.74]; k.rd = [.05, .3, -.95]; k.rf = [-.1, .95, -.2]; } } }],
    ['Làm khi cầu đã thấp', 'Động tác kép tốn thời gian. Cầu xuống dưới mép lưới thì không kịp làm hai động tác, chỉ dùng khi chạm cầu được cao.'],
    ['Lần nào cũng làm', 'Đối thủ quen rồi sẽ đứng chờ. Xen động tác kép giữa những cú đánh lưới thật.']
  ],
  dr: [
    'Bạn tập bỏ nhỏ; bạn lên lưới, giả chéo rồi hất thẳng, 3 hiệp × 10 quả. Tập chậm trước rồi tăng tốc dần.',
    'Đổi chiều: giả hất thẳng rồi đánh lưới chéo, để đối thủ không đoán được.'
  ],
  anim: {
    dur: 3.2, view: 'q', dist: 4.6,
    phases: [[0, .95, 'Lên lưới'], [.95, 1.18, 'Giả đánh chéo'], [1.18, 1.45, 'Rút vợt, hất thẳng'], [1.45, 3.2, 'Lùi về']],
    focus: [
      { t: [.5, .9], part: 'armR', label: 'Vợt ra trước như sắp đánh lưới' },
      { t: [1.0, 1.17], part: 'wrist', label: 'Giả đánh chéo: mặt vợt quay sang trái' },
      { t: [1.2, 1.42], part: 'wrist', label: 'Rút vợt về, hất cầu thẳng' },
      { t: [1.7, 2.2], part: 'feet', label: 'Lùi về giữa sân' }
    ],
    shuttle: { tc: 1.36, from: [-.3, 2.4, -4.6], tin: 1.25, to: [1.0, 0, -6.2], tout: 1.5 },
    keys: [
      { t: 0, pos: [.2, 3.4], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.12, -.3], le: [-1, -1, .2], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: .15, py: .9, fl: [-.28, .06, -.05], fr: [.28, .06, .05] },
      { t: .32, py: .8, fl: [-.34, 0, -.05], fr: [.34, 0, .05] },
      { t: .52, pos: [.36, 2.95], yaw: -8, py: .82, fl: [-.3, 0, .02], fr: [.3, 0, -.15] },
      { t: .74, pos: [.55, 2.35], yaw: -15, py: .8, fl: [-.28, 0, .15], fr: [.3, 0, -.42], rh: [.35, 1.2, -.5], rd: [.2, .5, -.85], rf: [0, .8, -.5] },
      { t: 1.0, pos: [.72, 1.65], yaw: -20, py: .74, ln: 22, fr: [.3, 0, -.82], fl: [-.26, 0, .38], rh: [.38, 1.36, -.72], rd: [.1, .3, -.95], rf: [0, 1, -.15], re: [1, -.4, .3], lh: [-.55, 1.05, .35], le: [-1, -.3, .5] },
      { t: 1.12, rh: [.26, 1.36, -.78], rd: [-.3, .3, -.9], rf: [-.65, .72, -.2] },
      { t: 1.26, rh: [.42, 1.32, -.68], rd: [.18, .25, -.95], rf: [0, .98, .1] },
      { t: 1.36, rh: [.4, 1.3, -.72], rd: [.1, .55, -.83], rf: [0, .95, .3] },
      { t: 1.55, rh: [.32, 1.6, -.6], rd: [.02, .97, -.2], rf: [0, .3, -1] },
      { t: 2.0, pos: [.5, 2.6], yaw: -10, py: .8, ln: 16, fr: [.3, 0, -.3], fl: [-.27, 0, .15], rh: [.3, 1.3, -.45], rd: [.1, .9, -.4], rf: [0, .2, -1], lh: [-.3, 1.1, -.25], le: [-1, -1, .2] },
      { t: 2.6, pos: [.25, 3.4], yaw: 0, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], re: [1, -1, .3], lh: [-.26, 1.12, -.3], fl: [-.28, 0, -.05], fr: [.28, 0, .05] },
      { t: 3.2 }
    ]
  }
},
{
  id: 'lua-dap', lv: 5, n: 'Giả đập thẳng, bỏ nhỏ chéo', en: 'Fake smash, cross-court slice drop',
  s: 'Giương vợt và vung nhanh như sắp đập thẳng, nhưng chạm cầu bằng mặt vợt nghiêng để cầu đi chậm, chéo sân, rơi sát lưới góc bên kia.',
  trick: ['Bạn lùi về sau cầu, tay trái chỉ lên, vung tay nhanh và mạnh như một cú đập thẳng. Họ hạ thấp người, lùi lại chờ đỡ đập.', 'Một cú bỏ nhỏ chéo, cầu đi chậm và rơi sát lưới ở góc chéo.', 'Tốc độ vung tay giữ nguyên như đập. Cầu chậm lại là do mặt vợt nghiêng, quẹt chéo qua đế cầu chứ không đánh thẳng vào, nên đối thủ không thấy tay bạn giảm tốc.', 'Bạn đã đập nhiều lần trong trận, đối thủ đang lùi sâu chờ đập. Cầu cao, bạn vào vị trí sớm.'],
  grip: ['Cầm vợt thuận tay, cầm lỏng', 'Cầm lỏng để mặt vợt xoay chéo lúc chạm cầu. Siết tay mạnh là cầu bay nhanh, mất tác dụng bỏ nhỏ.'],
  after: { h: 'Tiến lên giữa sân', d: 'Đối thủ đã lùi chờ cú đập nên phải lao chéo lên lưới, thường chỉ nâng được cầu ngắn. Tiến lên giữa sân, sẵn sàng tấn công tiếp.', t: 1.95 },
  steps: [
    { p: 1, h: 'Lùi về cuối sân', d: 'Xoay người sang phải, lùi bằng bước đệm ra phía sau cầu.' },
    { p: 2, h: 'Giương vợt như sắp đập', d: 'Tay trái chỉ lên cầu, vợt giương sau đầu, người nghiêng như chuẩn bị một cú đập thẳng.' },
    { p: 3, h: 'Vung nhanh, mặt vợt nghiêng quẹt chéo', d: 'Vung tay nhanh như đập. Lúc chạm, xoay cẳng tay cho mặt vợt nghiêng, quẹt từ phải sang trái qua đế cầu. Cầu đi chậm, chéo sân, rơi sát lưới góc bên kia.' },
    { p: 4, h: 'Theo đà, tiến lên', d: 'Vợt theo đà xuống chéo trước người, rồi tiến lên giữa sân chờ cú nâng ngắn.' }
  ],
  err: [
    ['Vung chậm từ đầu', 'Vung chậm thì đối thủ biết ngay là bỏ nhỏ. Vung nhanh như đập, chỉ mặt vợt chéo làm cầu chậm lại.'],
    ['Chạm cầu bằng mặt vợt thẳng', 'Mặt vợt thẳng thì cầu bay thẳng và xa, thành cú phông hoặc đập hụt lực. Nghiêng mặt vợt để quẹt chéo qua cầu.',
      { part: 'wrist', sai: 'Mặt vợt thẳng, cầu bay xa', dung: 'Mặt vợt nghiêng, cầu rơi chéo sát lưới', shuttle: { to: [-.6, 0, -4.2], tout: 1.0 } }],
    ['Quay người theo hướng chéo', 'Quay người sang chéo sớm là lộ hướng cầu. Người vẫn hướng như đập thẳng, chỉ mặt vợt đổi hướng.']
  ],
  dr: [
    'Bạn tập nâng cầu cao; bạn xen kẽ đập thẳng thật và bỏ nhỏ chéo với cùng một động tác, 3 hiệp × 12 quả.',
    'Đặt một chiếc khăn ở góc lưới chéo, bỏ nhỏ chéo cho cầu rơi lên khăn.'
  ],
  anim: {
    dur: 3.2, view: 'q', dist: 5.2,
    phases: [[0, .35, 'Nhún, quay'], [.35, .85, 'Lùi về'], [.85, 1.15, 'Giương vợt như đập'], [1.15, 1.35, 'Cắt chéo'], [1.35, 3.2, 'Tiến lên giữa']],
    focus: [
      { t: [.4, .8], part: 'feet', label: 'Lùi bằng bước đệm' },
      { t: [.86, 1.1], part: 'armR', label: 'Giương vợt y như sắp đập' },
      { t: [1.18, 1.36], part: 'wrist', label: 'Mặt vợt nghiêng, quẹt chéo qua cầu' },
      { t: [1.42, 1.62], part: 'armR', label: 'Theo đà xuống trước người' },
      { t: [1.9, 2.4], part: 'feet', label: 'Tiến lên giữa sân' }
    ],
    shuttle: { tc: 1.3, from: [-.4, 2.4, -3.8], tin: 1.75, to: [-2.1, 0, -2.1], tout: .95 },
    keys: [
      { t: 0, pos: [.25, 3.7], yaw: 0, py: .84, ln: 12, rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], lh: [-.26, 1.06, -.32] },
      { t: .15, py: .9, fl: [-.27, .07, -.05], fr: [.28, .07, .06] },
      { t: .3, py: .82, fl: [-.32, 0, -.06], fr: [.33, 0, .08] },
      { t: .55, pos: [.35, 4.5], yaw: -50, py: .85, fr: [.3, .1, .32], fl: [-.27, 0, -.18], rh: [.33, 1.35, -.05], rd: [.35, .75, .45], rf: [1, 0, 0], re: [1, -.3, .3], lh: [-.38, 1.4, -.3] },
      { t: .85, pos: [.45, 5.3], yaw: -85, py: .86, pc: [.07, 0], tw: -18, ln: -4, fl: [-.4, 0, -.04], fr: [.32, 0, .1], rh: [.34, 1.47, .14], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.72, -.36], le: [-1, -.5, 0] },
      { t: 1.05, tw: -14, rh: [.3, 1.4, .2], rd: [.12, -.85, .45], rf: [1, 0, .2], re: [.5, 1, .3], lh: [-.42, 1.6, -.24] },
      { t: 1.3, yaw: -50, py: .9, pc: [-.03, 0], tw: 6, ln: 6, rh: [.22, 2.1, -.2], rd: [.04, .96, -.28], rf: [-.6, .3, -.75], re: [1, -.1, .3], lh: [-.24, 1.22, .06], le: [-1, -1, .5], fr: [.3, .07, .12] },
      { t: 1.55, yaw: -30, py: .86, tw: 10, ln: 10, rh: [.05, 1.5, -.5], rd: [-.3, .55, -.78], rf: [-.5, .1, -.85], re: [1, -.6, .2], lh: [-.26, 1.0, .1] },
      { t: 1.95, pos: [.35, 4.6], yaw: 0, py: .85, tw: 0, ln: 12, pc: [0, 0], rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07] },
      { t: 2.5, pos: [.25, 3.4], py: .84 },
      { t: 3.2 }
    ]
  }
},
{
  id: 'lua-giao', lv: 5, n: 'Giả giao thấp, vẩy cao', en: 'Flick serve',
  s: 'Đứng và cầm vợt y như giao cầu thấp, đến lúc chạm cầu thì dùng ngón cái bật vợt lên, đưa cầu bay qua đầu người đỡ ra cuối sân.',
  trick: ['Bạn đứng, cầm vợt và đưa vợt y hệt mọi quả giao thấp. Họ nhích lên, chờ chặn cầu ngay trên lưới.', 'Cầu bay cao vượt qua đầu họ, rơi gần đường giao cầu cuối sân.', 'Đà vợt ngắn như giao thấp. Lực chỉ đến từ ngón cái đẩy mạnh vào cán vợt lúc chạm cầu, nên người đỡ không kịp thấy khác biệt.', 'Người đỡ đứng sát vạch giao cầu, nhổm lên chờ chặn quả giao thấp. Hay dùng trong đánh đôi.'],
  grip: ['Cầm vợt trái tay, cầm ngắn', 'Cầm y như giao thấp. Cú vẩy đến từ ngón cái đẩy mạnh vào cán vợt, cánh tay gần như không đổi.'],
  after: { h: 'Lùi về, chờ cú đập', d: 'Người đỡ phải lùi gấp và thường chỉ đập hoặc phông vội. Lùi nửa bước, vợt giơ trước người chờ đỡ.', t: 1.9 },
  steps: [
    { p: 0, h: 'Đứng như giao thấp', d: 'Chân phải trước, vợt trái tay trước người, đầu vợt chúc xuống, y hệt lúc chuẩn bị giao cầu thấp.' },
    { p: 1, h: 'Cầm cầu, giữ nhịp quen', d: 'Cầm cầu ngay trước mặt vợt. Giữ đúng nhịp như mọi quả giao thấp, không dừng lâu hơn hay nhanh hơn.' },
    { p: 2, h: 'Ngón cái bật vợt, cầu bay cao', d: 'Lúc chạm cầu, ngón cái đẩy mạnh vào cán làm đầu vợt bật lên. Cánh tay gần như đứng yên. Cầu bay vọt qua đầu người đỡ, rơi gần đường giao cầu cuối sân.' },
    { p: 3, h: 'Lùi về, vợt trước người', d: 'Không lên lưới như giao thấp. Lùi nửa bước, vợt giơ trước người chờ đỡ cú đập.' }
  ],
  err: [
    ['Lấy đà dài', 'Lùi vợt ra sau lấy đà là người đỡ biết ngay sắp giao cao. Đà vợt phải ngắn như giao thấp, lực đến từ ngón cái.'],
    ['Cầu không đủ cao', 'Cầu bay thấp và chậm thì người đỡ chỉ cần giơ vợt là đập được. Vẩy dứt khoát để cầu vượt hẳn qua tầm vợt.',
      { part: 'wrist', sai: 'Vẩy yếu, cầu thấp ngang tầm vợt', dung: 'Vẩy dứt khoát, cầu vượt qua đầu', shuttle: { to: [-.95, 0, -4.2], tout: .85 } }],
    ['Giao cao quá nhiều', 'Người đỡ sẽ đứng lùi chờ sẵn. Giao thấp là chính, chỉ thỉnh thoảng mới vẩy cao.']
  ],
  dr: [
    'Giao 10 quả thấp rồi 2 quả vẩy cao với cùng tư thế, nhờ bạn đứng đỡ đoán trước.',
    'Ghi hình từ phía người đỡ: hai kiểu giao phải giống nhau cho tới lúc chạm cầu.'
  ],
  anim: {
    dur: 3, view: 'q', dist: 4.6, poster: 1.2, opp: { pos: [-.9, -2.75] },
    keys: [
      { t: 0, pos: [.35, 2.55], yaw: 0, py: .9, ln: 12, fl: [-.2, 0, .16], fr: [.17, 0, -.2], rh: [.1, 1.05, -.3], rd: [-.3, .6, -.75], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.25, 1.05, -.3], le: [-1, -1, .2] },
      { t: .6, rh: [.04, 1.0, -.28], rd: [-.72, -.25, -.65], rf: [-.2, .1, -1], re: [1, 0, .3], lh: [-.3, .98, -.5], le: [-1, -.6, .4] },
      { t: .95, rh: [.06, .99, -.2] },
      { t: 1.12, rh: [0, 1.01, -.36] },
      { t: 1.24, rh: [-.02, 1.08, -.42], rd: [-.3, .75, -.6], rf: [-.1, .55, -.85] },
      { t: 1.4, rh: [-.02, 1.12, -.42], rd: [-.15, .92, -.36], lh: [-.25, 1.05, -.3], le: [-1, -1, .2] },
      { t: 1.9, pos: [.35, 2.85], py: .84, rh: [.2, 1.3, -.38], rd: [0, .92, -.38], rf: [0, .2, -1], re: [1, -1, .3] },
      { t: 3 }
    ],
    shuttle: { serve: true, td: 1.05, tc: 1.12, to: [-.95, 0, -5.8], tout: 1.6 },
    phases: [[0, .6, 'Đứng như giao thấp'], [.6, .98, 'Cầm cầu'], [.98, 1.4, 'Vẩy cao'], [1.4, 3, 'Lùi về']],
    focus: [
      { t: [.12, .55], part: 'feet', label: 'Đứng y như giao thấp' },
      { t: [.62, .95], part: 'armR', label: 'Vợt trái tay, đà rất ngắn' },
      { t: [1.0, 1.3], part: 'wrist', label: 'Ngón cái đẩy, đầu vợt bật lên' },
      { t: [1.5, 2.0], part: 'feet', label: 'Lùi nửa bước, không lên lưới' }
    ]
  }

}
];
window.LEVELS = [null, { n: 'Cơ bản', c: 'lv1' }, { n: 'Trung cấp', c: 'lv2' }, { n: 'Nâng cao', c: 'lv3' }, { n: 'Đánh đôi', c: 'lv4' }, { n: 'Kỹ thuật lừa', c: 'lv5' }];
