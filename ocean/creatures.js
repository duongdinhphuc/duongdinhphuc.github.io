/* Thẻ thông tin khi chạm vào một sinh vật (hoặc vật) trong cảnh.
   name: tên tiếng Việt, sci: tên khoa học, size: kích thước, depth: độ sâu thường gặp, food: thức ăn,
   text: vài câu giới thiệu, fact: một điều thú vị.
   Nguồn chính: NOAA Ocean Exploration, MBARI, Smithsonian Ocean, WHOI, FishBase, IUCN Red List,
   Australian Museum, Đại học Tây Úc (cá ốc 8.336 m). */
export const CREATURES = {
  /* ---------- gần mặt biển, rạn san hô ---------- */
  'ca-heo': {
    name: 'Cá heo mũi chai', sci: 'Tursiops truncatus', size: '2–4 m, nặng 150–650 kg', depth: 'Mặt biển tới khoảng 300 m', food: 'Cá, mực',
    text: 'Là thú có vú, thở bằng phổi nên phải ngoi lên lấy hơi qua lỗ thở trên đỉnh đầu. Cá heo sống theo đàn, gọi nhau bằng tiếng huýt và tìm mồi bằng tiếng lách cách dội lại.',
    fact: 'Mỗi con có một tiếng huýt riêng như cái tên, các con khác dùng tiếng đó để gọi nó.',
  },
  'ca-fusilier': {
    name: 'Cá hồng xanh (cá fusilier)', sci: 'họ Caesionidae', size: '20–35 cm', depth: '1–60 m, giữa nước quanh rạn', food: 'Sinh vật phù du',
    text: 'Bơi thành đàn hàng trăm con ở giữa nước trên rạn, ăn sinh vật phù du trôi theo dòng chảy. Đàn cá đổi hướng cùng lúc như một khối.',
    fact: 'Ban đêm chúng nấp vào hốc rạn và đổi sang màu đỏ sẫm để khó bị nhìn thấy.',
  },
  'ca-duoi-gai-xanh': {
    name: 'Cá đuôi gai xanh', sci: 'Paracanthurus hepatus', size: 'Tới 30 cm', depth: '2–40 m', food: 'Sinh vật phù du, tảo',
    text: 'Thân xanh lam đậm với hoa văn đen hình cái bảng màu, đuôi vàng. Ở cuống đuôi có một gai sắc như dao mổ, dựng lên khi bị đe doạ.',
    fact: 'Khi sợ, chúng chui vào kẽ san hô rồi nằm nghiêng bất động như đã chết.',
  },
  'ca-buom': {
    name: 'Cá bướm', sci: 'chi Chaetodon', size: '12–20 cm', depth: '1–30 m', food: 'Polyp san hô, giun nhỏ',
    text: 'Thân tròn dẹt, mõm nhọn để rỉa polyp san hô trong kẽ hẹp. Thường đi theo cặp và gắn bó với nhau rất lâu.',
    fact: 'Nhiều loài có một đốm đen giả làm mắt ở gần đuôi, khiến kẻ săn mồi đoán sai hướng bỏ chạy.',
  },
  'ca-he': {
    name: 'Cá hề', sci: 'chi Amphiprion', size: '8–11 cm', depth: '1–15 m', food: 'Tảo, sinh vật phù du, thức ăn thừa của hải quỳ',
    text: 'Sống giữa các xúc tu có nọc của hải quỳ nhờ lớp nhầy trên da. Hải quỳ che chở cá hề, còn cá hề xua cá ăn hải quỳ và làm sạch cho nó.',
    fact: 'Mọi cá hề đều nở ra là con đực. Khi con cái đầu đàn chết, con đực lớn nhất sẽ chuyển thành con cái.',
  },
  'ca-thia': {
    name: 'Cá thia xanh', sci: 'Chromis viridis', size: 'Khoảng 8 cm', depth: '1–20 m', food: 'Sinh vật phù du',
    text: 'Những đàn cá nhỏ màu xanh ngọc lơ lửng ngay trên san hô nhánh. Gặp nguy, cả đàn lao vào giữa các nhánh san hô để trốn.',
    fact: 'Một cụm san hô nhánh cỡ cái bàn có thể là nhà của vài chục con.',
  },
  'vich': {
    name: 'Vích (rùa biển xanh)', sci: 'Chelonia mydas', size: '80–120 cm, nặng tới 200 kg', depth: 'Mặt biển tới khoảng 40 m', food: 'Cỏ biển, tảo (con trưởng thành)',
    text: 'Gọi là rùa xanh vì mỡ dưới mai có màu xanh do ăn cỏ biển. Vích ngoi lên thở, nhưng khi ngủ dưới đáy có thể nín thở vài giờ.',
    fact: 'Vích cái bơi hàng nghìn km quay về đúng bãi biển nơi mình nở ra để đẻ trứng. Ở Việt Nam, Côn Đảo là nơi vích lên đẻ nhiều nhất.',
  },
  'hai-quy': {
    name: 'Hải quỳ', sci: 'Heteractis magnifica', size: 'Đĩa rộng tới 1 m', depth: '1–20 m', food: 'Cá nhỏ, sinh vật phù du; tảo cộng sinh trong mô',
    text: 'Trông như bông hoa nhưng là động vật, họ hàng với san hô và sứa. Mỗi xúc tu chứa hàng nghìn tế bào gai bắn nọc để bắt mồi.',
    fact: 'Hải quỳ có thể từ từ trườn đi chỗ khác bằng cái đế bám.',
  },
  'san-ho-khoi': {
    name: 'San hô khối', sci: 'Porites, Favia, Agaricia…', size: 'Từ vài chục cm tới vài mét', depth: '1–30 m', food: 'Đường do tảo cộng sinh làm ra; polyp bắt thêm phù du ban đêm',
    text: 'Mỗi khối là một tập đoàn hàng nghìn polyp nhỏ, cùng tiết đá vôi làm bộ xương. Màu của san hô đến từ tảo sống trong mô của nó.',
    fact: 'Khối san hô Porites lớn nhất có thể đã hơn 400 tuổi, mỗi năm chỉ lớn thêm khoảng 1 cm.',
  },
  'san-ho-nhanh': {
    name: 'San hô nhánh', sci: 'Acropora, Pocillopora', size: 'Cụm rộng tới vài mét', depth: '1–25 m', food: 'Đường do tảo cộng sinh làm ra',
    text: 'Lớn nhanh nhất trong các loại san hô, mỗi năm dài thêm 10–20 cm, tạo thành những bụi gạc nai làm nơi trú cho cá nhỏ.',
    fact: 'Khi nước biển nóng lên quá lâu, san hô thải tảo ra ngoài và trắng bệch (tẩy trắng), nếu kéo dài sẽ chết.',
  },
  'hai-mien-ong': {
    name: 'Hải miên ống (bọt biển)', sci: 'lớp Demospongiae', size: '20 cm – 1 m', depth: '5–50 m', food: 'Vụn hữu cơ, vi khuẩn lọc từ nước',
    text: 'Một trong những động vật đơn giản nhất: không có cơ, không có thần kinh. Nước được hút qua hàng triệu lỗ nhỏ trên thân rồi thoát ra ở miệng ống.',
    fact: 'Một hải miên cỡ nắm tay lọc được hàng nghìn lít nước mỗi ngày.',
  },
  'quat-bien': {
    name: 'Quạt biển', sci: 'bộ Alcyonacea (gorgonian)', size: 'Rộng tới 2–3 m', depth: '5–100 m', food: 'Sinh vật phù du trôi theo dòng chảy',
    text: 'Là san hô mềm có bộ khung dẻo. Quạt mọc vuông góc với dòng chảy để tấm lưới đón được nhiều thức ăn nhất.',
    fact: 'Nhìn hướng của quạt biển, thợ lặn đoán được dòng chảy chính ở chỗ đó chảy theo hướng nào.',
  },
  'san-ho-mem': {
    name: 'San hô mềm', sci: 'bộ Alcyonacea', size: '10–60 cm', depth: '5–50 m', food: 'Sinh vật phù du',
    text: 'Không có bộ xương đá vôi mà mềm, lắc lư theo sóng. Thân chứa các gai vôi nhỏ để giữ dáng và chất độc để cá không dám ăn.',
    fact: 'Nhiều loại thuốc chữa bệnh đang được nghiên cứu từ chất độc của san hô mềm.',
  },
  'co-bien': {
    name: 'Cỏ biển', sci: 'ví dụ Thalassia, Enhalus', size: 'Lá dài 10–100 cm', depth: '1–15 m', food: 'Quang hợp nhờ ánh nắng',
    text: 'Không phải rong tảo mà là cây có hoa thật sự, sống hẳn dưới nước. Đồng cỏ biển là bãi ăn của vích và bò biển, là nơi cá con lớn lên.',
    fact: 'Một héc-ta cỏ biển giữ lại lượng carbon nhiều gấp vài lần một héc-ta rừng trên cạn.',
  },
  'sao-bien-xanh': {
    name: 'Sao biển xanh', sci: 'Linckia laevigata', size: 'Đường kính tới 30 cm', depth: '1–60 m', food: 'Màng tảo và vụn hữu cơ trên đá',
    text: 'Đi lại bằng hàng trăm chân ống nhỏ dưới mỗi cánh tay. Không có não, mỗi cánh tay có một dây thần kinh và một mắt rất đơn giản ở đầu.',
    fact: 'Một cánh tay đứt ra có thể mọc lại thành cả con sao biển mới.',
  },
  'trai-khong-lo': {
    name: 'Trai tai tượng', sci: 'Tridacna', size: 'Tới 1,2 m, nặng hơn 200 kg', depth: '1–20 m', food: 'Đường do tảo cộng sinh trong màng áo làm ra',
    text: 'Loài thân mềm hai mảnh vỏ lớn nhất thế giới. Màng áo sặc sỡ xanh tím là nơi nuôi tảo; trai phơi màng áo ra nắng như một tấm pin mặt trời.',
    fact: 'Trai tai tượng có thể sống hơn 100 năm. Ở Việt Nam chúng đã rất hiếm, được ghi vào Sách đỏ.',
  },
  'cau-gai': {
    name: 'Cầu gai đen', sci: 'Diadema setosum', size: 'Thân 7 cm, gai dài tới 30 cm', depth: '1–20 m', food: 'Tảo bám trên đá và san hô chết',
    text: 'Gai dài, giòn và có nọc nhẹ, đâm vào da rất đau. Cầu gai ăn tảo giúp san hô non có chỗ bám, nên rất quan trọng cho rạn.',
    fact: 'Cầu gai không có mắt nhưng cả thân nhạy sáng, nó quay gai về phía có bóng đen đang tới gần.',
  },
  'ca-map-vay-den': {
    name: 'Cá mập vây đen', sci: 'Carcharhinus melanopterus', size: '1,2–1,6 m', depth: '0–75 m, hay ở nước nông', food: 'Cá nhỏ, mực, tôm',
    text: 'Dễ nhận ra nhờ chóp vây lưng và vây đuôi đen như nhúng mực. Nhút nhát, thường bơi tránh người.',
    fact: 'Cá mập không có xương, bộ khung làm bằng sụn như sụn tai người, nên nhẹ và dẻo.',
  },
  'ca-chinh-moray': {
    name: 'Cá lịch (cá chình moray)', sci: 'họ Muraenidae', size: '1–1,5 m', depth: '1–50 m', food: 'Cá, bạch tuộc, tôm cua',
    text: 'Suốt ngày thò đầu ra khỏi hang, miệng há ra khép vào. Trông dữ nhưng thật ra đó là cách nó bơm nước qua mang để thở.',
    fact: 'Cá lịch có một hàm thứ hai nằm sâu trong họng, phóng ra kéo con mồi vào, giống quái vật trong phim.',
  },

  /* ---------- vách đá 40 m ---------- */
  'ca-duoi-manta': {
    name: 'Cá đuối manta', sci: 'Mobula birostris', size: 'Sải vây tới 7 m', depth: 'Mặt biển tới hơn 1.000 m', food: 'Sinh vật phù du',
    text: 'Loài cá đuối lớn nhất. Hai vây đầu cuộn lại khi bơi, mở ra như cái phễu để lùa phù du vào miệng. Không có gai độc ở đuôi.',
    fact: 'Manta có bộ não lớn nhất trong các loài cá và nhận ra được hình của chính mình trong gương.',
  },
  'hai-mien-thung': {
    name: 'Hải miên thùng', sci: 'Xestospongia testudinaria', size: 'Cao tới 1,5 m', depth: '10–120 m', food: 'Vi khuẩn, vụn hữu cơ lọc từ nước',
    text: 'Hình cái thùng gỗ to, thành dày có gờ. Nước được hút qua thành rồi phun lên từ miệng thùng.',
    fact: 'Một con hải miên thùng lớn ở vùng Caribe được ước tính hơn 2.000 tuổi, thuộc loại động vật sống lâu nhất Trái Đất.',
  },
  'ca-anthias': {
    name: 'Cá anthias', sci: 'Pseudanthias squamipinnis', size: '10–15 cm', depth: '0–55 m, sát vách đá', food: 'Sinh vật phù du',
    text: 'Những đàn cá cam hồng lấp lánh bám sát vách đá, mỗi con đớp phù du trong dòng chảy. Một đàn gồm một con đực và rất nhiều con cái.',
    fact: 'Khi con đực chết, con cái lớn nhất đổi giới tính, đổi cả màu, trở thành con đực mới chỉ trong vài tuần.',
  },
  'ca-nhong': {
    name: 'Cá nhồng vằn', sci: 'Sphyraena qenie', size: '80 cm – 1,1 m', depth: '1–50 m', food: 'Cá nhỏ',
    text: 'Thân dài như mũi tên, hàm dưới chìa ra với hàng răng nhọn. Ban ngày cả đàn hàng trăm con bơi xoáy thành cột như cơn lốc.',
    fact: 'Cá nhồng tăng tốc tới khoảng 40 km/giờ trong chớp mắt để vồ mồi.',
  },
  'ca-map-ran-xam': {
    name: 'Cá mập rạn xám', sci: 'Carcharhinus amblyrhynchos', size: '1,5–1,9 m', depth: '0–280 m, hay quanh vách dốc', food: 'Cá, mực',
    text: 'Hay tuần tra dọc vách đá ngoài rạn, nơi dòng chảy mang nhiều cá. Mép sau vây đuôi có viền đen rộng.',
    fact: 'Khi bị đe doạ, nó cong lưng, hạ vây ngực và bơi lắc lư để cảnh cáo trước khi tấn công.',
  },

  /* ---------- tầng chạng vạng ---------- */
  'sua': {
    name: 'Sứa', sci: 'lớp Scyphozoa', size: 'Chuông 10–40 cm', depth: 'Mặt biển tới hơn 1.000 m', food: 'Sinh vật phù du, cá con',
    text: 'Cơ thể hơn 95% là nước, không có não, tim hay xương. Sứa bơi bằng cách co bóp cái chuông, xúc tu có tế bào gai bắn nọc.',
    fact: 'Sứa đã có mặt trên Trái Đất ít nhất 500 triệu năm, lâu hơn cả khủng long và cá.',
  },
  'ca-den-long': {
    name: 'Cá đèn lồng', sci: 'họ Myctophidae', size: '2–15 cm', depth: 'Ngày 300–1.200 m, đêm lên gần mặt biển', food: 'Giáp xác nhỏ, phù du',
    text: 'Hàng đốm phát sáng dọc bụng giúp chúng hoà vào chút ánh sáng từ trên rọi xuống nên kẻ săn bên dưới khó thấy bóng.',
    fact: 'Cá đèn lồng có lẽ là loài cá nhiều nhất hành tinh: tổng khối lượng có thể hơn 600 triệu tấn.',
  },
  'ca-riu-bac': {
    name: 'Cá rìu bạc', sci: 'chi Argyropelecus', size: '3–12 cm', depth: '200–1.000 m', food: 'Giáp xác nhỏ',
    text: 'Thân mỏng như lưỡi rìu, phủ lớp bạc như gương. Mắt to hướng lên trời để thấy bóng con mồi in trên nền sáng mờ phía trên.',
    fact: 'Đèn ở bụng chỉnh được độ sáng cho khớp ánh sáng từ trên xuống, nên nhìn từ dưới lên cá gần như tàng hình.',
  },
  'sua-ong': {
    name: 'Sứa ống (siphonophore)', sci: 'bộ Siphonophorae', size: 'Từ vài cm tới hơn 40 m', depth: '100–3.000 m', food: 'Cá nhỏ, giáp xác',
    text: 'Trông như một con nhưng thật ra là cả một tập đoàn, mỗi cá thể làm một việc: bơi, bắt mồi, tiêu hoá hay sinh sản, nối thành một sợi dây dài.',
    fact: 'Năm 2020, người ta quay được một con sứa ống dài khoảng 45 m ở Úc, có thể là động vật dài nhất từng thấy.',
  },

  /* ---------- tầng nửa đêm ---------- */
  'ca-can-cau': {
    name: 'Cá cần câu', sci: 'Melanocetus johnsonii', size: 'Con cái 15–18 cm, con đực 3 cm', depth: '200–2.000 m', food: 'Cá, tôm dụ bằng đèn',
    text: 'Con cái có một “cần câu” mọc trên đầu, đầu cần có vi khuẩn phát sáng để dụ mồi. Miệng rất rộng và dạ dày co giãn nuốt được con mồi to bằng nó.',
    fact: 'Con đực nhỏ xíu cắn vào người con cái rồi dính liền vĩnh viễn, dùng chung mạch máu với con cái.',
  },
  'sua-luoc': {
    name: 'Sứa lược', sci: 'ngành Ctenophora', size: '1–20 cm', depth: 'Mặt biển tới 7.000 m', food: 'Phù du, ấu trùng, có loài ăn cả sứa lược khác',
    text: 'Không phải sứa thật: không có tế bào gai. Bơi bằng 8 hàng lông nhỏ đập liên tục, dưới đèn lông tán xạ thành dải cầu vồng chạy dọc thân.',
    fact: 'Dải màu cầu vồng không phải ánh sáng tự phát mà là ánh đèn bị các hàng lông bẻ ra như lăng kính.',
  },
  'sua-vuong-mien': {
    name: 'Sứa vương miện', sci: 'Periphylla periphylla', size: 'Chuông tới 20 cm', depth: '500–3.000 m', food: 'Giáp xác, cá nhỏ',
    text: 'Chuông hình nón màu đỏ sẫm, dưới ánh sáng xanh của biển sâu màu đỏ trông như màu đen nên rất khó thấy.',
    fact: 'Khi bị chạm vào, nó phát ra những vòng sáng xanh chạy quanh chuông để làm kẻ săn giật mình.',
  },
  'muc-ma-ca-rong': {
    name: 'Mực ma cà rồng', sci: 'Vampyroteuthis infernalis', size: 'Khoảng 30 cm', depth: '600–1.200 m', food: '“Tuyết biển”: vụn hữu cơ rơi xuống',
    text: 'Tên nghe đáng sợ nhưng chỉ ăn vụn hữu cơ. Tám cánh tay nối với nhau bằng màng như tấm áo choàng, mắt to nhất so với thân trong các loài động vật.',
    fact: 'Gặp nguy, nó lộn áo choàng trùm kín người thành một quả bóng đầy gai mềm.',
  },
  'ca-rang-nanh': {
    name: 'Cá răng nanh (cá rắn lục)', sci: 'Chauliodus sloani', size: '20–35 cm', depth: '200–1.500 m (đêm lên nông hơn)', food: 'Cá nhỏ, giáp xác',
    text: 'Răng nanh dài tới nỗi không khép được miệng, phải chìa ra ngoài. Tia vây lưng đầu tiên dài, đầu tia có đèn dụ mồi.',
    fact: 'Khi nuốt mồi, đầu nó ngửa ra sau và hàm mở rộng gần 90 độ.',
  },

  /* ---------- 2.000 m ---------- */
  'ca-nha-tang': {
    name: 'Cá nhà táng', sci: 'Physeter macrocephalus', size: 'Con đực 16–18 m, nặng 40–57 tấn', depth: 'Lặn sâu hơn 2.000 m', food: 'Mực, kể cả mực khổng lồ',
    text: 'Loài cá voi có răng lớn nhất. Cái đầu vuông chứa đầy chất sáp, giúp phát ra những tiếng lách cách cực mạnh để định vị bằng tiếng vang trong bóng tối.',
    fact: 'Có bộ não nặng khoảng 8 kg, lớn nhất trong mọi loài động vật từng biết.',
  },
  'muc-khong-lo': {
    name: 'Mực khổng lồ', sci: 'Architeuthis dux', size: 'Tới 12–13 m kể cả xúc tu', depth: '300–1.000 m (có thể sâu hơn)', food: 'Cá, mực khác',
    text: 'Có đôi mắt to cỡ cái đĩa ăn (khoảng 27 cm), thuộc loại lớn nhất trong giới động vật, để thấy bóng cá nhà táng đang tới gần. Hai xúc tu dài có giác hút viền răng cưa.',
    fact: 'Mãi tới năm 2004 người ta mới chụp được ảnh mực khổng lồ còn sống trong tự nhiên lần đầu tiên.',
  },

  /* ---------- miệng phun thủy nhiệt ---------- */
  'ong-khoi-den': {
    name: 'Ống khói đen (miệng phun)', sci: 'không phải sinh vật', size: 'Cao tới 50 m', depth: '2.000–4.000 m', food: '—',
    text: 'Nước biển nóng khoảng 400 °C chứa đầy khoáng chất phun ra, gặp nước lạnh 2 °C thì sunfua kim loại kết tủa thành “khói đen” và dần xây nên ống khói.',
    fact: 'Ống khói có thể cao thêm 30 cm mỗi ngày khi mới hình thành.',
  },
  'giun-ong': {
    name: 'Giun ống khổng lồ', sci: 'Riftia pachyptila', size: 'Tới 2,4 m', depth: '2.000–2.700 m', food: 'Không ăn: vi khuẩn trong người làm ra thức ăn',
    text: 'Không có miệng cũng không có ruột. Chùm mang đỏ (đỏ vì đầy máu) hấp thụ khí độc H₂S cho hàng tỉ vi khuẩn sống bên trong biến thành đường.',
    fact: 'Là một trong những động vật lớn nhanh nhất biết được: dài thêm khoảng 85 cm mỗi năm.',
  },
  'cua-mieng-phun': {
    name: 'Cua miệng phun', sci: 'Bythograea thermydron', size: 'Mai khoảng 10 cm', depth: '2.000–2.700 m', food: 'Giun ống, vi khuẩn, xác sinh vật',
    text: 'Cua trắng bệch, gần như mù, bò khắp quanh các bụi giun ống. Chúng gặm chùm mang đỏ của giun ống nếu bắt kịp.',
    fact: 'Ấu trùng cua có mắt bình thường, lớn lên thì mắt thoái hoá vì ở dưới đó không có ánh sáng.',
  },
  'tom-mieng-phun': {
    name: 'Tôm miệng phun', sci: 'Rimicaris exoculata', size: '5–6 cm', depth: '1.700–4.000 m', food: 'Vi khuẩn nuôi trên mang và miệng',
    text: 'Bu thành từng đàn dày đặc, hàng nghìn con trên một mét vuông, ngay sát dòng nước nóng.',
    fact: 'Không có mắt thường nhưng có một mảng cảm quang trên lưng, đủ để thấy ánh sáng hồng ngoại cực yếu từ dòng nước nóng.',
  },
  'vem-mieng-phun': {
    name: 'Vẹm miệng phun', sci: 'chi Bathymodiolus', size: '10–20 cm', depth: '400–3.600 m', food: 'Vi khuẩn cộng sinh trong mang',
    text: 'Mọc thành bãi dày ở chỗ nước ấm rỉ ra. Giống giun ống, chúng nuôi vi khuẩn trong mang để vi khuẩn làm ra thức ăn từ khí độc.',
    fact: 'Có loài nuôi cùng lúc hai loại vi khuẩn: một loại ăn khí metan, một loại ăn lưu huỳnh.',
  },

  /* ---------- Titanic ---------- */
  'titanic': {
    name: 'Xác tàu Titanic', sci: 'không phải sinh vật', size: 'Dài 269 m', depth: 'Khoảng 3.800 m', food: '—',
    text: 'Chìm ngày 15/4/1912 trong chuyến đi đầu tiên sau khi đâm phải tảng băng trôi; hơn 1.500 người thiệt mạng. Tàu gãy làm đôi, hai nửa nằm cách nhau khoảng 600 m.',
    fact: 'Xác tàu được tìm thấy năm 1985, sau 73 năm nằm dưới đáy biển.',
  },
  'nhu-gi': {
    name: 'Nhũ gỉ sắt', sci: 'vi khuẩn Halomonas titanicae và nhiều loài khác', size: 'Dài tới vài mét', depth: 'Trên xác tàu', food: 'Sắt của thân tàu',
    text: 'Những “nhũ đá” màu gỉ do cả một cộng đồng vi khuẩn ăn sắt tạo ra. Chúng đang ăn dần xác tàu; có ước tính chừng 180 kg sắt mỗi ngày.',
    fact: 'Loài vi khuẩn Halomonas titanicae được tìm thấy lần đầu trên chính xác tàu Titanic, năm 2010.',
  },
  'ca-duoi-chuot': {
    name: 'Cá đuôi chuột', sci: 'họ Macrouridae', size: '30 cm – 1,5 m', depth: '200–6.000 m', food: 'Giáp xác, giun, xác sinh vật',
    text: 'Đầu to, thân thon dần thành cái đuôi dài nhọn như đuôi chuột. Là một trong những loại cá phổ biến nhất ở đáy biển sâu.',
    fact: 'Bong bóng bơi của chúng kêu được thành tiếng nhờ cơ đặc biệt, có lẽ để gọi bạn tình trong bóng tối.',
  },

  /* ---------- đồng bằng biển thẳm ---------- */
  'heo-bien': {
    name: 'Heo biển', sci: 'Scotoplanes globosa', size: '10–15 cm', depth: '1.000–6.000 m', food: 'Vụn hữu cơ trong bùn',
    text: 'Một loài hải sâm đi trên những chân ống mềm, ủi bùn tìm vụn hữu cơ. Mấy cái “râu” trên lưng thật ra cũng là chân ống.',
    fact: 'Heo biển thường đi thành đàn hàng trăm con, và tất cả quay mặt về cùng một hướng, theo dòng chảy.',
  },
  'ca-ba-chan': {
    name: 'Cá ba chân', sci: 'Bathypterois grallator', size: 'Thân 30 cm, “chân” dài tới 1 m', depth: '900–4.700 m', food: 'Giáp xác nhỏ trôi theo dòng',
    text: 'Đứng yên trên ba tia vây dài như cà kheo, quay mặt về phía dòng chảy. Vây ngực như ăng-ten cảm nhận con mồi đi ngang.',
    fact: 'Cá ba chân là lưỡng tính: mỗi con vừa là đực vừa là cái, vì ở dưới đó gặp được bạn tình rất khó.',
  },
  'sao-bien-gion': {
    name: 'Sao biển giòn', sci: 'lớp Ophiuroidea', size: 'Sải tay 10–60 cm', depth: 'Mọi độ sâu, tới hơn 8.000 m', food: 'Vụn hữu cơ, sinh vật nhỏ',
    text: 'Đĩa giữa nhỏ, năm tay dài mảnh uốn lượn như rắn để bò nhanh. Ở đáy biển sâu, có nơi chúng phủ kín cả mặt bùn.',
    fact: 'Tay rất giòn, dễ gãy; nó cố tình bỏ lại một tay cho kẻ săn rồi mọc lại tay mới.',
  },
  'quang-mangan': {
    name: 'Quặng mangan', sci: 'không phải sinh vật', size: 'Cỡ hạt đậu tới quả bưởi', depth: '4.000–6.000 m', food: '—',
    text: 'Những cục đá đen chứa mangan, sắt, niken, đồng, coban, lớn lên quanh một hạt nhân như răng cá mập hay mảnh vỏ.',
    fact: 'Chúng lớn chậm nhất thế giới: chỉ vài milimét mỗi triệu năm.',
  },
  'bach-tuoc-dumbo': {
    name: 'Bạch tuộc Dumbo', sci: 'chi Grimpoteuthis', size: '20–30 cm', depth: '1.000–7.000 m', food: 'Giun, giáp xác, ốc nhỏ',
    text: 'Hai vây trên đầu vỗ như đôi tai voi Dumbo trong phim hoạt hình. Tám tay nối bằng màng như cái ô, nó lướt sát đáy tìm mồi.',
    fact: 'Là loài bạch tuộc sống sâu nhất biết được; có lần quay được ở gần 7.000 m.',
  },
  'hai-mien-thuy-tinh': {
    name: 'Hải miên thuỷ tinh (giỏ hoa Thần Vệ Nữ)', sci: 'Euplectella aspergillum', size: 'Cao 10–30 cm', depth: '100–1.000 m (họ hàng sống tới hơn 5.000 m)', food: 'Vi khuẩn, vụn hữu cơ',
    text: 'Bộ khung đan bằng những sợi silic như thuỷ tinh, tạo thành cái giỏ lưới tuyệt đẹp. Sợi của nó dẫn ánh sáng như cáp quang.',
    fact: 'Thường có một đôi tôm nhỏ lọt vào giỏ từ bé, lớn lên không ra được và sống cả đời bên nhau trong đó.',
  },

  /* ---------- rãnh sâu ---------- */
  'ca-oc': {
    name: 'Cá ốc Mariana', sci: 'Pseudoliparis swirei', size: 'Khoảng 22–28 cm', depth: '6.000–8.100 m', food: 'Tôm amphipod, giáp xác nhỏ',
    text: 'Thân mềm, hồng trong mờ, không có vảy và không có bong bóng bơi, nhờ vậy chịu được áp suất gấp 800 lần trên bờ. Chúng là kẻ săn mồi đầu bảng ở rãnh sâu.',
    fact: 'Năm 2022, một loài cá ốc họ hàng được quay ở 8.336 m (rãnh Izu-Ogasawara), sâu nhất từng thấy một con cá.',
  },
  'tom-amphipod': {
    name: 'Tôm amphipod', sci: 'Hirondellea gigas', size: '2–5 cm', depth: '6.000–10.900 m', food: 'Xác chìm, gỗ mục, vụn thực vật',
    text: 'Giáp xác nhỏ bu kín mồi chỉ sau vài phút. Ở đáy rãnh Mariana chúng là một trong số ít động vật sống được.',
    fact: 'Trong ruột chúng có loại men tiêu hoá được cả gỗ và lá cây chìm xuống từ trên bờ.',
  },
  'tom-do': {
    name: 'Tôm đỏ biển sâu', sci: 'Benthesicymus crenatus', size: '10–15 cm', depth: '1.000–7.700 m', food: 'Xác sinh vật, giáp xác nhỏ',
    text: 'Màu đỏ thẫm. Ở biển sâu, ánh sáng đỏ không xuống tới nên tôm đỏ trông như đen, là cách ngụy trang tốt nhất.',
    fact: 'Năm 2017 người ta quay được loài tôm này ở 7.703 m, sâu nhất từng thấy một loài tôm decapod.',
  },
  'may-tha-moi': {
    name: 'Máy thả mồi', sci: 'thiết bị khoa học', size: 'Cao khoảng 2 m', depth: 'Thả tới hơn 10.000 m', food: '—',
    text: 'Một khung kim loại có máy quay, đèn và túi mồi, thả từ tàu xuống đáy rồi tự bỏ vật nặng để nổi lên sau vài giờ hay vài ngày.',
    fact: 'Phần lớn hình ảnh sinh vật ở rãnh sâu được quay bằng những máy như thế này chứ không phải tàu có người.',
  },
  'hai-sam-boi': {
    name: 'Hải sâm bơi', sci: 'Enypniastes eximia', size: '10–35 cm', depth: '500–5.000 m (họ hàng sống tới đáy rãnh)', food: 'Vụn hữu cơ trong bùn',
    text: 'Thân trong suốt màu hồng tím, thấy được cả ruột đầy bùn bên trong. Nó ăn dưới đáy rồi vỗ màng bơi lên giữa nước để chuyển chỗ.',
    fact: 'Biệt danh là “quái vật gà không đầu”. Khi bị quấy, da nó phát sáng xanh và bong ra để đánh lạc hướng.',
  },
  'xenophyophore': {
    name: 'Xenophyophore', sci: 'nhóm trùng lỗ khổng lồ', size: 'Tới 20 cm', depth: '500–10.600 m', food: 'Vụn hữu cơ',
    text: 'Trông như cục đá xốp nhưng mỗi cục chỉ là một tế bào duy nhất, tự xây vỏ bằng hạt bùn và mảnh vụn. Có ở cả đáy rãnh Mariana.',
    fact: 'Là một trong những tế bào đơn lẻ lớn nhất thế giới, to bằng quả bưởi.',
  },
  'tui-nilon': {
    name: 'Túi ni-lông', sci: 'rác của con người', size: '—', depth: 'Đã thấy ở 10.898 m', food: '—',
    text: 'Năm 2018 các nhà khoa học công bố đã thấy một túi ni-lông ở đáy rãnh Mariana: rác của chúng ta đã xuống tới nơi sâu nhất hành tinh.',
    fact: 'Ở nhiệt độ gần 0 °C và trong bóng tối, ni-lông có thể tồn tại dưới đó hàng trăm năm.',
  },
};
