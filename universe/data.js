/* Số liệu và câu chữ của chuyến đi.
   Nguồn số liệu: NASA Planetary Fact Sheet (nssdc.gsfc.nasa.gov/planetary/factsheet), NASA Voyager, ESA/NASA.
   Khoảng cách tới hành tinh là lúc gần Trái Đất nhất tính theo quỹ đạo trung bình: |a − 1| AU. */
import { AU_KM, LY_KM } from './fmt.js';

export const LEVELS = [
  { id: 'earth', name: 'Trái Đất và Mặt Trăng' },
  { id: 'solar', name: 'Hệ Mặt Trời' },
  { id: 'stars', name: 'Các ngôi sao láng giềng' },
  { id: 'galaxy', name: 'Dải Ngân Hà' },
  { id: 'group', name: 'Nhóm thiên hà Địa phương' },
  { id: 'cosmic', name: 'Vũ trụ quan sát được' },
  { id: 'real', name: 'Hệ Mặt Trời đúng tỉ lệ thật' },
  { id: 'compare', name: 'So sánh kích thước' },
];

/* radiusKm: bán kính; aAU: bán trục lớn quỹ đạo; dayH: chu kỳ tự quay (giờ, âm = quay ngược); tex: tên ảnh trong tex/ */
export const BODIES = {
  'trai-dat': { name: 'Trái Đất', level: 'earth', radiusKm: 6371, aAU: 1, dayH: 23.93, tex: 'earth', color: '#2f6fb5', pick: true },
  'mat-trang': { name: 'Mặt Trăng', level: 'earth', radiusKm: 1737, dayH: 655.7, tex: 'moon', color: '#9a978f', pick: true },
  'iss': { name: 'Trạm vũ trụ quốc tế', level: 'earth', color: '#ffffff', pick: false },
  'james-webb': { name: 'Kính viễn vọng James Webb', level: 'earth', color: '#e8c36a', pick: true },
  'mat-troi': { name: 'Mặt Trời', level: 'solar', radiusKm: 695700, dayH: 609, tex: 'sun', color: '#ffb340', pick: true },
  'sao-thuy': { name: 'Sao Thủy', level: 'solar', radiusKm: 2440, aAU: 0.387, dayH: 1407.6, tex: 'mercury', color: '#9c8e80', pick: true },
  'sao-kim': { name: 'Sao Kim', level: 'solar', radiusKm: 6052, aAU: 0.723, dayH: -5832.5, tex: 'venus', color: '#e3c48a', pick: true },
  'sao-hoa': { name: 'Sao Hỏa', level: 'solar', radiusKm: 3390, aAU: 1.524, dayH: 24.6, tex: 'mars', color: '#c1502e', pick: true },
  'sao-moc': { name: 'Sao Mộc', level: 'solar', radiusKm: 69911, aAU: 5.203, dayH: 9.9, tex: 'jupiter', color: '#c9a37a', pick: true },
  'sao-tho': { name: 'Sao Thổ', level: 'solar', radiusKm: 58232, aAU: 9.537, dayH: 10.7, tex: 'saturn', color: '#dcc28f', pick: true },
  'sao-thien-vuong': { name: 'Sao Thiên Vương', level: 'solar', radiusKm: 25362, aAU: 19.19, dayH: -17.2, tex: 'uranus', color: '#9fd8e0', pick: true },
  'sao-hai-vuong': { name: 'Sao Hải Vương', level: 'solar', radiusKm: 24622, aAU: 30.07, dayH: 16.1, tex: 'neptune', color: '#4a6fe0', pick: true },
  'sao-diem-vuong': { name: 'Sao Diêm Vương', level: 'solar', radiusKm: 1188, aAU: 39.48, dayH: -153.3, color: '#cdb49a', pick: true },
  'voyager-1': { name: 'Tàu Voyager 1', level: 'solar', aAU: 170, color: '#ffffff', pick: true },
  'mat-troi-sao': { name: 'Mặt Trời', level: 'stars', color: '#fff2c0', pick: true },
  'proxima-centauri': { name: 'Proxima Centauri', level: 'stars', color: '#ff7a5c', pick: true },
  'alpha-centauri': { name: 'Alpha Centauri', level: 'stars', color: '#fff0d0', pick: true },
  'sirius': { name: 'Sao Thiên Lang (Sirius)', level: 'stars', color: '#cfe0ff', pick: true },
  'tinh-van-orion': { name: 'Tinh vân Orion', level: 'galaxy', tex: 'orion', color: '#ff8fb0', pick: true },
  'tru-cot': { name: 'Trụ cột của Sự sáng tạo', level: 'galaxy', tex: 'pillars', color: '#c9a35a', pick: true },
  'sgr-a': { name: 'Hố đen Sagittarius A*', level: 'galaxy', tex: 'sgra', color: '#ff9a3a', pick: true },
  'ngan-ha': { name: 'Dải Ngân Hà', level: 'galaxy', color: '#ffe6b8', pick: true },
  'andromeda': { name: 'Thiên hà Andromeda', level: 'group', color: '#e8dcff', pick: true },
  'tam-giac': { name: 'Thiên hà Tam Giác', level: 'group', color: '#cfe0ff', pick: true },
  'magellan-lon': { name: 'Mây Magellan Lớn', level: 'group', color: '#dfe8ff', pick: true },
  'magellan-nho': { name: 'Mây Magellan Nhỏ', level: 'group', color: '#dfe8ff', pick: true },
  'ria-vu-tru': { name: 'Rìa vũ trụ quan sát được', level: 'cosmic', color: '#9fb8ff', pick: true },
  // chỉ dùng trong cảnh so sánh kích thước
  'pollux': { name: 'Sao Pollux', level: 'compare', color: '#ffc98a', pick: true },
  'arcturus': { name: 'Sao Arcturus', level: 'compare', color: '#ffad6a', pick: true },
  'rigel': { name: 'Sao Rigel', level: 'compare', color: '#bcd2ff', pick: true },
  'antares': { name: 'Sao Antares', level: 'compare', color: '#ff7a4a', pick: true },
  'uy-scuti': { name: 'Sao UY Scuti', level: 'compare', color: '#ff6338', pick: true },
};

