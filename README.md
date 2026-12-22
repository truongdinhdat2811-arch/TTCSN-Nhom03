# TechGear - HỆ THỐNG THƯƠNG MẠI ĐIỆN TỬ BÁN LẺ MÁY TÍNH & LINH KIỆN CÔNG NGHỆ (FULL-STACK)

> **Dự án Bài tập lớn / Đồ án học phần Phát triển Ứng dụng Web**  
> **Kiến trúc Full-Stack:** Frontend Pure HTML5, CSS3 Responsive & Vanilla JavaScript (ES6+) kết nối Backend Node.js (Express REST API) và Cơ sở dữ liệu quan hệ MySQL / MariaDB.  
> **Xác thực & Bảo mật:** JWT qua HttpOnly Cookie, Băm mật khẩu Bcrypt, Chống tấn công CSRF / Rate limiting, Phân quyền chặt chẽ trên từng API endpoint, Transaction phân tầng với row-level lock (`SELECT ... FOR UPDATE`), Tích hợp chữ ký số HMAC-SHA512 cổng thanh toán VNPAY Sandbox.

---

## 1. TỔNG QUAN KIẾN TRÚC HỆ THỐNG

Dự án **TechGear** được nâng cấp toàn diện từ prototype LocalStorage thành ứng dụng Full-Stack chuẩn production-ready, tách biệt rõ ràng 2 thư mục **`frontend/`** và **`backend/`** theo kiến trúc 3 tầng độc lập:

```mermaid
flowchart TD
    subgraph Frontend["Client-Side (frontend/)"]
        UI["Pure HTML5 + CSS3 (Be Vietnam Pro)"]
        JS["Vanilla JS Modules (App, Products, Cart, Orders, Admin, Chatbot)"]
        API_CLIENT["frontend/js/api.js (Fetch API Client)"]
        UI --> JS --> API_CLIENT
    end

    subgraph Backend["Server-Side (backend/ - Node.js & Express)"]
        SERVER["Express App (Port 5000 mặc định / 3000 tùy .env)"]
        ROUTERS["Routers (/api/auth, /api/products, /api/orders, /api/payments, /api/admin, /api/chat)"]
        MIDDLEWARE["Middlewares (Auth JWT, Roles, RateLimiter, Helmet, CORS, ErrorHandler)"]
        CONTROLLER["Controllers (Business Logic & Transactions)"]
        VNPAY["VNPAY Service (HMAC-SHA512 Engine)"]
        
        API_CLIENT <==>|HTTP/REST Cookie & JSON| SERVER
        SERVER --> MIDDLEWARE --> ROUTERS --> CONTROLLER
        CONTROLLER <--> VNPAY
    end

    subgraph Database["Relational Database (MySQL / MariaDB)"]
        POOL["mysql2 Connection Pool"]
        TABLES[("10 Bảng quan hệ:
        roles, users, categories, products,
        orders, order_items, payments, inventory_transactions,
        password_resets, password_reset_tokens")]
        
        CONTROLLER <==>|Parameterized SQL & Transactions| POOL <==> TABLES
    end
```

---

## 2. SƠ ĐỒ THỰC THỂ QUAN HỆ CƠ SỞ DỮ LIỆU (DATABASE ERD)

Hệ thống được thiết kế theo chuẩn cơ sở dữ liệu quan hệ (3NF) với 10 bảng chính:

```mermaid
erDiagram
    roles ||--o{ users : "has"
    users ||--o{ orders : "places"
    users ||--o{ password_resets : "recovers_via_otp"
    users ||--o{ password_reset_tokens : "recovers_via_link"
    categories ||--o{ products : "classifies"
    orders ||--|{ order_items : "contains"
    products ||--o{ order_items : "included_in"
    orders ||--o{ payments : "paid_by"
    orders ||--o{ inventory_transactions : "audited_by"
    products ||--o{ inventory_transactions : "stock_history"

    roles {
        int id PK
        string name "admin | customer"
        string description
    }

    users {
        int id PK
        int role_id FK
        string username UK
        string email UK
        string password_hash
        string full_name
        string phone
        string address
        string status "active | locked"
        datetime created_at
    }

    categories {
        string id PK
        string name
        string icon
        string description
    }

    products {
        int id PK
        string sku UK
        string name
        string brand
        string category_id FK
        decimal price
        decimal original_price
        int discount_percent
        int stock
        string image
        string fallback_image
        text description
        json specs_json
        decimal rating
        int review_count
        boolean is_featured
        boolean is_bestseller
        boolean is_new
        datetime created_at
    }

    orders {
        int id PK
        string order_code UK "ORD-XXXX"
        int user_id FK "nullable for guest"
        string customer_name
        string customer_phone
        string customer_email
        text shipping_address
        text order_note
        string payment_method "COD | VNPAY"
        string payment_status "pending | paid | failed"
        string order_status "cho_xac_nhan | dang_giao | da_giao | da_huy"
        decimal subtotal
        decimal shipping_fee
        decimal total
        string transaction_no
        string guest_lookup_token "Unguessable 48-char hex"
        datetime delivered_at
        datetime created_at
    }

    order_items {
        int id PK
        int order_id FK
        int product_id FK
        string product_sku
        string product_name
        decimal product_price "Snapshotted price"
        int quantity
        decimal subtotal
        string image
    }

    payments {
        int id PK
        int order_id FK
        string payment_method "COD | VNPAY"
        decimal amount
        string transaction_no
        string bank_code
        string response_code
        string status "pending | success | failed"
        datetime created_at
    }

    inventory_transactions {
        int id PK
        int product_id FK
        int order_id FK
        string type "INITIAL_STOCK | SALE_DEDUCT | CANCEL_RESTOCK | ADMIN_ADJUST"
        int quantity
        int balance_after
        string note
        datetime created_at
    }

    password_resets {
        int id PK
        int user_id FK
        string otp_hash
        datetime expires_at
        int attempts
        datetime used_at
        datetime created_at
    }

    password_reset_tokens {
        int id PK
        int user_id FK
        string token_hash UK "SHA-256"
        datetime expires_at
        datetime used_at
        datetime created_at
    }
```

---

## 3. CÔNG NGHỆ SỬ DỤNG

### Backend & Database
- **Runtime:** Node.js (phiên bản LTS v18+ hoặc v20+).
- **Web Framework:** Express 4.x.
- **Database:** MySQL 8.x hoặc MariaDB 10.x.
- **Database Driver:** `mysql2/promise` (hỗ trợ Connection Pool, Prepared Statements tham số hóa chống SQL Injection).
- **Bảo mật & Xác thực:**
  - `bcryptjs`: Thuật toán băm mật khẩu 10 salt rounds an toàn, không bao giờ lộ mật khẩu thô.
  - `jsonwebtoken` (JWT): Tạo và kiểm tra chữ ký token xác thực phiên người dùng.
  - `cookie-parser`: Quản lý HttpOnly session cookies an toàn trước XSS.
  - `helmet`: Tự động áp dụng các HTTP Security Headers tiêu chuẩn.
  - `express-rate-limit`: Giới hạn tần suất request (chống brute-force đăng nhập / spam order).
  - `cors`: Cấu hình nguồn gốc truy cập nghiêm ngặt.
- **Thanh toán trực tuyến:**
  - `crypto`: Mã hóa chuẩn **HMAC-SHA512** sinh URL thanh toán và xác minh chữ ký VNPAY Sandbox.
- **Email & Khôi phục mật khẩu:**
  - `nodemailer`: Gửi email đặt lại mật khẩu theo 2 luồng (liên kết dùng 1 lần hash `SHA-256` và mã OTP 6 số); tự động fallback in ra console ở môi trường dev khi chưa cấu hình SMTP.
- **Báo cáo & Biểu đồ:**
  - `exceljs`: Xuất báo cáo doanh thu chi tiết định dạng Excel (`.xlsx`).
  - `Chart.js`: Vẽ biểu đồ thống kê doanh thu theo ngày / tháng / năm trong trang quản trị.
- **AI Chatbot tư vấn:**
  - Tích hợp trợ lý tư vấn cấu hình & gợi ý sản phẩm tiếng Việt (NLU nhận diện ngân sách, danh mục, hãng, câu hỏi giá/tồn kho ngay trên danh mục DB thực tế; hỗ trợ mở rộng kết nối Gemini API tùy chọn).

