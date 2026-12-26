# Kiểm thử DACS E-commerce

Tài liệu này tổng hợp số lượng test case (TC) tự động của dự án, bộ TC cho **sản phẩm** và bộ TC cho **đồ thị thống kê nhiều ngày**.

## 1. Cách chạy và cập nhật số liệu

```powershell
npm test                 # backend (node:test) + frontend (Jest)
npm run test:count       # in lại bảng tổng hợp số TC ở mục 2
```

`npm run test:count` đọc mọi file `backend/test/*.test.cjs`, `frontend/src/**/*.test.js` và `scripts/*.test.cjs`, rồi đếm các khai báo `test(...)` / `it(...)`. Mỗi bộ MySQL có một TC rỗng `{ skip: true }` dùng làm chỗ giữ khi không bật `RUN_DB_TESTS`. Các TC này không được tính. Một vài TC sinh ra trong vòng lặp được tính là 1. Chạy lại lệnh sau mỗi lần thêm test để bảng luôn đúng.

## 2. Tổng hợp số lượng TC (cập nhật 26/12/2026)

| Module | Backend | Frontend | Tổng TC | Số file |
|---|---:|---:|---:|---:|
| Thống kê & báo cáo | 23 | 17 | 40 | 6 |
| Sản phẩm & danh mục | 67 | 85 | 152 | 30 |
| Thanh toán & voucher | 54 | 25 | 79 | 9 |
| Đơn hàng, giao hàng & trả hàng | 65 | 48 | 113 | 15 |
| Giỏ hàng | 2 | 7 | 9 | 3 |
| Kho, nhập hàng & nhà cung cấp | 10 | 17 | 27 | 7 |
| Tài khoản, phân quyền & địa chỉ | 39 | 40 | 79 | 13 |
| Thông báo & chat | 3 | 13 | 16 | 3 |
| Hạ tầng & tiện ích | 53 | 45 | 98 | 19 |
| **Tổng** | **316** | **297** | **613** | **105** |

| Loại kiểm thử | Công cụ | Số TC |
|---|---|---:|
| Đơn vị / HTTP backend | `node:test`, DB giả lập | 260 |
| Tích hợp MySQL (tùy chọn) | `node:test` + MySQL thật | 56 |
| Giao diện frontend | Jest + React Testing Library | 297 |

Các TC đã thêm trong các lần cập nhật gần đây:

| File | TC mới | Nội dung |
|---|---:|---|
| `frontend/src/component/Product/InfoDetailProduct.test.js` | 1 | Phiên bản chỉ có ảnh minh họa và chất liệu hiển thị giá “Liên hệ”, không cho thêm vào giỏ hàng |
| `backend/test/statistics.test.cjs` | 6 | Đồ thị doanh thu theo khoảng ngày |
| `backend/test/admin-catalog.test.cjs` | 4 | Xóa sản phẩm |
| `frontend/src/container/System/Home.test.js` | 4 | Biểu đồ nhiều ngày trên trang thống kê |
| `frontend/src/container/System/Product/ManageProduct.test.js` | 2 | Nút xóa sản phẩm |
| `backend/test/admin-integrity.test.cjs` | 8 | Chặn xóa/đổi mã dữ liệu đang dùng, quy tắc giá biến thể, sửa sản phẩm không bị treo |
| `frontend/src/utils/adminActions.test.js` | 5 | Hỏi xác nhận khi xóa, hiện lý do lỗi từ server |
| `frontend/src/container/System/Receipt/ManageReceipt.test.js` | 1 | Xóa phiếu nhập |
| `backend/test/admin-content.test.cjs` | 5 | Ẩn/hiện banner và bài viết, nhật ký thao tác, xóa bình luận đúng loại |
| `frontend/src/component/Blog/CommentBlog.test.js` | 3 | Hiển thị phản hồi, nhân viên trả lời và xóa bình luận |
| `frontend/src/component/Notifications/NotificationsBell.test.js` | 2 | Nhận thông báo tức thời qua socket |
| `backend/test/storefront-cache.test.cjs` | 5 | Cache CDN cho ảnh và dữ liệu công khai, migration index |
| `backend/test/product-reviews.test.cjs` | 1 | Tải đánh giá với số truy vấn cố định |
| `frontend/src/services/catalogRequest.test.js`, `frontend/src/axios.test.js` | 2 | Request công khai không gửi token |