const AU = a => Math.abs(a - 1) * AU_KM;

/* Thẻ cho các thiên thể chạm được nhưng không nằm trong 16 điểm dừng */
export const EXTRA = {
  'mat-troi-sao': { distKm: AU_KM, text: 'Từ đây nhìn lại, Mặt Trời chỉ còn là một ngôi sao như mọi ngôi sao khác. Cả Hệ Mặt Trời của chúng ta nằm gọn trong chấm sáng nhỏ này.' },
  'alpha-centauri': { distKm: 4.37 * LY_KM, text: 'Hai ngôi sao giống Mặt Trời quay quanh nhau, cùng nhà với Proxima. Ở Nam bán cầu, nhìn bằng mắt thường thấy đây là ngôi sao sáng thứ ba trên trời.' },
  'sirius': { distKm: 8.6 * LY_KM, text: 'Ngôi sao sáng nhất trên bầu trời đêm. Nó sáng gấp 25 lần Mặt Trời và có một sao lùn trắng nhỏ đi kèm.' },
  'tam-giac': { distKm: 2.73e6 * LY_KM, text: 'Thiên hà lớn thứ ba trong nhóm, sau Andromeda và Ngân Hà. Trời thật tối thì người mắt tinh có thể nhìn thấy nó như một vệt mờ.' },
  'magellan-lon': { distKm: 160000 * LY_KM, text: 'Một thiên hà nhỏ đang quay quanh Ngân Hà. Ở Nam bán cầu, nó hiện lên như một đám mây sáng tách khỏi dải Ngân Hà.' },
  'magellan-nho': { distKm: 200000 * LY_KM, text: 'Em của Mây Magellan Lớn, cũng đang quay quanh Ngân Hà. Hai đám mây này được đặt theo tên nhà thám hiểm Magellan.' },
};