### Frontend
- **HTML5:** Semantic HTML (`header`, `main`, `nav`, `section`, `article`, `footer`).
- **CSS3:** Biến CSS Variables, Layout Flexbox và CSS Grid, 100% Responsive trên Mobile/Tablet/Desktop.
- **Pure JavaScript (ES6+):** Mô hình module, Fetch API client kết nối trực tiếp REST backend, xử lý bất đồng bộ `async/await`.
- **LocalStorage:** Giỏ hàng draft và token tra cứu đơn khách vãng lai vẫn được lưu phía client. Các cache cũ `webbanmt_users_cache`, `webbanmt_orders_cache` và `webbanmt_current_user` chỉ dùng để sao lưu/đối chiếu dữ liệu lịch sử; dữ liệu đơn hàng và tài khoản mới phải được Backend xác nhận.

---

## 4. TÀI KHOẢN TRUY CẬP DÙNG THỬ (DEMO ACCOUNTS)

Hệ thống đã nạp sẵn dữ liệu mẫu trong migration & seed:

| Vai trò | Email / Username | Mật khẩu mặc định | Quyền hạn & Chức năng kiểm thử |
| :--- | :--- | :--- | :--- |
| **Quản Trị Viên (Admin)** | `admin` | `admin123` | Toàn quyền truy cập Dashboard `/admin`: Thêm/Sửa/Xóa sản phẩm, duyệt đổi trạng thái đơn, khóa tài khoản khách, xem doanh thu thực tế, xuất báo cáo CSV. |
| **Khách Hàng 1** | `khachhang@gmail.com` *(hoặc `user1`)* | `123456` | Khách hàng đã có sẵn các đơn hàng đã giao và đang giao. |
| **Khách Hàng 2** | `tranbinh@gmail.com` *(hoặc `tranbinh`)* | `123456` | Có đơn hàng đang ở trạng thái `cho_xac_nhan` để kiểm tra chức năng **Hủy đơn & Hoàn kho**. |

> **Lưu ý bảo mật:** Các mật khẩu trên chỉ phục vụ demo nội bộ bài tập lớn. Khi triển khai lên môi trường Internet công khai, bắt buộc phải thay đổi các giá trị bí mật trong file `.env`.

---

## 5. HƯỚNG DẪN CÀI ĐẶT VÀ KHỞI CHẠY

### 5.1. Yêu cầu môi trường
- Đã cài đặt **Node.js** (v18 trở lên). Kiểm tra bằng lệnh: `node -v`
- Đã cài đặt **MySQL** hoặc **XAMPP / MariaDB** (đang chạy cổng 3306).

### 5.2. Cài đặt thư viện & Cấu hình biến môi trường
1. Cài đặt dependencies cho backend (chỉ cần chạy lần đầu hoặc khi cập nhật `package.json`):
   ```powershell
   npm.cmd --prefix backend install
   ```
   *(Trên macOS/Linux hoặc PowerShell đã mở ExecutionPolicy có thể dùng `npm --prefix backend install`)*
2. Sao chép file `backend/.env.example` thành `backend/.env`:
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```
   *(Hoặc trên macOS/Linux/Git Bash: `cp backend/.env.example backend/.env`)*
3. Chỉnh sửa thông số kết nối Database trong file `backend/.env` nếu cần:
   ```env
   PORT=5000
   NODE_ENV=development
   APP_URL=http://localhost:5000

   # Database MySQL
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=webbanmt_db

   # JWT Secret Key
   JWT_SECRET=replace_with_a_long_random_secret_before_deployment
   JWT_EXPIRES_IN=7d

   # VNPAY Sandbox Configuration
   VNP_TMN_CODE=your_sandbox_terminal_code
   VNP_HASH_SECRET=your_sandbox_hash_secret
   VNP_URL=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
   VNP_RETURN_URL=http://localhost:5000/payment/result.html
   ```

### 5.3. Khởi tạo Cơ sở dữ liệu (Migration & Seed)
Chạy lệnh khởi tạo schema **10 bảng** và nạp **111 sản phẩm mẫu** (kèm 111 ảnh sản phẩm tại `frontend/assets/images/products/`), người dùng mẫu và đơn hàng kiểm thử:
```bash
npm run db:init
```
*(Hoặc chạy lần lượt: `npm run migrate` rồi `npm run seed`)*

> [!TIP]
> **Dành cho Windows PowerShell:** Nếu bạn gặp thông báo lỗi: `File ... npm.ps1 cannot be loaded because running scripts is disabled on this system`, hãy dùng một trong 2 cách sau:
> 1. Thêm đuôi `.cmd` vào lệnh: `npm.cmd run db:init`, `npm.cmd test`, `npm.cmd start`
> 2. Hoặc mở quyền chạy script trong PowerShell (chạy 1 lần duy nhất):
>    ```powershell
>    Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
>    ```

### 5.4. Chạy ứng dụng
Khởi động máy chủ backend (đồng thời tự phục vụ luôn toàn bộ thư mục `frontend/`):
```bash
npm start
```
*(Trên PowerShell nếu bị chặn script, dùng: `npm.cmd start` hoặc `node backend/server/server.js`)*

Truy cập ứng dụng tại trình duyệt theo giá trị `PORT` trong `backend/.env`: **`http://localhost:<PORT>`** (mặc định **`http://localhost:5000`** theo `backend/.env.example`, hoặc **`http://localhost:3000`** nếu cấu hình `PORT=3000`).

