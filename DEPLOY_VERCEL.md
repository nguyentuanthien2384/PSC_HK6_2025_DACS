# Chạy DACS E-commerce trên Vercel

Một project Vercel phục vụ React và Express trên cùng domain. Vercel phục vụ bản build React và chuyển `/api/*` vào Express. Các trang quay về từ cổng thanh toán, đăng nhập và giỏ hàng vẫn mở trực tiếp được bằng URL. MySQL chạy trên Aiven qua TLS.

## Chuẩn bị MySQL

Thông tin cloud của môi trường này nằm trong `backend/.env.vercel.local`, tạo từ tài liệu kết nối và `ca.pem`. Tệp này được Git bỏ qua. Dùng cấu hình trong tệp cho Vercel và giữ `backend/.env.local` dành cho phát triển trên máy.

Khi cần cập nhật schema cloud, kiểm tra DB đích và sao lưu trước nếu đã có dữ liệu. Chạy từ thư mục gốc với Node.js 22 và dependencies backend đã cài.

```powershell
Push-Location backend
node --env-file=.env.vercel.local node_modules/sequelize-cli/lib/sequelize db:migrate:status --env production
node --env-file=.env.vercel.local node_modules/sequelize-cli/lib/sequelize db:migrate --env production
Pop-Location
```

Migration tạo schema. Sản phẩm, tồn kho và tài khoản cửa hàng cần được thêm riêng. Chạy migration trước khi triển khai phiên bản cần schema mới. Các hàm Vercel sử dụng schema đã chuẩn bị.

## Tạo project Vercel

1. Đưa thay đổi đã kiểm tra lên repo GitHub và import repo tại [Vercel New Project](https://vercel.com/new).
2. Chọn **Root Directory** là thư mục gốc của repo và **Framework Preset** là **Other**. `vercel.json` khai báo lệnh cài đặt, lệnh build, thư mục `frontend/build` và định tuyến. `package.json` chọn Node.js 22.
3. Trong **Settings → Environment Variables**, nhập các biến từ `backend/.env.vercel.local` cho môi trường **Production**. Dùng trường nhạy cảm cho mật khẩu, `JWT_SECRET`, `CRON_SECRET` và các khóa thanh toán. Cấu hình CA và xác minh TLS đi kèm thông tin DB.
4. Bật **Automatically expose System Environment Variables**. Backend dùng tên miền Vercel để suy ra URL storefront. Với custom domain, có thể đặt rõ `URL_REACT` và `CORS_ORIGINS` bằng origin HTTPS của storefront.
5. Deploy và kiểm tra `/api/health`. Kết quả HTTP 200 với `database: connected` xác nhận function kết nối MySQL. Mở trang chủ và thử truy cập trực tiếp `/login` để kiểm tra định tuyến React.

Tham khảo [cấu hình project Vercel](https://vercel.com/docs/project-configuration/vercel-json) và [biến môi trường trên Vercel](https://vercel.com/docs/environment-variables).

## Cấu hình thanh toán trên domain Vercel

Điền bộ khóa sandbox của từng cổng trong Environment Variables theo [hướng dẫn thanh toán](PAYMENT_SETUP.md). Sau khi lưu biến, redeploy và kiểm tra `/api/payment-methods`.

- Đăng ký VNPay IPN bằng `https://<domain>/api/payments/vnpay/ipn`. VNPay quay về `/payment/vnpay_return`.
- Đăng ký ZaloPay callback bằng `https://<domain>/api/payments/zalopay/callback`. Đặt URL này vào `ZALOPAY_CALLBACK_URL`. ZaloPay quay về `/payment/zalopay_return`.

Các endpoint callback cần truy cập được từ cổng thanh toán qua HTTPS. Backend kiểm tra chữ ký của cổng. Cron đối soát được lên lịch hằng ngày lúc 00:00 UTC và xác thực bằng `CRON_SECRET`. [Cron Jobs trên Vercel](https://vercel.com/docs/cron-jobs/manage-cron-jobs)

## Kiểm tra trước khi deploy

```powershell
npm ci --include=dev
npm --prefix frontend ci --include=dev --legacy-peer-deps
npm run test:vercel
npm run build:vercel
```

Frontend trên Vercel gửi API về cùng domain. Chat khách hàng và quản trị gửi tin qua HTTP và kiểm tra tin mới mỗi 5 giây khi trang đang hiển thị. Khi chạy local bằng `npm start`, Socket.IO báo tin mới ngay khi có thay đổi. Vercel Functions giới hạn mỗi request body ở 4,5 MB. [Giới hạn Vercel Functions](https://vercel.com/docs/functions/limitations)

## Tốc độ tải trang

Các thiết lập dưới đây giúp trang chủ, trang cửa hàng và trang sản phẩm tải nhanh hơn trên Vercel.

1. **Chạy migration index.** Migration `zzzzzzzzzzzzz-20261217-catalog-performance-indexes.js` thêm index cho các cột khóa ngoại của sản phẩm, biến thể, ảnh, tồn kho và bình luận. Thiếu các index này, mỗi truy vấn danh sách phải quét cả bảng ảnh. Migration chạy lại an toàn: index đã có sẽ được bỏ qua. Chạy bằng lệnh migration ở mục "Chuẩn bị MySQL".
2. **Đặt MySQL cùng khu vực với function.** `vercel.json` chạy function ở `fra1` (Frankfurt). Nếu dịch vụ Aiven ở khu vực khác (ví dụ Singapore), mỗi truy vấn tốn thêm khoảng 150–300 ms đi về. Chọn Aiven ở Frankfurt, hoặc đổi `regions` trong `vercel.json` sang khu vực gần database.
3. **Ảnh và dữ liệu công khai được CDN giữ lại.**
   - Khi có `VERCEL=1` và `DB_HOST`, bước build đọc tối đa 6 banner và 128 ảnh sản phẩm đang bán, theo ID ảnh tăng dần. Script tạo WebP cho thẻ sản phẩm và trang chi tiết trong `frontend/build/api/media`. Log build ghi số tệp đã tạo. Giá và tồn kho vẫn lấy từ API.
   - Ảnh có phiên bản trong URL và được lưu đệm tối đa một năm. Ảnh mới, ảnh ngoài giới hạn hoặc ảnh chưa tạo được lúc build vẫn do Express xử lý khi người mua mở trang. Đổi ảnh trong quản trị sẽ tạo URL mới mà không cần triển khai lại.
   - Khi mở trực tiếp `/` hoặc `/shop` trên Vercel, trình duyệt tải trước các danh sách công khai song song với JavaScript. Nếu đổi bộ lọc mặc định hay số sản phẩm mỗi trang, cần đồng bộ URL trong `frontend/public/index.html` với `userService.js`.
   - Danh sách sản phẩm, chi tiết sản phẩm, banner, bài viết và bộ lọc được CDN giữ 60 giây. Sau đó CDN vẫn trả bản cũ tối đa 5 phút trong khi lấy bản mới ở nền.
   - Khách đã đăng nhập vẫn dùng chung bản cache này, vì các request công khai không gửi token. Riêng nhân viên và quản trị viên luôn nhận dữ liệu mới nhất.
   - Vì trang chi tiết được cache, lượt xem chỉ được đếm khi CDN lấy bản mới, nên số lượt xem thấp hơn thực tế.
4. **Kiểm tra sau khi deploy.** Chạy lệnh dưới đây hai lần. Lần hai, cột `cdn` và `imageCdn` phải là `HIT` hoặc `STALE`.

```powershell
$env:BENCHMARK_API_URL='https://<domain>'
npm --prefix backend run benchmark:catalog
```
