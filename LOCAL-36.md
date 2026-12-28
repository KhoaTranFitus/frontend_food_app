# FoodApp 3.6 A–D · Chạy trên laptop

App dùng giao diện LOGIN và năm tab cũ. Bản local dùng dữ liệu quán của đồ án, Firebase Auth và Realtime Database Emulator, Mailpit, cùng vị trí được iPhone cấp quyền. Tài khoản và dữ liệu thử ở project demo-foodapp36, tách khỏi Firebase thật. Dùng email đuôi .test, mật khẩu riêng và ảnh thử. Không dùng mật khẩu cá nhân.

## Khởi động

Cần PowerShell 7, Docker Desktop chạy Linux containers, Node 22.20, npm và ba tệp restaurants.json, menus.json, categories.json trong thư mục data của backend. Trình kiểm tra API dùng Python có requests. Dùng hai terminal.

Từ backend_food_app chạy

```powershell
.\scripts\local.ps1 start
.\scripts\local.ps1 status
```

Từ frontend_food_app chạy

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm run start:local
```

Lệnh start:local chỉ dùng localhost và Metro 8087. API trên 127.0.0.1 cổng 15536. Mở [hộp thư Mailpit](http://127.0.0.1:18036) trên laptop. Không có thư thật được gửi. Không thay đổi .env, bật cloud hay nạp tài khoản thật. Khi dùng iPhone cần phiên ghép đôi riêng có cả API qua HTTPS. Địa chỉ localhost của iPhone trỏ về chính điện thoại. Không công khai cổng Docker hoặc hộp thư.

## Thử trên giao diện gốc

1. Chọn Sign Up rồi tạo địa chỉ mới như minh36@demo.test và mật khẩu thử ít nhất 6 ký tự. Lấy OTP trong Mailpit trên laptop, chọn đúng người nhận và đúng mục đích. Mã dùng một lần trong 5 phút, tối đa 5 lần thử. Muốn gửi lại mã đăng ký, nhập lại cùng email và mật khẩu sau 30 giây.
2. Đăng nhập. Cho phép hoặc từ chối định vị. Nếu không có GPS, Trang chủ chọn TP Hồ Chí Minh để bắt đầu. Chọn tỉnh, nhập Haidilao, mở chi tiết một quán có thực đơn, chạm vào món. Quán chưa có thực đơn vẫn xem được địa chỉ và đánh giá. Bộ dữ liệu có 1.458 quán, 150 món của 30 quán. Ảnh lưu ngoài có thể không còn, app dùng ảnh dự phòng. Tìm gần bạn giới hạn bán kính 2 km hoặc 5 km khi có từ khóa.
3. Chạm tim, kiểm tra tab Yêu thích. Đánh giá 1–5 sao, xóa bài của mình, đăng nhập tài khoản thử khác. Yêu thích phải độc lập, nhận xét công khai thuộc người đã viết.
4. Đổi tên hoặc ảnh thử JPEG/PNG nhẹ, đổi mật khẩu, đổi email bằng mã Mailpit. Đăng xuất rồi thử Forgot password và đặt mật khẩu mới. Phiên local hết hạn sau 24 giờ hoặc khi đăng nhập cùng tài khoản ở phiên khác. Đăng xuất khi mất kết nối xóa phiên trên máy, server sẽ hết hạn theo thời gian.
5. Tab Bản đồ cho phép di chuyển, tìm trong vùng, lọc danh mục và mở chi tiết. Khi có GPS có thể về vị trí thật. Chỉ đường đánh dấu điểm đến. Dịch vụ tính đường phố, tìm địa chỉ ngoài catalog và chat AI chưa bật ở A–D. Không dùng để dẫn đường. Các mục Món đã lưu và Thông báo vẫn như bản gốc.

## Kiểm tra và dừng

Chạy từ backend_food_app. Thay đường dẫn Python nếu máy khác dùng môi trường khác. Lệnh check tạo tài khoản thử ngẫu nhiên trong emulator và thư thử trong Mailpit.

```powershell
.\scripts\local.ps1 check -Python 'D:\24C02\FoodApp-local\phase-3\venv\Scripts\python.exe'
.\scripts\local.ps1 restart
.\scripts\local.ps1 stop
```

Dùng stop để Firebase xuất trạng thái Auth và RTDB vào volume của foodapp-36. Chờ thông báo Export complete. Khi máy mất điện hoặc Docker bị tắt cưỡng bức có thể mất thay đổi kể từ lần xuất trước. OTP chờ xác minh và hộp thư chỉ phục vụ thử nghiệm, không được khôi phục như tài khoản. Không xóa volume. Dừng Metro bằng Ctrl+C ở terminal tương ứng. Cụm 3.5 và dữ liệu thật giữ riêng.

Kiểm thử cục bộ bằng pytest ở backend, npm run lint, npm test -- --ci và npm run bundle:local ở frontend. [Hướng dẫn chạy lại Phase 3.5](MAIN-DEMO.md).
