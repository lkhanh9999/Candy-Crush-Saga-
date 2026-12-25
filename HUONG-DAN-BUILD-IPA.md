# Hướng dẫn Sync GitHub & Build file `.ipa` Native Swift (iPhone 11 Pro Max / iOS 16)

Dự án **Kẹo Ngọt Saga** phiên bản iOS đã được viết lại hoàn toàn bằng **Swift Native** (**SwiftUI + SpriteKit Metal + AVAudioEngine**, nằm trong `ios-native/`) để đạt hiệu năng mượt mà và giữ máy mát mẻ tối đa trên **iPhone 11 Pro Max (iOS 16.6.1)**.

## Điểm tối ưu nhiệt & hiệu năng trên bản Swift Native
- **Metal SpriteKit + Texture Atlas dựng sẵn**: Toàn bộ 6 loại kẹo, kẹo sọc, kẹo bọc, bom màu, băng và đá đường được kết xuất 1 lần vào GPU `SKTexture`, không vẽ lại vector mỗi khung hình.
- **Tự động hạ FPS khi rảnh (Dynamic Thermal Pacing)**: Giữ 60fps khi vuốt/nổ/gợi ý và tự hạ xuống 4fps khi bàn cờ đứng yên để tiết kiệm pin và giữ mát máy.
- **AVAudioEngine bộ đệm PCM**: Nhạc nền kalimba êm dịu và hiệu ứng được tạo sẵn trong bộ nhớ, tránh hao CPU.
- **Thanh trượt âm lượng 0%–100%** cho cả Nhạc nền và Hiệu ứng ngay trên màn hình chính và trong ván chơi, hỗ trợ đầy đủ chiều đứng & chiều ngang.

## Bước 1: Sync dự án lên GitHub
1. Bấm nút **GitHub** hiển thị ngay trong khung trò chuyện để đẩy mã nguồn lên repository GitHub.
2. Workflow **Build Native Swift iOS IPA (iPhone 11 Pro Max / iOS 16)** trên `macos-15` (ARM64) sẽ tự động chạy khi push lên nhánh `main` hoặc `master`.

## Bước 2: Tải & cài đặt file `.ipa`
1. Mở GitHub → tab **Actions** → chọn lần chạy mới nhất → tải Artifact **`KeoNgotSaga-iOS16-IPA`**.
2. Giải nén để lấy file **`KeoNgotSaga-NativeSwift-iOS16.ipa`**.
3. Cài đặt trực tiếp bằng **TrollStore** (iOS 16.6.1 hỗ trợ cài trực tiếp vĩnh viễn) hoặc dùng **Sideloadly / AltStore / SideStore**.
