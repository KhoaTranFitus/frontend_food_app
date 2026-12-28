# FoodApp trên Expo • thử Phase 1

Mở PowerShell ở `frontend_food_app`. Dùng Node 22.20 hoặc mới hơn cùng dòng. Cài gói bằng `npm ci` nếu chưa có node_modules. Trên máy có ít dung lượng ổ C, đặt TEMP, TMP và npm_config_cache trỏ tới thư mục làm việc trên D trước khi cài.

## Kiểm tra trên máy

Chọn một cách chạy ở terminal backend. Dùng `.\scripts\demo.ps1 -Engine Docker` cho container hoặc `.\scripts\demo.ps1` cho Python. Khi backend đã chạy trên loopback, từ thư mục mobile chạy `npm run demo:check`. Lệnh này kiểm tra cả hai hồ sơ, tìm quán, gợi ý, danh sách yêu thích, tuyến và đăng xuất. Khi backend tắt, dùng `npm run demo:check -- --offline` để xác nhận mất kết nối. Nếu đổi cổng, đặt biến FOODAPP_PORT ở terminal mobile cho khớp. Node có thể báo MODULE_TYPELESS_PACKAGE_JSON khi đọc file JavaScript của Expo, phép kiểm tra vẫn chạy được.

## Dùng trên iPhone

1. Kết nối điện thoại và máy tính vào cùng Wi-Fi riêng. Tìm IPv4 Wi-Fi của máy tính bằng `ipconfig`. Thay địa chỉ ví dụ dưới đây ở cả hai lệnh.
2. Từ backend chạy `.\scripts\demo.ps1 -Engine Docker -BindAddress 192.168.1.20` cho Docker hoặc bỏ `-Engine Docker` để chạy bằng Python. Thay địa chỉ mẫu bằng IP máy tính. Mở `http://192.168.1.20:5000/health/ready` bằng Safari trên iPhone và kiểm tra có `ready` cùng `mode=demo`.
3. Từ frontend chạy `npm run demo -- 192.168.1.20`. Nếu dùng cổng khác, thêm số cổng ở cuối. Ví dụ `npm run demo -- 192.168.1.20 5010`.
4. Quét mã QR bằng iPhone với Expo Go tương thích Expo SDK 54. Chấp nhận truy cập mạng cục bộ nếu được hỏi. Không nhập mật khẩu thật. Ứng dụng demo hiển thị nhãn FOODAPP / DEMO.
5. Chọn **An**, kiểm tra có sáu quán. Nhập `pho` để tìm hai quán. Bấm **Gợi ý mẫu**. Mở danh sách yêu thích và chọn cả ba quán theo thứ tự đang hiển thị. Xác nhận bản đồ có ba điểm, đường minh họa và danh sách theo thứ tự.
6. Bấm **Đổi hồ sơ**, chọn **Bình** và kiểm tra danh sách yêu thích khác An. Tắt backend, thử tìm kiếm mới, xác nhận có thông báo lỗi. Khởi động lại và chọn lại hồ sơ.
7. Dừng Expo và Flask chạy trực tiếp bằng Ctrl+C. Nếu dùng Docker, dừng từ thư mục backend bằng `.\scripts\demo.ps1 -Engine Docker -Action Stop`. Không chia sẻ QR hoặc mở cổng Internet. Nếu Safari vào được nhưng Expo lỗi, ghi lại phiên bản Expo Go và lỗi hiển thị. Xuất Hermes chưa kiểm tra được giao diện native, quyền LAN hay thao tác trên bản đồ.

## Phân biệt hai chế độ

- `npm run demo` chạy loopback mặc định. Script đặt URL công khai, tắt đọc .env và chọn DemoApp qua Metro. Phiên demo chỉ tồn tại trong RAM. Không lấy token thật từ AsyncStorage và không xin GPS để lập tuyến mẫu. Bản đồ nền có thể dùng dữ liệu mạng. Gợi ý là phản hồi mẫu và tuyến không dùng để dẫn đường.
- `npm start` mở ứng dụng gốc. Dùng EXPO_PUBLIC_API_BASE_URL trong cấu hình local, chỉ gồm địa chỉ backend có hoặc không có hậu tố /api. Không thêm khóa nhà cung cấp vào Expo. Khi chuyển chế độ hãy dừng Metro cũ rồi chạy lại, xóa cache bằng `npm start -- --clear` nếu cần.
- Tham khảo hướng dẫn backend trong `backend_food_app/docs/PHASE-1.md`. Chưa có thay đổi SDK hay bản phát hành App Store.

## Sau buổi thử iPhone

Ứng dụng chính vẫn dùng SDK 54. Chạy npm run bundle:demo hoặc npm run bundle:ios58 để đóng gói bản thử từ danh sách source cho phép trong thư mục tạm. Hai lockfile riêng. Chạy npm run demo:accept với backend demo loopback. Cổng mặc định 5000, đặt FOODAPP_PORT=15500 nếu thử Phase 2. Lệnh chạy 11 bước, gồm 401 và 400 đúng dự kiến. npm run lint và npm test cần npm ci trong bản sao sạch.

Với Expo Go 58, đặt FOODAPP_HOST bằng IPv4 riêng của laptop và FOODAPP_PORT trùng backend demo khi LAN cho phép. Chạy npm run demo:ios58 để mở Expo. Dùng npm qua Node 22.20, đặt FOODAPP_TMP và npm_config_cache vào ổ D nếu cần. Mỗi lệnh tạo thư mục foodapp-ios- riêng. Không chia sẻ thư mục hoặc QR. Phiên HTTPS ghép mã đã thử chỉ dùng tạm. Không lưu thông tin phiên hoặc tự mở lại tunnel. Trên mạng không cho điện thoại truy cập máy tính, dùng demo:accept để kiểm tra bằng laptop.

Mốc kiểm thử ngày 20/12/2026 ghi nhận 38 yêu cầu API trên iPhone khớp với Docker qua phiên HTTPS riêng. Chưa xác nhận LAN hoặc toàn bộ ứng dụng chính trên iPhone. Xem kế hoạch Phase 2 để phân biệt luồng demo và sản phẩm.
