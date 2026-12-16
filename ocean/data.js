/* Điểm dừng của chuyến lặn, từ mặt biển xuống đáy rãnh Mariana.
   depth: độ sâu mắt người xem (m). cam / look: vị trí camera và điểm nhìn trong cảnh (mét, y âm là dưới mặt nước).
   life: ghi chú thêm hiện trong thẻ. Từ 200 m trở xuống, cảnh đặt ở cột nước x = 200 (xa rạn), mỗi tầng một cụm riêng.
   Nguồn: NOAA Ocean Service và NOAA Ocean Exploration (oceanservice.noaa.gov, oceanexplorer.noaa.gov),
   Woods Hole Oceanographic Institution (whoi.edu), Monterey Bay Aquarium Research Institute (mbari.org),
   Đại học Tây Úc (UWA) về cá ốc ở 8.336 m (2023). */
export const STOPS = [
  {
    id: 'mat-bien', name: 'Mặt biển', depth: 0,
    cam: [0, 2.2, 34], look: [0, 1.2, -40],
    text: 'Đại dương phủ khoảng 71% bề mặt Trái Đất và sâu trung bình gần 3.700 m. Phần lớn đáy biển chưa từng có ai tận mắt nhìn thấy. Mình bắt đầu lặn từ đây, xuống dần tới chỗ sâu nhất.',
  },
  {
    id: 'duoi-mat-nuoc', name: 'Ngay dưới mặt nước', depth: 5,
    cam: [2, -5, 26], look: [-2, 1, 4],
    text: 'Ngẩng lên sẽ thấy một vòng sáng: ánh trời chỉ lọt xuống nước trong một hình nón rộng chừng 97 độ (gọi là cửa sổ Snell). Ngoài vòng đó, mặt nước như tấm gương soi ngược xuống đáy. Ở 5 m, áp suất đã gấp rưỡi trên bờ, tai bắt đầu ù.',
  },
  {
    id: 'ran-san-ho', name: 'Rạn san hô', depth: 12,
    cam: [5, -10.5, 12], look: [0, -13, -2],
    text: 'Rạn san hô chỉ chiếm chưa tới 1% đáy biển nhưng là nhà của khoảng một phần tư các loài sinh vật biển. San hô là những con vật nhỏ sống thành tập đoàn, nuôi tảo trong mình nên cần nắng, vì thế rạn chỉ có ở nước nông. Ở độ sâu này màu đỏ gần như biến mất: bấm “Bật đèn lặn” để thấy màu thật.',
    life: [
      { name: 'Cá hề và hải quỳ', text: 'Cá hề sống giữa các xúc tu có nọc của hải quỳ. Lớp nhầy trên da giúp chúng không bị đốt, đổi lại chúng xua cá khác tới ăn hải quỳ.' },
      { name: 'Vích (rùa biển xanh)', text: 'Vích lên mặt nước để thở. Khi nghỉ dưới đáy, chúng có thể ở dưới nước vài giờ liền. Vích cái quay về đúng bãi biển nơi nó nở ra để đẻ trứng.' },
      { name: 'Đàn cá', text: 'Cá bơi thành đàn để khó bị săn: kẻ săn mồi khó nhắm vào một con giữa cả nghìn con đổi hướng cùng lúc.' },
    ],
  },
  {
    id: 'vach-da', name: 'Vách đá, giới hạn lặn', depth: 40,
    cam: [58, -40, 7], look: [55.5, -38, -5], via: [[22, -11.5, 11], [40, -12.5, 10]],
    text: 'Rạn san hô kết thúc ở một vách đá dựng đứng, bên dưới là biển khơi xanh thẳm. 40 m là giới hạn của lặn bình khí giải trí: áp suất gấp 5 lần trên bờ, khí nitơ bắt đầu làm người lặn chếnh choáng như say rượu (say nitơ). Từ đây mình chuyển sang tàu lặn.',
    life: [
      { name: 'Cá đuối manta', text: 'Sải vây có thể tới 7 m nhưng chỉ ăn sinh vật phù du. Mỗi con có hoa văn đốm trắng dưới bụng riêng, như vân tay.' },
    ],
  },
  {
    id: 'chang-vang', name: 'Tầng chạng vạng', depth: 200,
    cam: [200, -200, 9], look: [200, -199, 0],
    text: 'Chỉ còn khoảng 1% ánh nắng, đủ để thấy một màu xanh lam mờ khi ngước lên, nhưng không đủ cho cây và tảo sống. Từ 200 đến 1.000 m là tầng chạng vạng. Mỗi đêm, vô số sinh vật ở đây bơi lên gần mặt biển kiếm ăn rồi sáng lại lặn xuống: cuộc di cư lớn nhất hành tinh.',
    life: [
      { name: 'Sứa phát sáng', text: 'Nhiều loài sứa tự phát ra ánh sáng xanh khi bị chạm vào, để làm kẻ săn giật mình hoặc gọi kẻ săn lớn hơn tới.' },
      { name: 'Cá đèn lồng', text: 'Thân có những đốm phát sáng dọc bụng, giúp chúng hoà vào chút ánh sáng từ trên rọi xuống nên kẻ săn bên dưới khó thấy bóng.' },
    ],
  },
  {
    id: 'nua-dem', name: 'Tầng nửa đêm', depth: 1000,
    cam: [200.4, -999.93, .95], look: [199.93, -999.97, -.05],   // cách các con ~1 m, mọi con cùng khoảng cách nên to nhỏ đúng tỉ lệ thật
    text: 'Từ 1.000 m trở xuống không còn một tia nắng nào, chỉ có ánh sáng do sinh vật tự phát ra. Nước lạnh khoảng 4 °C, áp suất gấp hơn 100 lần trên bờ. Thử bấm tắt đèn tàu để thấy những đốm sáng sinh học.',
    life: [
      { name: 'Cá cần câu', text: 'Con cái có một “cần câu” mọc trên đầu, đầu cần có vi khuẩn phát sáng để dụ mồi lại gần cái miệng đầy răng. Con đực nhỏ hơn nhiều lần, bám hẳn vào người con cái suốt đời.' },
      { name: 'Sứa lược', text: 'Bơi bằng 8 hàng lông nhỏ đập liên tục. Dưới đèn, các hàng lông tán xạ ánh sáng thành dải cầu vồng chạy dọc thân.' },
    ],
  },
  {
    id: 'ca-nha-tang', name: 'Cá nhà táng săn mực', depth: 2000,
    cam: [200, -2000, 18], look: [200, -2000.8, 0],
    text: 'Cá nhà táng là loài thú lặn sâu bậc nhất: xuống quá 2.000 m và nín thở hơn một giờ để săn mực trong bóng tối, tìm mồi bằng tiếng lách cách dội lại (định vị bằng tiếng vang). Trên da chúng thường có vết sẹo tròn của giác hút mực.',
    life: [
      { name: 'Bộ não lớn nhất', text: 'Cá nhà táng có bộ não lớn nhất trong mọi loài động vật từng được biết, nặng khoảng 8 kg.' },
    ],
  },
  {
    id: 'mieng-phun', name: 'Miệng phun thủy nhiệt', depth: 2500,
    cam: [204.8, -2501.2, 6.8], look: [200.6, -2502.6, .8],
    text: 'Nước biển thấm qua đáy, được magma đun nóng rồi phun ngược lên, nóng tới khoảng 400 °C nhưng không sôi vì áp suất quá lớn. Khoáng chất kết tủa thành những ống khói đen. Phát hiện năm 1977, nơi đây cho thấy sự sống có thể không cần ánh nắng.',
    life: [
      { name: 'Giun ống khổng lồ', text: 'Dài tới hơn 2 m, không có miệng cũng không có ruột. Vi khuẩn sống trong người chúng biến khí độc từ miệng phun thành thức ăn (hoá tổng hợp).' },
    ],
  },
  {
    id: 'titanic', name: 'Xác tàu Titanic', depth: 3800,
    cam: [207.5, -3798.5, 9.5], look: [200, -3801.6, -5],
    text: 'Tàu Titanic chìm ngày 15/4/1912 và nằm ở độ sâu khoảng 3.800 m, mãi tới năm 1985 mới được tìm thấy. Mũi tàu cắm sâu vào bùn. Những “nhũ gỉ” rủ xuống là do vi khuẩn ăn sắt tạo ra; chúng đang ăn mòn xác tàu dần dần.',
    life: [
      { name: 'Vì sao còn nguyên hình', text: 'Ở dưới sâu nước lạnh, tối và ít ôxy nên xác tàu mục chậm hơn nhiều so với trên bờ. Gỗ thì gần như đã bị sinh vật ăn hết.' },
    ],
  },
  {
    id: 'dong-bang', name: 'Đồng bằng biển thẳm', depth: 5000,
    cam: [200.5, -5000.75, -.6], look: [199.85, -5001.2, -3.8],   // sát đáy, cách đàn sinh vật 2–3 m
    text: 'Đồng bằng biển thẳm trải dài ở độ sâu 4.000–6.000 m, phẳng nhất trên Trái Đất và phủ khoảng một nửa bề mặt hành tinh. Thức ăn ở đây chủ yếu là “tuyết biển”: xác vụn từ trên rơi xuống, mất nhiều tuần mới chạm đáy.',
    life: [
      { name: 'Heo biển', text: 'Một loài hải sâm đi trên những chân ống mềm, ủi bùn tìm vụn hữu cơ. Chúng thường đi thành đàn.' },
      { name: 'Cá ba chân', text: 'Đứng yên trên ba tia vây dài như cà kheo, quay mặt về phía dòng chảy chờ mồi trôi tới.' },
      { name: 'Quặng mangan', text: 'Những cục đen nằm rải rác lớn lên chỉ vài milimét mỗi triệu năm.' },
    ],
  },
  {
    id: 'ca-oc', name: 'Con cá sâu nhất', depth: 8300,
    cam: [201, -8300.4, 2.2], look: [200, -8301.3, .9],
    text: 'Năm 2022, một con cá ốc được quay phim ở độ sâu 8.336 m, sâu nhất từng thấy một loài cá. Các nhà khoa học cho rằng cá khó sống sâu hơn khoảng 8.400 m vì áp suất. Thân chúng mềm nhũn, không có bong bóng bơi, nhờ vậy chịu được sức nén.',
    life: [
      { name: 'Máy thả mồi', text: 'Cảnh dưới đáy rãnh thường được quay bằng máy thả mồi: một khung có máy quay và túi mồi, thả từ tàu xuống rồi tự nổi lên.' },
    ],
  },
  {
    id: 'challenger', name: 'Đáy Challenger, rãnh Mariana', depth: 10935,
    cam: [200.3, -10935.45, .3], look: [199.9, -10935.95, -2.4],   // sát đáy, cách các con 1–3 m
    text: 'Chỗ sâu nhất đại dương, khoảng 10.935 m. Nếu đặt đỉnh Everest (8.849 m) xuống đây, đỉnh núi vẫn còn cách mặt nước hơn 2 km. Áp suất hơn 1.000 lần trên bờ, như một chiếc ô tô đè lên đầu ngón tay. Năm 1960 tàu Trieste lần đầu xuống tới đây.',
    life: [
      { name: 'Tôm amphipod', text: 'Những con giáp xác nhỏ tí này sống được cả ở đáy rãnh, ăn xác chìm và gỗ mục.' },
      { name: 'Rác cũng xuống tới đây', text: 'Năm 2018, các nhà khoa học công bố đã thấy một túi ni-lông ở gần 10.900 m.' },
    ],
  },
];
