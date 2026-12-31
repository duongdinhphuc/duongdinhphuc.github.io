#!/bin/bash
# Vẽ lại hình cắt giấy: bash xuat.sh <mẫu> [tên tấm…]. Cần Google Chrome và cwebp. Mỗi mẫu một thư mục con.
# Đặt PNG=<thư mục> để chỉ xuất png ra đó, không đụng tới webp đang dùng (dùng với tấm "xem").
cd "$(dirname "$0")"; C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; TMP=$(mktemp -d); m=$1; shift; mkdir -p "$m"
D="p0 p1 p2 truoc xa doi den den2 may bia mai"; case $m in pho-co) D="$D p3 cau";; sen-viet|ha-noi) D="$D cau";; hoa-mau-nuoc) D="$D hoa";; sach-noi) D="bia vai mai may den den2 $(for i in 0 1 2 3 4 5; do for k in n d a b c t; do printf "$k$i "; done; done)";; esac
for t in ${@:-$D}; do
  "$C" --headless=new --disable-gpu --user-data-dir="$TMP/p" --allow-file-access-from-files --virtual-time-budget=60000 --dump-dom "file://$PWD/ve.html?m=$m&t=$t" 2>/dev/null | grep -o 'data:image/png;base64,[A-Za-z0-9+/=]*' | head -1 | cut -d, -f2 | base64 -d > "$TMP/$t.png"
  [ -s "$TMP/$t.png" ] || { echo "LỖI $m $t"; continue; }
  if [ -n "$PNG" ]; then cp "$TMP/$t.png" "$PNG/$m-$t.png"; else cwebp -quiet -q 80 -alpha_q 85 -m 6 "$TMP/$t.png" -o "$m/$t.webp" && echo "$m/$t $(stat -f %z "$m/$t.webp")"; fi
done; rm -rf "$TMP"