export const STOPS = [
  { id: 'trai-dat', level: 'earth', body: 'trai-dat', name: 'Trái Đất', distKm: 0,
    text: 'Hành tinh xanh, nhà của hơn 8 tỷ người. Trái Đất tự quay một vòng mất 24 giờ và đi quanh Mặt Trời mất 365 ngày. Chuyến đi bắt đầu từ đây.',
    facts: [['Đường kính', '12.742 km'], ['Tuổi', '4,5 tỷ năm'], ['Nước phủ', '71% bề mặt']] },
  { id: 'mat-trang', level: 'earth', body: 'mat-trang', name: 'Mặt Trăng', distKm: 384400,
    text: 'Người bạn đồng hành duy nhất của Trái Đất, lúc nào cũng quay một mặt về phía chúng ta. Năm 1969, con người lần đầu đặt chân lên đây.',
    facts: [['Đường kính', 'bằng ¼ Trái Đất'], ['Bạn nặng 60 kg thì ở đây chỉ còn', '10 kg'], ['Tàu Apollo bay tới mất', '3 ngày']] },
  { id: 'james-webb', level: 'earth', body: 'james-webb', name: 'Kính viễn vọng James Webb', distKm: 1.5e6,
    text: 'Kính viễn vọng không gian lớn nhất từng được phóng lên, đứng xa gấp 4 lần Mặt Trăng. Tấm gương vàng rộng 6,5 m của nó nhìn thấy cả những thiên hà ra đời từ hơn 13 tỷ năm trước.',
    facts: [['Phóng lên', '25/12/2021'], ['Tấm chắn nắng', 'to bằng sân quần vợt'], ['Nhiệt độ khi làm việc', '−233 °C']] },
  { id: 'mat-troi', level: 'solar', body: 'mat-troi', name: 'Mặt Trời', distKm: AU_KM,
    text: 'Một ngôi sao rất bình thường, nhưng to tới mức chứa vừa 1,3 triệu Trái Đất. Ánh nắng bạn thấy lúc này đã rời Mặt Trời từ 8 phút trước.',
    facts: [['Nhiệt độ bề mặt', '5.500 °C'], ['Đường kính', 'gấp 109 lần Trái Đất'], ['Chiếm', '99,8% khối lượng Hệ Mặt Trời']] },
  { id: 'sao-thuy', level: 'solar', body: 'sao-thuy', name: 'Sao Thủy', distKm: AU(0.387),
    text: 'Hành tinh nhỏ nhất và gần Mặt Trời nhất. Gần như không có không khí, nên ban ngày nóng 430 °C còn ban đêm lạnh −180 °C.',
    facts: [['Một năm', '88 ngày Trái Đất'], ['Từ bình minh tới bình minh', '176 ngày Trái Đất']] },
  { id: 'sao-kim', level: 'solar', body: 'sao-kim', name: 'Sao Kim', distKm: AU(0.723),
    text: 'Hành tinh nóng nhất, nóng hơn cả Sao Thủy, vì lớp mây dày giữ nhiệt như một cái nồi kín. Đây chính là sao Hôm, sao Mai sáng rực lúc chạng vạng.',
    facts: [['Nhiệt độ', '465 °C'], ['Áp suất không khí', 'gấp 92 lần Trái Đất'], ['Tự quay', 'ngược chiều các hành tinh khác']] },
  { id: 'sao-hoa', level: 'solar', body: 'sao-hoa', name: 'Sao Hỏa', distKm: AU(1.524),
    text: 'Hành tinh đỏ, vì đất ở đây đầy gỉ sắt. Sao Hỏa có núi lửa Olympus cao gần gấp 2,5 lần đỉnh Everest.',
    facts: [['Một ngày', '24 giờ 37 phút'], ['Bạn nặng 60 kg thì ở đây còn', '23 kg'], ['Xe tự hành đã lăn bánh', '6 chiếc']] },
  { id: 'sao-moc', level: 'solar', body: 'sao-moc', name: 'Sao Mộc', distKm: AU(5.203),
    text: 'Hành tinh lớn nhất, to tới mức chứa vừa hơn 1.300 Trái Đất. Vết Đỏ Lớn trên mặt nó là một cơn bão rộng hơn cả Trái Đất, đã thổi suốt hàng trăm năm.',
    facts: [['Số mặt trăng', 'gần 100'], ['Một ngày', 'chưa tới 10 giờ']] },
  { id: 'sao-tho', level: 'solar', body: 'sao-tho', name: 'Sao Thổ', distKm: AU(9.537),
    text: 'Vành đai của Sao Thổ làm từ hàng tỷ mảnh băng và đá, có mảnh nhỏ như hạt cát, có mảnh to như ngôi nhà. Sao Thổ nhẹ tới mức nếu có bồn nước đủ lớn, nó sẽ nổi.',
    facts: [['Bề rộng vành đai', 'khoảng 280.000 km'], ['Số mặt trăng', 'hơn 270']] },
  { id: 'sao-thien-vuong', level: 'solar', body: 'sao-thien-vuong', name: 'Sao Thiên Vương', distKm: AU(19.19),
    text: 'Hành tinh nằm nghiêng hẳn sang một bên, như quả bóng lăn trên quỹ đạo. Vì thế mỗi cực có 42 năm ngày liên tục rồi 42 năm đêm.',
    facts: [['Một năm', '84 năm Trái Đất'], ['Nhiệt độ', '−224 °C']] },
  { id: 'sao-hai-vuong', level: 'solar', body: 'sao-hai-vuong', name: 'Sao Hải Vương', distKm: AU(30.07),
    text: 'Hành tinh xa nhất, có gió mạnh nhất Hệ Mặt Trời, hơn 2.000 km mỗi giờ. Được tìm ra năm 1846, tới năm 2011 nó mới đi hết một vòng quanh Mặt Trời.',
    facts: [['Một năm', '165 năm Trái Đất'], ['Ánh nắng tới đây mất', 'hơn 4 giờ']] },
  { id: 'sao-diem-vuong', level: 'solar', body: 'sao-diem-vuong', name: 'Sao Diêm Vương', distKm: AU(39.48),
    text: 'Hành tinh lùn băng giá, nhỏ hơn cả Mặt Trăng. Năm 2015, tàu New Horizons chụp được trên đó một vùng băng hình trái tim.',
    facts: [['Đường kính', '2.377 km'], ['Một năm', '248 năm Trái Đất']] },
  { id: 'voyager-1', level: 'solar', body: 'voyager-1', name: 'Tàu Voyager 1', distKm: 170 * AU_KM,
    text: 'Vật xa nhất con người từng gửi đi, phóng năm 1977 và tới giờ vẫn đang bay. Tín hiệu từ nó phải đi khoảng một ngày mới về tới Trái Đất.',
    facts: [['Tốc độ', '61.000 km/giờ'], ['Đã bay', 'gần 50 năm']] },
  { id: 'proxima-centauri', level: 'stars', body: 'proxima-centauri', name: 'Proxima Centauri', distKm: 4.2465 * LY_KM,
    text: 'Ngôi sao gần Mặt Trời nhất, một sao lùn đỏ nhỏ và mờ. Bay nhanh như Voyager 1 thì phải mất khoảng 75.000 năm mới tới nơi.',
    facts: [['Hành tinh đã tìm thấy', 'ít nhất 2'], ['Kích thước', 'bằng 1/7 Mặt Trời']] },
  { id: 'tinh-van-orion', level: 'galaxy', body: 'tinh-van-orion', name: 'Tinh vân Orion', distKm: 1344 * LY_KM,
    text: 'Một "lò ấp" khổng lồ, nơi hàng nghìn ngôi sao mới đang ra đời. Đêm trời quang, bạn thấy được nó bằng mắt thường: một đốm mờ ngay dưới ba ngôi sao thẳng hàng của chòm sao Thợ Săn.',
    facts: [['Đường kính', 'khoảng 24 năm ánh sáng'], ['Tuổi', 'khoảng 2 triệu năm']] },
  { id: 'tru-cot', level: 'galaxy', body: 'tru-cot', name: 'Trụ cột của Sự sáng tạo', distKm: 6500 * LY_KM,
    text: 'Những cột khí và bụi cao tới 4 năm ánh sáng trong tinh vân Đại Bàng, bên trong đang nhen nhóm các ngôi sao mới. Bức ảnh bạn đang xem do kính James Webb chụp năm 2022.',
    facts: [['Cột cao nhất', 'khoảng 4 năm ánh sáng'], ['Tên gọi', 'đặt năm 1995, khi kính Hubble chụp lần đầu']] },
  { id: 'ho-den', level: 'galaxy', body: 'sgr-a', name: 'Hố đen ở tâm Ngân Hà', distKm: 26000 * LY_KM,
    text: 'Ở chính giữa Ngân Hà là hố đen Sagittarius A*, nặng gấp 4 triệu lần Mặt Trời. Năm 2022, các nhà khoa học công bố bức ảnh đầu tiên của nó, chụp bằng cách ghép các kính thiên văn khắp Trái Đất thành một.',
    facts: [['Khối lượng', 'gấp 4 triệu lần Mặt Trời'], ['Vùng không gì thoát ra được', 'rộng khoảng 24 triệu km']] },
  { id: 'ngan-ha', level: 'galaxy', body: 'ngan-ha', name: 'Dải Ngân Hà', distKm: 150000 * LY_KM,
    text: 'Mặt Trời chỉ là một trong khoảng 100 đến 400 tỷ ngôi sao của dải Ngân Hà. Đi từ đầu này sang đầu kia, ánh sáng cũng mất 100.000 năm.',
    facts: [['Mặt Trời cách tâm', '26.000 năm ánh sáng'], ['Một vòng quanh tâm', '230 triệu năm']] },
  { id: 'andromeda', level: 'group', body: 'andromeda', name: 'Thiên hà Andromeda', distKm: 2.5e6 * LY_KM,
    text: 'Thiên hà lớn gần chúng ta nhất, có khoảng một nghìn tỷ ngôi sao. Ánh sáng bạn thấy từ nó đã lên đường khi loài người còn chưa xuất hiện.',
    facts: [['Đường kính', 'khoảng 220.000 năm ánh sáng'], ['Tương lai', 'có thể va vào Ngân Hà sau vài tỷ năm']] },
  { id: 'ria-vu-tru', level: 'cosmic', body: 'ria-vu-tru', name: 'Rìa vũ trụ quan sát được', distKm: 46.5e9 * LY_KM, lightKm: 13.8e9 * LY_KM,
    text: 'Đây là xa nhất mà ánh sáng kịp tới được chỗ chúng ta kể từ khi vũ trụ ra đời. Mỗi chấm sáng ở đây là cả một thiên hà, và có hàng trăm tỷ chấm như thế.',
    facts: [['Tuổi vũ trụ', '13,8 tỷ năm']] },
];

