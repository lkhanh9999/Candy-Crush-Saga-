# Hướng dẫn Sync GitHub & Build file `.ipa` cho iPhone 11 Pro Max (iOS 16)

Dự án **Kẹo Ngọt Saga** đã được cấu hình sẵn **Capacitor iOS** (`capacitor.config.ts`), ảnh biểu tượng 1024×1024 không viền (`ios-assets/AppIcon-1024x1024.png`) và quy trình **GitHub Actions** (`.github/workflows/build-ipa.yml`) hỗ trợ cả **chiều đứng (Portrait)** và **chiều ngang (Landscape)** với vùng an toàn tai thỏ iPhone 11 Pro Max.

## Bước 1: Sync dự án lên GitHub
1. Bấm nút **GitHub** hiển thị ngay trong khung trò chuyện để kết nối và đẩy toàn bộ mã nguồn lên repository GitHub của bạn.
2. Khi mã được đẩy lên nhánh `main` (hoặc `master`), workflow **Build iOS IPA (iPhone 11 Pro Max / iOS 16)** sẽ tự động chạy trên máy macOS 15 ARM64 (`macos-15`).

## Bước 2: Tải file `.ipa`
1. Mở repository trên GitHub → chọn tab **Actions**.
2. Chọn lần chạy **Build iOS IPA (iPhone 11 Pro Max / iOS 16)** mới nhất (hoặc bấm **Run workflow** để chạy thủ công).
3. Sau khi build hoàn tất, kéo xuống mục **Artifacts** và tải về **`KeoNgotSaga-iOS16-IPA`**.
4. Giải nén sẽ nhận được file **`KeoNgotSaga-unsigned-iOS16.ipa`**.

## Bước 3: Cài đặt lên iPhone 11 Pro Max (iOS 16)
Chọn một trong các công cụ sau để ký bằng Apple ID cá nhân và cài đặt:
- **Sideloadly** (Windows / macOS): Kéo thả `KeoNgotSaga-unsigned-iOS16.ipa`, nhập Apple ID, bấm **Start**.
- **AltStore / SideStore**: Mở ứng dụng trên iPhone → chọn dấu `+` → chọn file `.ipa`.
- **TrollStore** (nếu iOS 16 đang ở phiên bản hỗ trợ): Mở file `.ipa` trực tiếp bằng TrollStore để cài vĩnh viễn.

Sau khi cài bằng Apple ID miễn phí, vào **Cài đặt → Cài đặt chung → Quản lý VPN & Thiết bị** để **Tin cậy (Trust)** ứng dụng và bật **Chế độ nhà phát triển (Developer Mode)** nếu iOS 16 yêu cầu.

## Tuỳ chọn: Build `.ipa` đã ký sẵn (Apple Developer)
Nếu bạn có tài khoản Apple Developer trả phí, thêm các **Secrets** sau trong GitHub Repository → *Settings → Secrets and variables → Actions*:
- `BUILD_CERTIFICATE_BASE64`: file chứng chỉ `.p12` đã mã hoá base64
- `P12_PASSWORD`: mật khẩu file `.p12`
- `BUILD_PROVISION_PROFILE_BASE64`: file `.mobileprovision` đã mã hoá base64
- `KEYCHAIN_PASSWORD`: mật khẩu tạm cho keychain

Workflow sẽ tự động nhận diện và xuất ra **`KeoNgotSaga-signed-iOS16.ipa`**.
