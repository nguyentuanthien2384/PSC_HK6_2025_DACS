# DACS E-commerce — Cấu hình thanh toán VNPay và ZaloPay

Bản cập nhật tích hợp vào Express, Sequelize/MySQL và React hiện có. Các cổng sử dụng bảng `PaymentSessions` và quy trình chốt giá, giữ tồn kho của dự án. Bản cập nhật không yêu cầu migration hoặc thư viện mới.

## 1. Thông tin merchant cần có

- VNPay yêu cầu Terminal Code và Hash Secret do cổng cấp. [Đăng ký tài khoản thử nghiệm VNPay](https://sandbox.vnpayment.vn/devreg/)
- ZaloPay yêu cầu App ID, Key1 và Key2 của cùng một ứng dụng merchant. [Quy trình đăng ký tích hợp ZaloPay](https://docs.zalopay.vn/vi/docs/developer-tools/integration-guide/)

## 2. Điều kiện cập nhật

Giữ cấu hình JWT, database, SMTP và dữ liệu hiện có. Kiểm tra trạng thái các migration của dự án trước khi khởi chạy. Nếu còn migration chưa áp dụng, sao lưu database trước khi chạy `db:migrate`.

## 3. Cấu hình sandbox tại máy local

Thêm các biến sau vào `backend/.env.local`. Backend ưu tiên biến đã export trong hệ thống, tiếp theo là `.env.local` và cuối cùng là `.env`. Giữ thông tin database và JWT hiện có. Nếu dùng alias từ cấu hình cũ, chọn một bộ tên nhất quán cho mỗi cổng.

```dotenv
URL_REACT=http://localhost:3001
CORS_ORIGINS=http://localhost:3001,http://127.0.0.1:3001

VNP_TMNCODE=
VNP_HASHSECRET=
VNP_URL=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
VNP_RETURNURL=
VNP_API_URL=https://sandbox.vnpayment.vn/merchant_webapi/api/transaction
VNP_IPN_URL=

ZALOPAY_MODE=sandbox
ZALOPAY_APP_ID=
ZALOPAY_KEY1=
ZALOPAY_KEY2=
ZALOPAY_DOMAIN=https://sb-openapi.zalopay.vn
ZALOPAY_CALLBACK_URL=
```

Điền `VNP_TMNCODE`, `VNP_HASHSECRET`, `ZALOPAY_APP_ID`, `ZALOPAY_KEY1` và `ZALOPAY_KEY2` bằng thông tin sandbox do cổng cấp. Lưu khóa ở backend. Nếu dùng tên biến từ Travel, có thể dùng cặp `VNPAY_TMN_CODE` và `VNPAY_SECRET_KEY`, `VNPAY_URL`, `VNPAY_QUERY_URL` và `ZALOPAY_APPID`. Khi dùng alias URL của VNPay, để trống biến URL tương ứng trong cấu hình chính nếu nó có giá trị khác.

Đặt cấu hình sau trong `frontend/.env`.

```dotenv
REACT_APP_BACKEND_URL=http://localhost:6969
PORT=3001
```

Dùng cùng một origin khi đăng nhập và thanh toán, chẳng hạn `http://localhost:3001`. Khi thử qua thiết bị khác hoặc ứng dụng điện thoại, dùng URL HTTPS mà thiết bị có thể truy cập cho frontend và backend.

## 4. Return URL và callback/IPN

| Cổng | Trang React quay về | Webhook máy chủ |
|---|---|---|
| VNPay | `/payment/vnpay_return` | `GET /api/payments/vnpay/ipn` |
| ZaloPay | `/payment/zalopay_return` | `POST /api/payments/zalopay/callback` |

Return URL dùng origin đã được CORS cho phép. Đăng ký URL này với cổng nếu merchant yêu cầu. Dùng tên miền HTTPS công khai của backend cho IPN và callback. Đăng ký VNPay IPN tại merchant portal, sau đó ghi URL đã đăng ký vào `VNP_IPN_URL`. Với ZaloPay, điền `ZALOPAY_CALLBACK_URL=https://<backend-domain>/api/payments/zalopay/callback` hoặc cấu hình callback mặc định tại merchant portal. Nếu dùng tunnel, cập nhật URL đăng ký khi tunnel đổi.

Khi người mua quay về trước khi IPN hoặc callback tới, backend có thể truy vấn VNPay qua `querydr` và ZaloPay qua `/v2/query`. IPN và callback công khai giúp cập nhật đơn hàng kể cả khi khách đóng tab hoặc mất kết nối.

## 5. Khởi chạy và kiểm tra

Chạy từ thư mục gốc với Node.js 20.9 trở lên.

```bash
npm --prefix backend ci
npm --prefix frontend ci --legacy-peer-deps
npm --prefix backend run db:status
# Chỉ khi còn migration chưa áp dụng và đã sao lưu database:
npm --prefix backend run db:migrate
npm start
```

Bỏ qua bước cài dependencies nếu dự án đã cài. Kiểm tra `http://localhost:6969/api/health` và `http://localhost:6969/api/payment-methods`. Sau khi nhập khóa và khởi động lại backend, API phương thức thanh toán cần báo `vnpay: true`, `zalopay: true`. Kiểm tra thêm một giao dịch sandbox trên mỗi cổng để xác nhận cổng chấp nhận cấu hình merchant.

- Đăng nhập khách hàng, thêm hàng còn tồn vào giỏ, chọn địa chỉ và vận chuyển, tạo phiên thanh toán VNPay. Chọn NCB nếu merchant sandbox hỗ trợ. Dùng dữ liệu thử theo cổng cung cấp. Sau khi thanh toán, kiểm tra trang thành công, đơn hàng mới và số tiền. Mở lại return URL để kiểm tra không tạo đơn trùng.
- Thử ZaloPay bằng phương thức sandbox được app merchant hỗ trợ. Nếu đang chờ xác nhận, bấm **Thử xác nhận lại** hoặc kiểm tra trang đối soát trước khi tạo giao dịch khác.
- Kiểm tra trường hợp hủy thanh toán, sai chữ ký, sai số tiền, hết phiên và COD. Trạng thái chưa xác nhận không được hiển thị là thanh toán thành công.

## 6. Thay đổi kỹ thuật

- VNPay ký các tham số đã sắp xếp và mã hóa bằng HMAC SHA512. Backend gửi tổng tiền nhân 100 và thời gian GMT+7. Phiên mới dùng mã tham chiếu gồm 32 ký tự hex ánh xạ về UUID của `PaymentSession`. Truy vấn và hoàn tiền dùng mã gốc của từng phiên. Return URL nhận `vnp_TxnRef` từ cổng.
- ZaloPay ký bằng HMAC SHA256 và dùng ngày GMT+7 trong `app_trans_id`. Tạo và truy vấn giao dịch dùng dữ liệu URL-encoded. Hoàn tiền dùng JSON. Backend xác thực callback bằng Key2 và ký truy vấn bằng Key1. Khách đã đăng nhập có thể khôi phục phiên của mình từ `apptransid` khi quay về ở một tab khác.
- Backend đối chiếu số tiền và mã giao dịch trước khi tạo đơn. Cập nhật phiên và tạo đơn trong cùng transaction để xử lý callback lặp.

## 7. Kiểm thử

```bash
cd backend
node --test test/payment-config.test.cjs test/payment-gateway.test.cjs test/zalopay-gateway.test.cjs
npm test
cd ../frontend
npm test -- --watchAll=false --runInBand PaymentResult
npm run build
```

Các bài kiểm thử mô phỏng phản hồi cổng thanh toán để kiểm tra xác nhận giao dịch, dữ liệu sai và chống tạo đơn trùng. Test tích hợp chạy với `NODE_ENV=test`, `RUN_DB_TESTS=true` và một database MySQL thử nghiệm riêng đã migrate. Xem [cấu hình database kiểm thử](README.md) trong README.

[Tài liệu thanh toán VNPay](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html) · [Tạo giao dịch ZaloPay](https://docs.zalopay.vn/docs/specs/order-create/) · [Callback ZaloPay](https://docs.zalopay.vn/docs/specs/callback-api/)