Module "Hạ tầng & tiện ích" tăng vì `admin-integrity.test.cjs`, `admin-content.test.cjs` và `adminActions.test.js` kiểm tra nhiều module cùng lúc.

Bảng chi tiết theo từng file: chạy `npm run test:count`.

## 3. Test case cho sản phẩm

Cột **Tự động** ghi file test đang bao phủ TC. Với TC "Thủ công", người kiểm thử làm theo bước trên giao diện bằng tài khoản `admin@demo.dacs.test` sau khi chạy `npm run db:seed:demo`.

### 3.1 Thêm và sửa sản phẩm

| ID | Tình huống | Dữ liệu / bước | Kết quả mong đợi | Tự động |
|---|---|---|---|---|
| SP-01 | Thêm sản phẩm hợp lệ | Nhập tên, danh mục, thương hiệu, ảnh, tên biến thể, size, giá gốc 300000, giá bán 250000 | Tạo sản phẩm "Đang bán" kèm 1 biến thể, 1 ảnh, 1 size | Thủ công |
| SP-02 | Thiếu trường bắt buộc | Bỏ trống lần lượt tên, danh mục, thương hiệu, ảnh, tên biến thể, size | Báo "Vui lòng nhập đầy đủ thông tin sản phẩm.", không tạo dữ liệu | Thủ công |
| SP-03 | Giá không hợp lệ | Giá âm, rỗng, số thập phân, chữ | Báo "Giá sản phẩm hoặc phí vận chuyển không hợp lệ." | Thủ công |
| SP-04 | Giá bán lớn hơn giá gốc | Giá gốc 200000, giá bán 250000 | Báo "Giá bán không được vượt quá giá gốc." | Thủ công |
| SP-05 | Biên: giá bán bằng giá gốc | Giá gốc = giá bán = 200000 | Tạo thành công | Thủ công |
| SP-06 | Sửa sản phẩm | Đổi tên, danh mục, thương hiệu | Lưu và hiển thị thông tin mới | `admin-integrity.test.cjs` |
| SP-07 | Sửa sai dữ liệu | Tên trống, danh mục không tồn tại, id sản phẩm không có | Báo lỗi rõ ràng ngay (trước đây yêu cầu bị treo khi id không có); dữ liệu cũ giữ nguyên | `admin-integrity.test.cjs` |

### 3.2 Danh sách sản phẩm trong trang quản trị

| ID | Tình huống | Dữ liệu / bước | Kết quả mong đợi | Tự động |
|---|---|---|---|---|
| SP-08 | Tìm theo tên có ký tự đặc biệt | Từ khóa `50%_discount` | Tìm đúng chuỗi, `%` và `_` không thành ký tự đại diện | `admin-catalog.test.cjs` |
| SP-09 | Lọc ngày tạo | Từ 12/10 đến 13/10; thử 31/02 và từ > đến | Lấy cả hai ngày đầu cuối theo giờ VN; ngày sai bị từ chối | `admin-catalog.test.cjs` |
| SP-10 | Phân trang | `pageSize` 51, `page` không phải số | Bị từ chối trước khi truy vấn DB | `admin-catalog.test.cjs` |
| SP-11 | Đổi bộ lọc nhanh / lỗi mạng | Đổi bộ lọc khi yêu cầu cũ chưa xong; ngắt mạng | Kết quả cũ không đè kết quả mới; có nút "Thử lại" | `ManageProduct.test.js` |
| SP-12 | Xuất Excel | Xuất theo bộ lọc; tên bắt đầu bằng `=`, `+`, `-`, `@`; hơn 5.000 sản phẩm | File đúng bộ lọc; ô không thành công thức; quá 5.000 bị chặn | `ManageProduct.test.js` |

### 3.3 Ẩn / hiện sản phẩm