### 5.5. Chạy bằng Docker Compose (Tùy chọn)
Nếu máy bạn đã cài sẵn Docker Desktop:
```bash
docker-compose up -d --build
```
Hệ thống sẽ tự khởi tạo MySQL container (`techgear_mysql`) và Node.js container (`techgear_app`), ánh xạ cổng `5000:3000`. Sau khi container sẵn sàng, mở trình duyệt tại **`http://localhost:5000`**. Các giá trị mặc định trong Compose chỉ dùng cho phát triển cục bộ; hãy thay chúng trước khi triển khai.

---

### 5.6. Khôi phục dữ liệu cũ trong trình duyệt

Các bản trước có thể còn dữ liệu trong `webbanmt_users_cache`, `webbanmt_orders_cache`, `webbanmt_current_user`, `webbanmt_token`, `webbanmt_guest_tokens` và `webbanmt_cart_v2`. Hãy mở đúng trình duyệt, profile và origin đã dùng trước đây, đăng nhập Admin, rồi chọn **Xuất dữ liệu cũ JSON** ở trang Quản lý đơn hàng hoặc Quản lý người dùng để tải bản sao an toàn. Chức năng chỉ đọc các cache tài khoản/đơn hàng; giỏ hàng, JWT và guest lookup token không nằm trong tệp xuất.

Tệp chỉ chứa hồ sơ và đơn hàng cần đối chiếu; mật khẩu, JWT và guest lookup token không được xuất. Tại cùng trình duyệt/origin, nút **Đồng bộ lên máy chủ** nhập các hồ sơ/đơn cũ. Hồ sơ trùng email và đơn trùng mã được bỏ qua; tài khoản mới nhập sẽ khóa để Admin đặt mật khẩu; đơn lịch sử không trừ tồn kho. Bản cục bộ được giữ nguyên sau khi đồng bộ để có thể tải lại bản sao hoặc thử lại an toàn.

Hãy mở đúng trình duyệt, profile và origin trước khi xóa dữ liệu trang web hoặc chuyển browser profile để đảm bảo sao lưu JSON an toàn.

## 6. BỘ KIỂM THỬ TỰ ĐỘNG

Dự án dùng Node.js Native Test Runner. Bộ test tích hợp ghi dữ liệu và chỉ được chạy với một MySQL database riêng có tên chứa `test`, `testing` hoặc `verify`; `backend/tests/testHelper.js` từ chối khởi động nếu `DB_NAME` không thỏa điều kiện này. Không chạy kiểm thử ghi dữ liệu trên database chính.

Ví dụ trên PowerShell (tạo database riêng trước khi chạy migration/seed; không xóa database test cũ):

```powershell
$env:DB_NAME = 'webbanmt_test_verify'
npm.cmd run migrate
npm.cmd run seed
npm.cmd test
```

Các test bao gồm: đăng ký/đăng nhập/hồ sơ và khóa tài khoản; **quên mật khẩu (liên kết email & OTP 6 số)**; API/Admin accounts và orders; đơn đăng nhập/guest, giá, kho, rollback transaction và guest lookup; sandbox/VNPAY authorization và thanh toán; **AI Chatbot tư vấn sản phẩm**; **giảm giá hàng loạt (`bulk-discount`)**; **thống kê doanh thu & xuất Excel (`.xlsx`)**; lỗi API/database; dữ liệu local-only, export/import idempotent, không chuyển mật khẩu rõ hoặc trừ kho lịch sử; và xử lý an toàn nội dung động trong giao diện. Kết quả số lượng test ghi trong báo cáo công việc tương ứng với lần chạy thực tế, không phải số cố định trong README.

---

## 7. CÁC QUY TẮC NGHIỆP VỤ & BẢO MẬT ĐẶC THÙ

