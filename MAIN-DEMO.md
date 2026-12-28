# FoodApp 3.5 · Ứng dụng chính

Bản thử chạy App.jsx, màn hình LOGIN và năm tab gốc trên Expo SDK 58. Dữ liệu của sáu quán ở TP.HCM, thực đơn, vị trí, câu trả lời chat và đường đi đều là dữ liệu minh họa. Hình minh họa có sẵn trong assets. Không dùng chỉ đường mẫu để di chuyển.

## Chạy cục bộ

Từ backend_food_app dùng PowerShell 7 và Docker Desktop với Linux containers.

```powershell
.\scripts\main.ps1 start
.\scripts\main.ps1 status
```

Từ frontend_food_app dùng Node 22.20 và npm.

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm run start:demo
```

Lệnh trên dùng Metro ở localhost cổng 8086, API ở 127.0.0.1 cổng 15535 và bỏ qua .env. Localhost phù hợp với trình mô phỏng chạy cùng máy. Muốn thử trên iPhone qua mạng khác cần phiên Expo tunnel có mã ghép đôi, chuyển tiếp cả API demo. Chỉ mở Expo với --tunnel sẽ không chuyển tiếp API. Giữ cổng Docker trên loopback. Không chia sẻ QR hay mã phiên.

- Đăng nhập bằng an@demo.test hoặc binh@demo.test. Mật khẩu cục bộ là demo. Phiên iPhone dùng mã 8 số thay thế. Tuyệt đối không dùng mật khẩu thật.
- Tài khoản mẫu bắt đầu với ba quán yêu thích. Thử tìm pho, chọn quán, xem thực đơn, thêm hoặc bỏ yêu thích, gửi và xóa đánh giá của mình. Chỉ nhập nhận xét và từ khóa mẫu.
- Mở Chat, gửi một câu hỏi rồi chọn 2–3 quán yêu thích để tạo lộ trình. Tin nhắn gốc chỉ ở giao diện. API nhận một câu mẫu cố định. Bản đồ dùng vị trí giả lập, không xin quyền GPS. Hồ sơ hiển thị tên và email mẫu. Đăng xuất rồi đăng nhập lại để làm mới dữ liệu.
- Tài khoản thật, chỉnh sửa hồ sơ, đăng ký, đổi hoặc khôi phục mật khẩu, các dịch vụ AI và bản đồ trả phí nằm ngoài bản thử. Phiên mẫu chỉ lưu trong bộ nhớ, tối đa 60 phút và 100 phiên trên một worker.
- npm start vẫn chọn cấu hình thật từ EXPO_PUBLIC_API_BASE_URL mặc định. Không đặt EXPO_PUBLIC_FOODAPP_MODE=demo khi dùng API thật. Lệnh npm run demo:ios58 vẫn mở DemoApp riêng để kiểm tra hồi quy.

## Thử sự cố cục bộ

Từ backend_food_app dùng các lệnh sau theo từng bước. Cấu hình áp dụng cho mọi phiên cùng cụm foodapp-main. Chỉ người dùng Docker trên máy có thể đổi chế độ.

| Lệnh | Kết quả mong đợi |
| --- | --- |
| `.\scripts\main.ps1 partial` | Với ba quán ban đầu, còn thứ tự quán, thiếu một chặng và không vẽ đường sai |
| `.\scripts\main.ps1 slow` | Dịch vụ đường đi phản hồi chậm, bản đồ giữ các điểm dừng |
| `.\scripts\main.ps1 quota` | Chat trả 429, có thể chuyển về Trang chủ tìm quán |
| `.\scripts\main.ps1 slow_chat` | Chat trả 504, người dùng có thể gửi lại |
| `.\scripts\main.ps1 healthy` | Khôi phục rồi bấm Thử lại lộ trình trên bản đồ |
| `.\scripts\main.ps1 stop` | Dừng hai dịch vụ cục bộ của Phase 3.5 |

Cụm này độc lập với Phase 3 trên 15530. Dashboard cũ chỉ theo dõi cụm Phase 3. Không công khai metrics, Grafana, Docker hay quyền điều khiển sự cố.

## Kiểm tra và quay lại

Chạy npm run lint, npm test -- --ci, npm run bundle:main. Chạy npm run bundle:demo và npm run bundle:ios58 để kiểm tra lại hai phiên bản cũ. Kiểm tra backend bằng pytest và scripts/verify.ps1 với FrontendPath trỏ đến repo frontend. Expo export kiểm tra gói iOS, còn thao tác và bố cục thực tế cần kiểm tra trên thiết bị.

Khi kết thúc, dừng Metro bằng Ctrl+C và chạy lệnh stop ở bảng trên. Dùng npm start để trở về lựa chọn API thật. Các manifest của SDK 54 được giữ ở tools/ios54 cho bản thử cũ.