| ID | Tình huống | Dữ liệu / bước | Kết quả mong đợi | Tự động |
|---|---|---|---|---|
| SP-13 | Ẩn một sản phẩm | Bấm "Ẩn sản phẩm", lý do "Tạm ngừng bán" | Trạng thái "Đã ẩn", nhật ký có "Ẩn sản phẩm" | `admin-catalog.test.cjs`, `ManageProduct.test.js` |
| SP-14 | Lý do không hợp lệ | Rỗng, 2 ký tự, 501 ký tự | Nút xác nhận bị khóa hoặc API báo lỗi | `admin-catalog.test.cjs`, `ManageProduct.test.js` |
| SP-15 | Ẩn hàng loạt có lỗi một phần | Chọn sản phẩm đang bán, đã ẩn và không tồn tại | Báo riêng số đã đổi, bỏ qua, thất bại và tên từng sản phẩm lỗi | `admin-catalog.test.cjs`, `ManageProduct.test.js` |
| SP-16 | Lỗi khi ghi nhật ký | Nhật ký không ghi được | Trạng thái sản phẩm được hoàn tác | `admin-catalog.test.cjs` |
| SP-17 | Sản phẩm đã ẩn ở cửa hàng | Ẩn rồi mở `/shop`, trang chủ, gợi ý | Không hiển thị ở bất kỳ danh sách công khai nào | `home-catalog.test.cjs`, `catalog-performance.test.cjs` |

### 3.4 Xóa sản phẩm (mới)

Admin chỉ xóa hẳn được sản phẩm **chưa phát sinh giao dịch**. Sản phẩm đã có phiếu nhập, đơn hàng, giỏ hàng, lịch sử kiểm kê hoặc phiên thanh toán đang chờ thì không xóa được, để báo cáo doanh thu và tồn kho không bị sai. Trường hợp này hệ thống nêu lý do và gợi ý dùng "Ẩn sản phẩm".

| ID | Tình huống | Dữ liệu / bước | Kết quả mong đợi | Tự động |
|---|---|---|---|---|
| SP-18 | Xóa sản phẩm chưa có lịch sử | Tạo sản phẩm mới (SP-01), bấm "Xóa", nhập lý do "Tạo nhầm" | Xóa sản phẩm cùng biến thể, size, ảnh, bình luận; nhật ký có "Xóa sản phẩm"; danh sách tải lại | `admin-catalog.test.cjs`, `ManageProduct.test.js` |
| SP-19 | Sản phẩm đã nhập kho | Sản phẩm có phiếu nhập | Không xóa; báo "Không thể xóa sản phẩm vì đã có N phiếu nhập… Hãy dùng "Ẩn sản phẩm"…" | `admin-catalog.test.cjs`, `ManageProduct.test.js` |
| SP-20 | Sản phẩm có đơn, giỏ, kiểm kê, thanh toán chờ | Lần lượt từng loại lịch sử | Không xóa; thông báo nêu đúng loại và số lượng | `admin-catalog.test.cjs` |
| SP-21 | Sản phẩm đã bị xóa ở tab khác | Xóa lại id cũ | Báo "Sản phẩm không còn tồn tại." | `admin-catalog.test.cjs` |
| SP-22 | Lỗi khi ghi nhật ký xóa | Nhật ký không ghi được | Toàn bộ thao tác hoàn tác, không mất dữ liệu | `admin-catalog.test.cjs` |
| SP-23 | Thiếu lý do / id sai | Lý do rỗng; id `abc`, `-1` | Bị từ chối trước khi truy vấn DB | `admin-catalog.test.cjs` |

### 3.5 Biến thể, kích thước và ảnh