### 7.1. Chống Overselling bằng Atomic Database Transaction
Khi khách hàng đặt hàng, backend mở transaction và áp dụng khóa bản ghi:
```sql
SELECT id, sku, name, price, stock FROM products WHERE id = ? FOR UPDATE;
```
Mọi request đồng thời sẽ phải chờ hoặc bị từ chối nếu tồn kho không đủ, loại bỏ hoàn toàn khả năng bán âm kho khi có flash sale hay nhiều lượt mua cùng lúc.

### 7.2. Nguyên tắc tính doanh thu hợp lệ (Eligible Revenue)
Trong Dashboard và Báo cáo tài chính, doanh thu **chỉ được ghi nhận** khi thỏa mãn một trong hai điều kiện:
- Đơn hàng đã giao thành công (`order_status = 'da_giao'`).
- Đơn hàng thanh toán trực tuyến VNPAY thành công (`payment_method = 'VNPAY'` VÀ `payment_status = 'paid'` VÀ `order_status != 'da_huy'`).
Các đơn hàng đang chờ xác nhận (COD chưa giao) hoặc đơn đã hủy sẽ **không** được tính vào doanh thu thực tế.

### 7.3. Quy tắc Hủy đơn & Hoàn kho (Cancel & Restock)
- Khách hàng chỉ có thể hủy đơn khi đơn ở trạng thái `cho_xac_nhan`.
- Khi hủy, hệ thống kiểm tra bảng `inventory_transactions`. Nếu chưa từng hoàn kho cho đơn này, hệ thống cộng lại tồn kho cho từng sản phẩm và ghi nhận giao dịch `CANCEL_RESTOCK`. Thao tác lặp lại sẽ bị từ chối, đảm bảo không bao giờ hoàn kho trùng.

### 7.4. Bảo vệ Đơn hàng của Khách vãng lai (Guest Checkout)
Nếu khách mua hàng không đăng nhập, hệ thống tự động sinh một chuỗi khóa bí mật ngẫu nhiên 48 ký tự (`guest_lookup_token`). Khách chỉ có thể xem đơn khi có đúng token này; người khác không thể đoán mã đơn ngắn để xem lén thông tin cá nhân hoặc địa chỉ của người khác.

### 7.5. Tích hợp VNPAY Sandbox thật & Mô phỏng Test
- Chữ ký điện tử được tính bằng hàm băm bí mật `HMAC-SHA512` theo đúng chuẩn kỹ thuật của VNPAY.
- Giao diện giả lập thanh toán (`payment/processing.html`) kết nối với endpoint `/api/payments/sandbox-checkout` chỉ bật ngoài môi trường production. Server xác nhận quyền sở hữu đơn (hoặc guest lookup token hợp lệ), phương thức VNPAY và ghi trạng thái thanh toán cùng bản ghi payment trong transaction. Endpoint này mô phỏng; không thay thế callback đã ký của VNPAY.

---

## 8. DANH SÁCH REST API CHÍNH