export const SCALE_NOTE = 'Khoảng cách giữa các hành tinh ở đây đã được thu nhỏ rất nhiều. Nếu Trái Đất là hạt đậu, Sao Mộc cách đó khoảng 4 sân bóng đá.';
export const OUTRO = 'Mọi điều bạn từng biết đều ở trên chấm xanh nhỏ này.';
export const REAL_NOTE = 'Đây là Hệ Mặt Trời đúng tỉ lệ thật: các hành tinh nhỏ xíu, còn khoảng trống thì mênh mông. Các hành tinh được xếp thẳng hàng để dễ xem.';

/* ---------- So sánh kích thước: bán kính tính theo bán kính Trái Đất (Mặt Trời = 109,2) ----------
   Nguồn: NASA (hành tinh, Mặt Trời); bán kính sao theo các đo đạc đã công bố (Pollux 8,8; Arcturus 25,4; Rigel 78,9; Antares ~680; UY Scuti ~909 lần Mặt Trời). */
export const COMPARE = [
  { id: 'trai-dat', name: 'Trái Đất', r: 1, tex: 'earth', text: 'Nhà của chúng ta, rộng 12.742 km. Đi bộ một vòng quanh xích đạo không nghỉ thì mất khoảng một năm.' },
  { id: 'sao-moc', name: 'Sao Mộc', r: 10.97, tex: 'jupiter', text: 'Hành tinh lớn nhất Hệ Mặt Trời. Xếp 11 Trái Đất cạnh nhau mới bằng bề ngang của nó.' },
  { id: 'mat-troi', name: 'Mặt Trời', r: 109.2, tex: 'sun', star: true, text: 'Xếp 109 Trái Đất mới bằng đường kính Mặt Trời, và nó chứa vừa 1,3 triệu Trái Đất. Vậy mà Mặt Trời chỉ là một ngôi sao cỡ trung bình.' },
  { id: 'sirius', name: 'Sao Thiên Lang (Sirius)', r: 186.8, star: true, text: 'Ngôi sao sáng nhất bầu trời đêm, to gấp 1,7 lần Mặt Trời.' },
  { id: 'pollux', name: 'Sao Pollux', r: 961, star: true, text: 'Một sao khổng lồ màu cam, to gấp gần 9 lần Mặt Trời. Từ đây trở đi, Trái Đất đã nhỏ hơn cả một hạt bụi.' },
  { id: 'arcturus', name: 'Sao Arcturus', r: 2774, star: true, text: 'Ngôi sao sáng thứ tư trên bầu trời đêm, to gấp 25 lần Mặt Trời.' },
  { id: 'rigel', name: 'Sao Rigel', r: 8616, star: true, text: 'Sao siêu khổng lồ xanh trắng ở chòm Thợ Săn, to gấp gần 80 lần và sáng gấp hơn 100.000 lần Mặt Trời.' },
  { id: 'antares', name: 'Sao Antares', r: 74256, star: true, text: 'Trái tim đỏ của chòm Bọ Cạp, to gấp khoảng 680 lần Mặt Trời. Đặt vào chỗ Mặt Trời, nó sẽ nuốt trọn cả Sao Hỏa.' },
  { id: 'uy-scuti', name: 'Sao UY Scuti', r: 99263, star: true, text: 'Một trong những ngôi sao lớn nhất từng đo được, to gấp khoảng 900 lần Mặt Trời. Ánh sáng đi một vòng quanh nó mất gần 4 tiếng.' },
];

/* ---------- Bay bằng tốc độ ánh sáng: điểm đến (tính từ Trái Đất, các hành tinh giả sử thẳng hàng như cảnh tỉ lệ thật) ---------- */
export const LIGHT = ['mat-trang', 'mat-troi', 'sao-kim', 'sao-hoa', 'sao-moc', 'sao-tho', 'sao-hai-vuong', 'sao-diem-vuong'];