| ID | Tình huống | Dữ liệu / bước | Kết quả mong đợi | Tự động |
|---|---|---|---|---|
| SP-24 | Xóa biến thể/size đã có lịch sử | Biến thể có tồn kho hoặc đơn | Không xóa; thông báo hiện **lý do từ server** thay cho thông báo chung | `integration.test.cjs` (MySQL) + Thủ công |
| SP-25 | Xóa ảnh / size / biến thể | Bấm "Xóa", chọn Hủy rồi chọn OK | Hủy thì không gọi API; OK thì xóa và tải lại danh sách | Thủ công |
| SP-26 | Danh sách biến thể, ảnh | Phân trang; id không hợp lệ | Chỉ tải trang đang xem; id sai không truy vấn | `product-detail-list.test.cjs`, `ManageProductImage.test.js` |
| SP-41 | Giá biến thể | Thêm/sửa loại sản phẩm với giá bán > giá gốc, giá âm | Bị từ chối giống khi thêm sản phẩm | `admin-integrity.test.cjs` |
| SP-42 | Kích thước trùng | Thêm size M cho loại đã có size M; size không tồn tại | Báo "Loại sản phẩm đã có kích thước này." / kích thước không hợp lệ | `admin-integrity.test.cjs` |
| SP-43 | Đổi size đã bán | Đổi size M thành L khi size M đã có phiếu nhập | Không cho đổi; vẫn sửa được cân nặng, kích thước đo | `admin-integrity.test.cjs` |
| SP-44 | Xóa ảnh cuối cùng | Loại sản phẩm chỉ còn 1 ảnh | Không cho xóa, yêu cầu thêm ảnh khác trước | `admin-integrity.test.cjs` |
| SP-27 | Ảnh sản phẩm | Ảnh WebP thu nhỏ, ảnh đã sửa, đường dẫn lạ | Có cache và ETag; ảnh sửa có URL mới; URL ngoài bị từ chối | `product-media.test.cjs` |

### 3.6 Cửa hàng, chi tiết sản phẩm và tồn kho

| ID | Tình huống | Dữ liệu / bước | Kết quả mong đợi | Tự động |
|---|---|---|---|---|
| SP-28 | Tìm, lọc, sắp xếp | Đổi từ khóa, danh mục, thương hiệu, sắp xếp ở trang 2 | Về trang 1; giữ các bộ lọc còn lại; yêu cầu cũ bị hủy | `MainShop.test.js` |
| SP-29 | Bộ lọc danh mục/thương hiệu | Có mã không còn sản phẩm đang bán | Chỉ hiện mã đang dùng | `catalog-filters.test.cjs` |
| SP-30 | Sắp xếp theo giá | Nhiều trang sản phẩm | Sắp xếp toàn bộ trước khi phân trang | `catalog-performance.test.cjs` |
| SP-31 | Biến thể hết hàng | Mở sản phẩm có biến thể đầu hết hàng | Tự chọn biến thể còn hàng; hết hàng thì khóa nút mua | `InfoDetailProduct.test.js` |
| SP-32 | Đổi size / biến thể | Chọn size khác | Số lượng về 1, giới hạn theo tồn của size mới | `InfoDetailProduct.test.js` |
| SP-33 | Khách chưa đăng nhập thêm vào giỏ | Bấm "Thêm vào giỏ" | Yêu cầu đăng nhập, không gửi API | `InfoDetailProduct.test.js` |
| SP-34 | Dữ liệu gửi khi thêm giỏ | Thêm hợp lệ | Chỉ gửi id size và số lượng, không gửi giá | `InfoDetailProduct.test.js` |
| SP-35 | Lượt xem | Mở trang chi tiết | Lượt xem tăng 1 lần | `product-detail-list.test.cjs` |
| SP-36 | Mô tả sản phẩm an toàn | Mô tả có `<script>`, `onclick`, link `javascript:` | Bị loại bỏ; giữ ảnh, tiêu đề, link HTTPS | `productDescription.test.js` |
| SP-37 | Tồn kho có thể bán | Nhập 10, bán 3, đơn hủy 4, giữ thanh toán 2 | Tồn thực 7, có thể bán 5 | `statistics.test.cjs`, `catalog-stock.test.cjs` |

### 3.7 Đánh giá và phân quyền