| Phương thức | Đường dẫn API | Phân quyền | Mô tả chức năng |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Công khai | Kiểm tra trạng thái server & kết nối MySQL |
| `POST` | `/api/auth/register` | Công khai | Đăng ký tài khoản thành viên mới |
| `POST` | `/api/auth/login` | Công khai | Đăng nhập hệ thống, cấp cookie JWT |
| `POST` | `/api/auth/password-reset/request` | Công khai | Yêu cầu gửi liên kết đặt lại mật khẩu qua email |
| `POST` | `/api/auth/password-reset/verify` | Công khai | Kiểm tra tính hợp lệ của liên kết đặt lại mật khẩu |
| `POST` | `/api/auth/password-reset/confirm` | Công khai | Đặt lại mật khẩu mới bằng token dùng 1 lần |
| `POST` | `/api/auth/forgot-password` | Công khai | Yêu cầu gửi mã OTP 6 số đặt lại mật khẩu qua email |
| `POST` | `/api/auth/reset-password` | Công khai | Đặt lại mật khẩu mới bằng mã OTP 6 số |
| `POST` | `/api/auth/logout` | Đã đăng nhập | Đăng xuất, hủy cookie phiên |
| `GET` | `/api/auth/me` | Đã đăng nhập | Lấy thông tin tài khoản hiện tại |
| `PUT` | `/api/auth/profile` | Đã đăng nhập | Cập nhật họ tên, điện thoại, địa chỉ |
| `PUT` | `/api/auth/password` | Đã đăng nhập | Đổi mật khẩu cá nhân |
| `GET` | `/api/products` | Công khai | Lấy danh sách sản phẩm (tìm kiếm, lọc, phân trang) |
| `GET` | `/api/products/categories`| Công khai | Lấy danh mục sản phẩm |
| `GET` | `/api/products/:id` | Công khai | Lấy thông tin chi tiết một sản phẩm |
| `POST` | `/api/products/:id/check-stock` | Công khai | Kiểm tra tồn kho khả dụng theo số lượng |
| `POST` | `/api/chat` | Công khai | Chatbot AI tư vấn cấu hình & gợi ý sản phẩm |
| `POST` | `/api/orders` | Công khai / User | Tạo đơn hàng mới & trừ tồn kho tức thì |
| `GET` | `/api/orders` | Đã đăng nhập | Lấy lịch sử đơn hàng của chính tài khoản đó |
| `GET` | `/api/orders/:id` | Chủ đơn / Admin / Token | Xem chi tiết đơn hàng (có kiểm tra quyền) |
| `POST` | `/api/orders/:id/cancel` | Chủ đơn / Admin | Hủy đơn hàng và tự động hoàn trả tồn kho |
| `POST` | `/api/payments/create-vnpay-url` | Chủ đơn | Tạo URL thanh toán VNPAY đã ký số HMAC |
| `GET` | `/api/payments/vnpay-return` | Công khai (Callback) | Xác thực chữ ký số từ VNPAY redirect |
| `GET` | `/api/payments/vnpay-ipn` | VNPAY Server | Webhook nhận thông báo thanh toán ngầm |
| `POST` | `/api/payments/sandbox-checkout` | Demo Test | Endpoint mô phỏng giao dịch sandbox |
| `GET` | `/api/admin/metrics` | Admin | Lấy chỉ số tổng quan Dashboard |
| `GET` | `/api/admin/products` | Admin | Lấy danh sách sản phẩm quản trị |
| `POST` | `/api/admin/products` | Admin | Thêm sản phẩm mới vào hệ thống |
| `PUT` | `/api/admin/products/bulk-discount` | Admin | Áp dụng / xóa giảm giá hàng loạt |
| `PUT` | `/api/admin/products/:id` | Admin | Cập nhật sản phẩm |
| `DELETE` | `/api/admin/products/:id` | Admin | Xóa sản phẩm |
| `GET` | `/api/admin/orders` | Admin | Lấy toàn bộ đơn hàng hệ thống |
| `PUT` | `/api/admin/orders/:id/status`| Admin | Cập nhật trạng thái xử lý đơn hàng |
| `POST` | `/api/admin/orders/import-local` | Admin | Đồng bộ dữ liệu đơn hàng lịch sử cục bộ |
| `GET` | `/api/admin/users` | Admin | Danh sách người dùng hệ thống |
| `POST` | `/api/admin/users` | Admin | Thêm tài khoản người dùng mới |
| `POST` | `/api/admin/users/import-local` | Admin | Đồng bộ dữ liệu tài khoản lịch sử cục bộ |
| `PUT` | `/api/admin/users/:id` | Admin | Cập nhật thông tin tài khoản người dùng |
| `DELETE` | `/api/admin/users/:id` | Admin | Xóa tài khoản người dùng |
| `PUT` | `/api/admin/users/:id/toggle-lock` | Admin | Khóa hoặc Mở khóa tài khoản |
| `GET` | `/api/admin/reports` | Admin | Dữ liệu báo cáo tài chính & doanh số |
| `GET` | `/api/admin/reports/csv` | Admin | Xuất file báo cáo đơn hàng định dạng CSV |
| `GET` | `/api/admin/statistics/revenue` | Admin | Thống kê doanh thu theo ngày / tháng / năm |
| `GET` | `/api/admin/statistics/revenue/export` | Admin | Xuất báo cáo doanh thu định dạng Excel (`.xlsx`) |

---

## 9. THÀNH VIÊN THỰC HIỆN & BẢN QUYỀN

- **Dự án:** TechGear - Website Thương mại điện tử Bán lẻ Máy tính & Công nghệ
- **Học phần:** Bài tập lớn / Đồ án Lập trình Web Full-Stack
- **Bản quyền:** © 2026 Nhóm sinh viên Công nghệ Thông tin. Mọi quyền được bảo lưu.
