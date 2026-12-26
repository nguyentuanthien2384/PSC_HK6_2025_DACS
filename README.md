![Logo Eiser Shop](frontend/public/resources/img/logo.png)

# DACS E-commerce

Ứng dụng bán lẻ thời trang và phụ kiện cho một cửa hàng. Khách mua sắm trên **Eiser Shop**, nhân viên và quản trị viên vận hành đơn hàng tại **DACS**, còn shipper nội bộ có khu vực giao hàng riêng.

[**Trải nghiệm UI/UX**](#trải-nghiệm-uiux) · [**Chạy trên máy**](#chạy-trên-máy) · [**Dùng thử với dữ liệu mẫu**](#dùng-thử-với-dữ-liệu-mẫu) · [**Tích hợp và triển khai**](#tích-hợp-và-triển-khai) · [**Kiểm thử**](#kiểm-thử)

## Trải nghiệm UI/UX

### Cửa hàng

![Danh mục Eiser Shop trên màn hình hẹp với ô tìm kiếm, bộ sắp xếp và thẻ sản phẩm](docs/screenshots/storefront-catalog.jpg)

- **Khám phá sản phẩm** · Trang chủ `/` giới thiệu bộ sưu tập và bài viết. Tại `/shop`, khách có thể tìm kiếm, lọc và sắp xếp sản phẩm. Trang `/detail-product/:id` hiển thị bộ ảnh, giá và tồn kho theo màu, kích thước.
- **Mua hàng** · Từ `/shopcart`, khách kiểm tra số lượng, chọn địa chỉ, phương thức giao hàng và áp dụng voucher ở bước thanh toán. Hệ thống hiển thị tổng tiền trước khi đặt đơn và báo lý do nếu số lượng hoặc voucher không hợp lệ.
- **Sau khi đặt hàng** · Khách xem lịch sử trạng thái trong tài khoản, nhận thông báo, chat hỗ trợ, hủy đơn COD đủ điều kiện hoặc yêu cầu trả cả đơn trong thời hạn. Đơn đã giao mở quyền đánh giá sản phẩm đã mua và shipper phù hợp.
- **Tự phục vụ** · `/login` hỗ trợ đăng nhập và đăng ký. Tài khoản lưu địa chỉ mặc định và voucher, còn `/about` hướng dẫn mua hàng, giao nhận và trả hàng.

### Vận hành cửa hàng

![Dashboard nhân viên DACS với bộ lọc kỳ báo cáo, chỉ số vận hành và bảng thông báo](docs/screenshots/staff-dashboard.jpg)

- **Nhân viên · `R4`** · Tại `/system/home`, theo dõi hàng đợi xử lý, tìm đơn, xác nhận hoặc phân công giao, xử lý trả hàng, đối soát thanh toán và hỗ trợ khách. Có màn hình kiểm kê, quản lý phiếu nhập, nhà cung cấp và báo cáo tồn kho.
- **Quản trị viên · `R1`** · Dùng chung khu vực vận hành và có thêm quyền quản lý tài khoản, phân quyền, sản phẩm và biến thể, danh mục, thương hiệu, voucher, banner, bài viết và cấu hình phí giao hàng. Xem báo cáo doanh thu, lợi nhuận ước tính và nhật ký thao tác.
- **Shipper · `R3`** · Tại `/shipper`, xem điểm đến và COD dự kiến trước khi nhận đơn. Sau khi nhận, shipper có thể gọi khách, mở chỉ đường, xác nhận giao kèm ảnh hoặc báo giao thất bại. Mục **Đơn của tôi** cho phép lọc đơn cần giao lại hoặc đưa về kho. Tổng COD chỉ tính đơn tiền mặt đang giao. Lịch sử phân biệt đơn giao thành công và đơn đã được kho tiếp nhận.
- **Khách hàng · `R2`** · Sử dụng luồng mua hàng và trang tài khoản riêng. Hệ thống kiểm tra vai trò ở giao diện và API, đồng thời xác định chủ sở hữu của giỏ hàng, đơn, địa chỉ và cuộc trò chuyện.

<details>
<summary>Xem giao diện báo cáo tồn kho</summary>

![Báo cáo tồn kho theo biến thể và kích thước với tồn sau đơn hàng, hàng giữ thanh toán, số có thể bán và phân trang](docs/screenshots/staff-stock-report.jpg)

</details>

### Thiết kế tương tác

- **Màn hình nhỏ** · Menu cửa hàng và bộ lọc danh mục thu gọn. Khu vực quản trị có menu di động và vùng cuộn riêng cho bảng rộng.
- **Phản hồi thao tác** · Danh mục và các bảng nghiệp vụ có trạng thái đang tải, trống hoặc lỗi. Biểu mẫu nhắc người dùng sửa dữ liệu thiếu và khóa nút gửi khi yêu cầu đang xử lý.
- **Điều hướng** · Bộ lọc đơn hàng được lưu trong URL. Bảng thông báo mở ngay từ header, hiển thị số chưa đọc và hỗ trợ đóng bằng phím Escape. Các tab thông tin sản phẩm dùng được bằng bàn phím.
- **Tải nội dung** · Các trang được chia gói JavaScript và tải theo nhu cầu. Ảnh WebP có bộ nhớ đệm, thẻ sản phẩm giữ chỗ cho ảnh, và banner tôn trọng thiết lập giảm chuyển động của hệ điều hành.

*Ảnh minh họa chụp từ ứng dụng với dữ liệu thử nghiệm.*

## Chạy trên máy

**Cần có** Node.js **22.x**, npm và MySQL **8**. Chạy các lệnh dưới đây từ thư mục gốc của dự án trong PowerShell.

### 1. Cài thư viện

```powershell
npm --prefix backend ci
npm --prefix frontend ci --legacy-peer-deps
```

### 2. Cấu hình ứng dụng

Nếu chưa có tệp `.env`, sao chép cấu hình mẫu.

```powershell
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (-not (Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
```

- **Backend** · Điền `DB_HOST`, `DB_PORT`, `DB_DATABASE_NAME`, `DB_USERNAME` và `DB_PASSWORD`. Đặt `JWT_SECRET` ít nhất 32 ký tự. Khóa ngẫu nhiên có thể tạo bằng lệnh bên dưới. [Cấu hình backend](backend/.env.example)
- **Frontend** · Với cấu hình mẫu, dùng `REACT_APP_BACKEND_URL=http://localhost:6969` và `PORT=3001`. Đặt `URL_REACT=http://localhost:3001` và `CORS_ORIGINS` chứa origin frontend trong backend. Khi đổi sang `127.0.0.1`, dùng origin tương ứng cho CORS và URL trả về. [Cấu hình frontend](frontend/.env.example)
- **Cấu hình cục bộ** · Backend ưu tiên `backend/.env.local` trước `backend/.env`. Khởi động lại khi đổi cấu hình. Giữ mật khẩu, khóa JWT và khóa dịch vụ ngoài Git.

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Chuẩn bị cơ sở dữ liệu

Tạo database trước bằng tài khoản MySQL có quyền quản lý schema. Dùng đúng tên đã điền trong `DB_DATABASE_NAME`. Ví dụ chạy trong MySQL với tên mặc định của dự án.

```sql
CREATE DATABASE IF NOT EXISTS dacs_ecommerce CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

```powershell
npm run db:migrate
npm run db:check
```

Với database đã có dữ liệu, sao lưu và kiểm tra migration bằng `npm --prefix backend run db:status`. Nếu schema được nhập thủ công, đối chiếu bảng hiện có với lịch sử `SequelizeMeta` trước khi áp dụng migration. Migration email duy nhất cần xử lý email trùng trước khi chạy tiếp.

Để khởi tạo cửa hàng với tài khoản riêng, đặt `SEED_ADMIN_EMAIL` và `SEED_ADMIN_PASSWORD` rồi chạy `npm --prefix backend run db:seed`. Seeder tạo tài khoản quản trị và các mã hệ thống. Tạo cấu hình giao hàng, danh mục, sản phẩm và phiếu nhập trong khu vực quản trị để bắt đầu bán. Có thể dùng bộ dữ liệu mẫu bên dưới để thử nhanh.

### 4. Khởi động

```powershell
npm start
```

- **Cửa hàng** · [localhost:3001](http://localhost:3001)
- **Đăng nhập** · [localhost:3001/login](http://localhost:3001/login)
- **Kiểm tra API và MySQL** · [localhost:6969/api/health](http://localhost:6969/api/health)

`npm start` chạy cả React và Express. Có thể chạy riêng bằng `npm --prefix backend run dev` và `npm --prefix frontend start` trong hai terminal. Với bản build, dừng phiên phát triển rồi chạy `npm run build` và `npm run preview`. Preview phục vụ frontend đã build và khởi động backend local.

## Dùng thử với dữ liệu mẫu

Sau khi migration, nạp dữ liệu mẫu và kiểm tra liên kết dữ liệu.

```powershell
npm run db:seed:demo
npm run db:verify:demo
```

**Mật khẩu mặc định của tài khoản demo** · `Demo@123456`. Có thể đặt `SEED_DEMO_PASSWORD` trước lần nạp đầu tiên.

- **Khách hàng** · `customer01@demo.dacs.test` · Mở giỏ có sẵn, chọn địa chỉ và thử đặt đơn COD.
- **Nhân viên** · `staff1@demo.dacs.test` · Vào trang tổng quan, lọc đơn chờ xác nhận và mở báo cáo tồn kho.
- **Shipper** · `shipper1@demo.dacs.test` · Xem đơn chờ nhận và các đơn đang giao.
- **Quản trị viên** · `admin@demo.dacs.test` · Xem các mục sản phẩm, tài khoản, nhật ký và báo cáo.

Bộ mẫu gồm sản phẩm có biến thể, giỏ hàng, voucher, đơn hàng, đánh giá, chat và nội dung cửa hàng. Để thử dashboard với lịch sử theo ngày, thông báo, giao thất bại và trả hàng, nạp thêm bộ hoạt động. Lệnh này tự nạp demo cơ bản nếu chưa có.

```powershell
npm run db:seed:activity
npm run db:verify:activity
```

Seeder demo chạy trên môi trường phát triển, dùng transaction và có đánh dấu lần nạp để chạy lại an toàn. Giao dịch mẫu dùng dữ liệu mô phỏng. Các email `demo.dacs.test` dùng cho đăng nhập thử trên máy.

## Công nghệ và cấu trúc

- **Frontend** · React, React Router, Redux, Sass và Bootstrap. Biểu đồ dùng Chart.js, báo cáo hỗ trợ xuất Excel.
- **Backend** · Express, Sequelize và MySQL. API dùng JWT để xác thực. Socket.IO hỗ trợ chat và thông báo thời gian thực.
- **Đặt hàng và tồn kho** · Backend chốt giá, voucher và phí giao tại thời điểm đặt đơn. Checkout kiểm tra và khóa tồn theo biến thể trong transaction. Phiên thanh toán online giữ hàng có thời hạn và được đối chiếu trước khi tạo đơn.
- **Đơn hàng và báo cáo** · Trạng thái, sự kiện xử lý và khoản hoàn được lưu để theo dõi. Báo cáo doanh thu dùng giá đã chốt và khoản hoàn đã xác nhận. Lợi nhuận là số ước tính theo giá vốn.

```text
.
├── frontend/
│   ├── public/           Ảnh, logo và tài nguyên công khai
│   └── src/              Giao diện, định tuyến và trạng thái ứng dụng
├── backend/
│   ├── src/              API, nghiệp vụ, model, migration và seeder
│   ├── scripts/          Kiểm tra MySQL, dữ liệu mẫu và nhập catalog
│   └── test/             Kiểm thử logic, HTTP và tích hợp
├── api/                  Điểm vào Express trên Vercel
├── scripts/              Lệnh chạy, build và preview
└── docs/screenshots/     Ảnh giao diện dùng trong README
```

## Tích hợp và triển khai

- **Thanh toán** · COD chạy với cấu hình local cơ bản. VNPay và ZaloPay cần thông tin merchant. Đăng ký IPN hoặc callback HTTPS để thử quy trình xác nhận tiền và đối soát từ cổng. [Hướng dẫn thanh toán sandbox](PAYMENT_SETUP.md)
- **Vận chuyển** · Có thể dùng shipper cửa hàng. Tạo vận đơn, đồng bộ trạng thái và nhận webhook GHN/GHTK cần cấu hình tài khoản hãng. [Biến môi trường vận chuyển](backend/.env.example)
- **Email** · Xác thực địa chỉ và đặt lại mật khẩu cần SMTP. Đặt `URL_REACT` về đúng địa chỉ cửa hàng để email dẫn đến đúng trang. [Biến môi trường email](backend/.env.example)
- **Vercel** · Frontend và API có thể dùng chung tên miền, với MySQL kết nối riêng. Khách hàng và quản trị gửi tin qua HTTP, trang chat tự cập nhật mỗi 5 giây khi đang mở. [Hướng dẫn triển khai Vercel](DEPLOY_VERCEL.md)
- **Catalog có nguồn** · Có quy trình kiểm tra và nhập thêm sản phẩm tham khảo, kèm ảnh và nguồn đối chiếu. [Hướng dẫn nhập catalog](backend/scripts/catalog/README.md)

## Kiểm thử

```powershell
npm test
npm run build
```

`npm test` chạy bộ kiểm thử Node.js ở backend và Jest ở frontend. Bảng tổng hợp số test case theo module, bộ test case sản phẩm và đồ thị thống kê nhiều ngày nằm trong [tài liệu kiểm thử](docs/KIEM_THU.md). Chạy `npm run test:count` để cập nhật số liệu. Kiểm thử MySQL là tùy chọn. Dùng terminal riêng và một database đã tạo dành cho kiểm thử, có tên chứa `test` hoặc `integration`.

<details>
<summary>Chạy kiểm thử tích hợp MySQL</summary>

```powershell
$env:NODE_ENV='test'
$env:RUN_DB_TESTS='true'
$env:TEST_DB_HOST='127.0.0.1'
$env:TEST_DB_PORT='3306'
$env:TEST_DB_DATABASE_NAME='dacs_ecommerce_test'
$env:TEST_DB_USERNAME='test_user'
$env:TEST_DB_PASSWORD='your_test_password'

npm --prefix backend run db:migrate
npm --prefix backend run test:integration
```

Bộ tích hợp kiểm tra các tình huống như checkout đồng thời, phân quyền, vận chuyển, trả hàng và đối soát. Phản hồi cổng thanh toán và hãng vận chuyển được kiểm soát trong kiểm thử. Dùng hướng dẫn sandbox để thử với tài khoản nhà cung cấp.

</details>

Khi backend đã chạy, `npm --prefix backend run benchmark:catalog` đo payload catalog, ảnh và phản hồi cache trong môi trường đang thử.
