# Sổ cherry

Ghi lại các thùng cherry đã mua: giống, nơi trồng, nhãn hàng, size, giá và cảm nhận.

Trang: https://mthuong.github.io/cherry-types/

## Thêm một thùng mới

1. Đặt tên ảnh theo mẫu:

   `<Nước> Nhãn hàng - Variety - Weight - Price - Size.jpg`

   Ví dụ: `Nz 1885 - Sonnet - 5kg - 2300 - Sz 26.jpg`. Giá là nghìn đồng cho cả thùng. Có thể thêm năm ở cuối, ví dụ `- 2027`, vì giá chỉ để tham khảo theo từng năm. Nước viết tắt được: Nz, Úc, Mỹ, Chile, Canada.
2. Tải ảnh vào thư mục [`photos`](https://github.com/mthuong/cherry-types/upload/main/photos). Trang tự cập nhật sau khi workflow chạy xong.

Dùng ảnh JPG, PNG hoặc WebP. Repo này công khai, nên tắt vị trí trong ảnh trước khi tải lên.

## Ghi cảm nhận

Tạo file `.md` cùng tên với ảnh trong `photos`. Dòng nào cũng có thể bỏ trống:

```
Nhãn hàng: J&P Turner 1885
Năm: 2026
Vườn trồng: Mã vườn S4432
Ngày mua: 30/12/2026
Nhìn thùng: Trái đỏ sẫm, cuống còn xanh.
Cảm nhận: 
Mua lại: 
Câu nói: câu ngắn in trên bong bóng
```

Đặc điểm chung của từng giống nằm ở `data/varieties.json`. Giống chưa có ở đó vẫn hiện bình thường, chỉ thiếu phần "Về giống".

## Xếp hạng

Mở `data/xep-hang.md` và để giống ngon nhất ở dòng trên cùng. Danh sách, trang đầu và bảng so sánh đều theo thứ tự này. Giống chưa có trong file sẽ nằm ở mục "Chưa xếp hạng".

## Giao diện

Theo style Gummed Prattle trong `DESIGN.md`. Mọi màu, cỡ chữ, khoảng cách và số đo hình cắt nằm trong `web/theme.css`.

- Màu giấy theo giá mỗi ký: vàng dưới 400k, xanh từ 400k, hồng là chưa đủ giá.
- Kiểu chữ theo size trái: 30 trở lên, 28, 26, và nhỏ hơn 26.

## Chạy trên máy

```
node --test scripts/parse.test.mjs
node scripts/build.mjs
python3 -m http.server 4173 -d _site
```
