# FoodApp 3.6E–F · Tìm địa chỉ, lập tuyến và Chat

Đọc [cách chạy môi trường local](LOCAL-36.md) trước. Bản E–F dùng lại LOGIN, năm tab, dữ liệu và port của A–D. Cụm Docker mặc định chỉ dùng Emulator và Mailpit. Vị trí có thể đi tới laptop khi người dùng cho phép. Dùng email .test và nội dung thử. Ảnh gốc, nền bản đồ và phiên Expo có thể cần Internet.

## Tự thử

1. Chạm kính lúp ở Trang chủ để tìm món. Nhấn giữ kính lúp để tìm địa chỉ. Nhập “Haidilao Van Hanh Mall”, chạm Tìm rồi chạm ghim và nhãn để mở đúng chi nhánh. Chỉ nút Tìm hoặc gửi từ bàn phím mới kích hoạt tìm địa chỉ.
2. Chạm tim ở ba quán trong cùng khu vực. Từ chi tiết hoặc món ăn chọn Chỉ đường. Nếu thiếu GPS, chỉ hiện ghim. Nếu không bật TomTom, có thông báo và không vẽ đường giả.
3. Vào Chat, chạm dấu cộng, chọn 2–5 quán rồi tạo lộ trình. Cấp quyền vị trí chính xác cho Expo Go. Xác nhận dòng “Xuất phát từ vị trí của bạn”. Nếu GPS chậm, chọn “Thử lại GPS”. Chỉ chọn “Đi từ quán đầu” khi thực sự muốn xuất phát tại quán chọn đầu tiên. App chia sẻ vị trí tạm thời giữa các màn hình, chỉ dùng lại vị trí tối đa 30 giây và loại kết quả báo sai số trên 80 m. Với bản đồ cục bộ, app chọn thứ tự ngắn nhất trên ma trận đường bộ, không quay về điểm đầu. Xem ghim, thứ tự và khoảng cách từng chặng trong bảng. Thiếu dữ liệu sẽ có nhãn đường chim bay. Chỉ chọn dùng TomTom nếu đồng ý gửi tọa độ. Nút Thử lại lộ trình giữ thứ tự và điểm đầu. Để cập nhật GPS hãy hủy tuyến và tạo mới.
4. Gửi “Mì Ý Sốt Bò Bằm dưới 50k” rồi “Dưới 40k thì sao?”. Dữ liệu mẫu ghi giá 40.000đ nên câu đầu có Jollibee và câu sau loại món đó. Chạm tên quán trong câu trả lời để mở chi tiết. Thử “Phở ở Hà Nội”, “Chỉ quán đã lưu” hoặc “Haidilao Van Hanh Mall có những món gì?”.
5. Bấm Dừng hoặc thùng rác khi phản hồi còn đang tải, rồi đổi tài khoản. App giữ tin nhắn trong bộ nhớ, chỉ chuyển điều kiện của lượt thành công gần nhất cho backend. Không lưu hội thoại vào Firebase. Nếu tắt model, đầu câu trả lời ghi “Tra cứu FoodApp”. Tra cứu dựa trên từ khóa tiếng Việt, một số khu vực và mẫu giá. Không phải mọi cách diễn đạt đều được nhận diện.

## Cấu hình và xác minh

- Chạy backend theo [LOCAL-36.md](LOCAL-36.md), sau khi cập nhật cần build lại image API. Từ thư mục backend chạy `python scripts/check_local.py` rồi `python scripts/check_discovery.py`. Cả hai dùng tài khoản .test ngẫu nhiên, tạo thư trong Mailpit. Bài thứ hai chỉ chạy khi ba dịch vụ ngoài đều tắt. Dùng Python có requests.
- Từ frontend, chạy `npm run lint`, `npm test -- --ci` và `npm run bundle:local`. Mốc thử E–F ở cuối `__tests__/local.test.js`. Backend chạy `python -m pytest -q` và kiểm tra riêng `tests/test_ef.py` bằng các phản hồi giả lập. Bài EF-01–15 và EF-21–24 ở backend. EF-16–20 ở frontend, trong đó EF-16 và EF-17 kiểm tra chung hai thao tác xóa và đổi tài khoản.
- `GET /api/features` cần phiên đăng nhập và trả ba giá trị bật/tắt. Quy trình `npm run start:local` chỉ chạy trên laptop. Trên iPhone cần phiên HTTPS mới có mã ghép đôi khác với OTP. Không dùng lại QR A–D. Cầu nối kiểm tra quyền theo phiên, chỉ chuyển yêu cầu đến API local cổng 15536 và không chuyển tiếp yêu cầu mở Mailpit, metrics hoặc điều khiển Docker.
- Bộ mã trong `scripts/phone/` dành cho bản thử cách ly. `stage.cjs` nhận đường dẫn tuyệt đối tới thư mục mới tên phone, chỉ sao chép mã app và ảnh. Chưa có URL HTTPS thật, bản sao dùng tên miền giữ chỗ không kết nối. Mã ghép đôi, thời hạn và địa chỉ phiên được cấp lúc chạy. Không đưa khóa nhà cung cấp vào Expo.
- [Hướng dẫn backend và kiểm soát chi phí](../backend_food_app/LOCAL-EF.md). Quay về cách chạy demo 3.5 theo [MAIN-DEMO.md](MAIN-DEMO.md).