| ID | Tình huống | Dữ liệu / bước | Kết quả mong đợi | Tự động |
|---|---|---|---|---|
| SP-38 | Quyền đánh giá | Khách chưa mua; khách đã nhận đúng size | Chỉ người đã nhận hàng được đánh giá, mỗi người 1 lần | `product-reviews.test.cjs`, `ReviewProduct.test.js` |
| SP-39 | Dữ liệu đánh giá | 0 sao, 6 sao, 3.5 sao, nội dung toàn khoảng trắng | Bị từ chối, không ghi DB | `product-reviews.test.cjs`, `ReviewProduct.test.js` |
| SP-40 | Phân quyền quản lý sản phẩm | Nhân viên R4, shipper R3, khách R2 gọi API danh sách / ẩn / xóa | HTTP 403; giao diện báo "Trang dành cho chủ cửa hàng" | `admin-catalog.test.cjs`, `admin-accounts.integration.test.cjs` |

**Tổng: 44 TC sản phẩm.** 37 TC có test tự động và 7 TC kiểm thủ công: SP-01 đến SP-05, SP-24 (một phần) và SP-25.

## 4. Test case đồ thị thống kê nhiều ngày

Trang **Thống kê** (`/system/home`) có thêm biểu đồ **Doanh thu theo khoảng ngày**. Người dùng chọn từ ngày đến ngày, tối đa 366 ngày. Mỗi ngày có một cột doanh thu và một đường số đơn giao thành công. Ngày không có đơn hiện 0. API là `GET /api/get-statistic-by-range?fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD` và chỉ admin (R1) được gọi.

| ID | Tình huống | Dữ liệu | Kết quả mong đợi | Tự động |
|---|---|---|---|---|
| TK-01 | Mặc định | Mở trang | Hiện 30 ngày gần nhất | `Home.test.js` |
| TK-02 | Một ngày | 05/10/2026 → 05/10/2026 | 1 cột | `statistics.test.cjs` |
| TK-03 | Qua tháng và qua năm | 30/12/2026 → 02/01/2027 | 4 cột, nhãn có năm; đơn 23:59 ngày 31/12 và 00:00 ngày 01/01 nằm đúng ngày | `statistics.test.cjs`, `Home.test.js` |
| TK-04 | Nhiều đơn cùng ngày | 2 đơn ngày 31/12 | Cộng dồn doanh thu, số đơn = 2 | `statistics.test.cjs` |
| TK-05 | Năm nhuận | 27/02/2028 → 10/03/2028 | Có ngày 29/02; ngày trống = 0 | `statistics.test.cjs` |
| TK-06 | Cả năm nhuận (biên trên) | 01/01/2028 → 31/12/2028 | 366 cột | `statistics.test.cjs`, `Home.test.js` |
| TK-07 | Quá 366 ngày | 01/01/2025 → 02/01/2026 | Báo "Khoảng thống kê tối đa 366 ngày.", không gọi API | `statistics.test.cjs`, `Home.test.js` |
| TK-08 | Từ ngày > đến ngày | 05/10 → 01/10 | Báo lỗi, xóa biểu đồ cũ | `statistics.test.cjs`, `Home.test.js` |
| TK-09 | Ngày sai / thiếu | 30/02, định dạng `2026/10/01`, bỏ trống | Báo ngày không hợp lệ | `statistics.test.cjs`, `Home.test.js` |
| TK-10 | Hoàn tiền | Đơn 500000 hoàn 200000 | Ngày đó ghi 300000 | `statistics.test.cjs` |
| TK-11 | Máy chủ khác múi giờ | Server chạy UTC-10 | Vẫn chia ngày theo giờ VN (UTC+7) | `statistics.test.cjs` |
| TK-12 | Khớp biểu đồ theo tháng | Tháng 10/2026, mỗi ngày 1 đơn | Biểu đồ khoảng ngày = biểu đồ ngày trong tháng | `statistics.test.cjs` |

**Kiểm thử thủ công với dữ liệu nhiều ngày:** chạy `npm run db:seed:activity`. Lệnh này tạo 1.200 đơn đã giao trong 365 ngày tính đến lúc nạp. Ngày nào cũng có ít nhất 1 đơn, và các tháng gần đây có nhiều đơn hơn. Đăng nhập `admin@demo.dacs.test`, mở **Thống kê** và thử lần lượt: 30 ngày gần nhất, một khoảng qua hai tháng, cả năm trước (365 hoặc 366 ngày), rồi một khoảng 367 ngày. Đối chiếu tổng doanh thu của một tháng với biểu đồ "doanh thu theo từng ngày trong tháng" và trang **Doanh thu** cho cùng tháng.

