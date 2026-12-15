# Nguồn mẫu san hô 3D

Các mẫu quét 3D của Smithsonian Institution (National Museum of Natural History), giấy phép CC0 (phạm vi công cộng),
tải qua Smithsonian Open Access (3d-api.si.edu). Đã thu gọn bằng `../tools/pack-coral.mjs`: gộp đỉnh, bỏ texture, cắt đế trưng bày.

| File | Loài | Bản gốc |
|---|---|---|
| favia.bin | Favia danai | Favia_danai-150k-4096_std.glb (cắt đế 0.25) |
| agaricia.bin | Agaricia lamarcki | Agaricia_lamarcki-150k-4096_std.glb |
| porites.bin | Porites lobata centralis | Porites_lobata_centralis-150k-4096_std.glb |
| acropora.bin | Acropora secale (USNM 268) | usnm_268-100k-2048_std.glb (cắt đế 0.26) |
| pocillopora.bin | Pocillopora damicornis (USNM 93379) | usnm_93379-100k-2048_std.glb |

Lệnh tạo lại, ví dụ: `node ocean/tools/pack-coral.mjs Favia_danai-150k-4096_std.glb ocean/models/favia.bin 14000 0 0 0.25`