## 5. Test case toàn vẹn dữ liệu khi xóa (trang quản trị)

Các trang quản trị cũ trước đây xóa ngay khi bấm, không hỏi lại, và chỉ báo "thất bại" chung chung. Nay mọi nút **Xóa** đều hỏi xác nhận và hiện lý do thật từ server. Backend chặn xóa dữ liệu đang được nơi khác dùng.

| ID | Tình huống | Dữ liệu / bước | Kết quả mong đợi | Tự động |
|---|---|---|---|---|
| DL-01 | Xóa danh mục / thương hiệu / kích thước / chủ đề đang dùng | Danh mục "Áo" có 3 sản phẩm | Không xóa; báo "…vì đang dùng cho 3 sản phẩm." | `admin-integrity.test.cjs`, `adminActions.test.js` |
| DL-02 | Đổi mã danh mục đang dùng | Đổi mã `AO` thành `AO_MOI` | Không cho đổi mã; vẫn sửa được tên hiển thị | `admin-integrity.test.cjs` |
| DL-03 | Sửa / xóa mã hệ thống | Mã vai trò `R1`, trạng thái đơn | Không cho sửa hoặc xóa | `admin-integrity.test.cjs` |
| DL-04 | Xóa phương thức vận chuyển đã dùng | Có đơn hàng hoặc phiên thanh toán đang chờ dùng nó | Không xóa; nêu số đơn / phiên | `admin-integrity.test.cjs` |
| DL-05 | Xóa nhà cung cấp đã nhập hàng | Nhà cung cấp có phiếu nhập | Không xóa; nêu số phiếu nhập | `admin-integrity.test.cjs` |
| DL-06 | Xóa bài viết | Bài viết có bình luận | Xóa bài viết cùng bình luận của nó | `admin-integrity.test.cjs` |
| DL-07 | Xóa phiếu nhập | Hàng của phiếu đã bán hoặc kiểm kê | Không xóa; hiện lý do từ server. Phiếu chưa dùng thì xóa và tải lại danh sách | `ManageReceipt.test.js` |
| DL-08 | Hủy xác nhận xóa | Bấm Xóa rồi chọn Hủy | Không gọi API | `adminActions.test.js`, `ManageReceipt.test.js` |
| DL-09 | Lưu form khi server từ chối | Tên trống, mã trùng, lỗi quyền 403 | Hiện đúng thông báo của server; nút Lưu bị khóa trong lúc gửi | `adminActions.test.js` + Thủ công |

## 6. Test case nội dung, bình luận, nhật ký và thông báo

| ID | Tình huống | Dữ liệu / bước | Kết quả mong đợi | Tự động |
|---|---|---|---|---|
| ND-01 | Ẩn banner / bài viết | Bấm "Ẩn", xác nhận | Trạng thái "Đã ẩn"; không còn trên cửa hàng; nhật ký ghi "Ẩn banner" | `admin-content.test.cjs` + Thủ công |
| ND-02 | Hiện lại | Bấm "Hiện" với mục đã ẩn | Hiển thị lại trên cửa hàng; nhật ký ghi "Hiện lại" | `admin-content.test.cjs` |
| ND-03 | Danh sách quản trị | Lọc "Đã ẩn", tìm theo tên | Thấy cả mục đã ẩn, lọc và tìm đúng | `admin-content.test.cjs` |
| ND-04 | Phân quyền nội dung | Nhân viên R4 gọi API ẩn/hiện | HTTP 403 | `admin-content.test.cjs` |
| BL-01 | Xem phản hồi bình luận | Bài viết có bình luận được trả lời | Khách thấy cả bình luận và phản hồi | `CommentBlog.test.js` |
| BL-02 | Nhân viên trả lời bình luận | Đăng nhập R1/R4, bấm "Trả lời" | Gửi một lần, khung trả lời đóng, danh sách tải lại | `CommentBlog.test.js` |
| BL-03 | Xóa bình luận / phản hồi | Bấm "Xóa", xác nhận | Xóa bình luận kèm phản hồi; khách không thấy nút | `CommentBlog.test.js`, `admin-content.test.cjs` |
| BL-04 | Xóa nhầm loại | Gọi API xóa bình luận bài viết với id của đánh giá sản phẩm | Bị từ chối, dữ liệu giữ nguyên | `admin-content.test.cjs` |
| NK-01 | Nhật ký thao tác | Thêm/sửa/xóa voucher, banner, bài viết, nhà cung cấp, phiếu nhập, danh mục | Mỗi thao tác thành công có một dòng trong trang Nhật ký, lọc được theo đối tượng | `admin-content.test.cjs` + Thủ công |
| NK-02 | Thao tác thất bại | Lưu bị server từ chối | Không ghi nhật ký | `admin-content.test.cjs` |
| TB-01 | Thông báo tức thời | Nhân viên đổi trạng thái đơn khi khách đang mở trang | Chuông của khách cập nhật ngay, không chờ 30 giây | `NotificationsBell.test.js` + Thủ công |
| TB-02 | Môi trường không có socket (Vercel) | Chạy trên Vercel | Không mở kết nối socket, vẫn cập nhật định kỳ 30 giây | `NotificationsBell.test.js` |

## 7. Test case hiệu năng tải trang

| ID | Tình huống | Dữ liệu / bước | Kết quả mong đợi | Tự động |
|---|---|---|---|---|
| HN-01 | Ảnh sản phẩm được CDN giữ | Mở trang cửa hàng hai lần trên production với hai phiên mới | Lần hai ảnh trả `x-vercel-cache: HIT` và có `max-age=31536000` | `storefront-cache.test.cjs` + `benchmark:catalog` |
| HN-02 | Danh sách / chi tiết được CDN giữ | Gọi `/api/get-all-product-user`, `/api/get-detail-product-by-id` khi chưa đăng nhập | `Cache-Control` có `s-maxage=60, stale-while-revalidate=300` | `storefront-cache.test.cjs` |
| HN-03 | Khách đã đăng nhập dùng chung cache | Đăng nhập khách hàng, mở cửa hàng | Request danh sách không có header Authorization | `catalogRequest.test.js`, `axios.test.js` |
| HN-04 | Nhân viên luôn thấy dữ liệu mới | Đăng nhập R1/R4, mở chi tiết sản phẩm đã ẩn | Request có token, phản hồi `private, no-store` | `storefront-cache.test.cjs` |
| HN-05 | Index cơ sở dữ liệu | Chạy migration hai lần | Lần hai không tạo index trùng; mọi bảng và cột đều tồn tại | `storefront-cache.test.cjs` |
| HN-06 | Đánh giá sản phẩm | Sản phẩm có nhiều đánh giá và phản hồi | Luôn 3 truy vấn: đánh giá gốc, phản hồi, tác giả | `product-reviews.test.cjs` |
| HN-07 | Gói JavaScript chính | Mở trang chủ khi chưa đăng nhập | Không tải `socket.io-client` | `NotificationsBell.test.js` + Thủ công (tab Network) |
| HN-08 | Tải trước dữ liệu | Mở trực tiếp `/` và `/shop` trên Vercel | Mỗi danh sách chỉ tải một lần, kể cả khi bộ lọc mặc định để trống | `catalogRequest.test.js` + Thủ công (tab Network) |
| HN-09 | Ảnh trước và sau build | Xem ảnh hiện có rồi đổi ảnh trong môi trường thử | Ảnh tĩnh bỏ qua DB, ảnh mới trả WebP qua API và ảnh thiếu không được lưu đệm | `product-media.test.cjs` |
| HN-10 | Mở lại trang | Rời trang trong khi tải mã giao diện rồi quay lại | Hiển thị ngay khi mã đã sẵn sàng và dùng dữ liệu của lần truy cập mới | `lazyPage.test.js` |
