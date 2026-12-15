export const MESSAGE_PRESETS = {
  "christmas-2026": {
    id: "christmas-2026",
    name: "🎄 Chúc Mừng Giáng Sinh & Cuối Năm 2026",
    color: "#ED4245",
    imagePosition: "top",
    divider: true,
    title: "## 🎄 CHÚC MỪNG GIÁNG SINH & CHÀO THÁNG CUỐI NĂM 2026 ✨",
    content:
      "> ❄️ Vậy là chỉ còn vài ngày nữa thôi, chúng ta sẽ cùng nhau khép lại hành trình **năm 2026** đầy kỷ niệm!\n\n" +
      "🎁 **Chúc tất cả mọi người:**\n" +
      "✦ Một mùa **Giáng Sinh an lành, ấm áp** bên gia đình, người thương và bạn bè.\n" +
      "✦ Có những ngày cuối năm **thật nhiều niềm vui, tiếng cười** và thật trọn vẹn.\n" +
      "✦ Gác lại mọi bộn bề, mệt mỏi của năm cũ để nạp đầy năng lượng tích cực.\n" +
      "✦ Mọi dự định còn dang dở trong **tháng 12/2026** đều hoàn thành suôn sẻ, rực rỡ!\n" +
      "---\n" +
      "💖 Cảm ơn mọi người đã luôn đồng hành, gắn bó và tạo nên thật nhiều khoảnh khắc tuyệt vời cùng nhau suốt năm 2026 vừa qua. Chúc cả nhà mình một tháng cuối năm thật hạnh phúc và đáng nhớ nhé! ⛄🔔",
    footer: "-# 🎅 Merry Christmas & Happy December 2026 ✨"
  },

  "bang-gia": {
    id: "bang-gia",
    name: "🛒 Bảng Giá Store (Mẫu ảnh 1)",
    color: "#FFFFFF",
    imagePosition: "middle",
    divider: true,
    title: "### 🛒 BẢNG GIÁ STORE",
    content:
      "• Bấm vào **NÚT BÊN DƯỚI** để chọn sản phẩm và xem giá để tham khảo/mua hàng\n" +
      "• Lưu ý **ĐỌC KĨ** kênh quy định & hoàn tiền để hiểu thêm về chính sách, tránh bị hiểu nhầm đôi bên\n" +
      "• Sau khi xem xong bạn hãy tạo ticket để mua hàng nhee",
    footer: "Link Discord / Website của bạn",
    select: {
      placeholder: "Chọn gì chọn nhanh đi ><",
      options: [
        {
          label: "Sản phẩm mẫu 1",
          value: "mau-1",
          description: "Xem chi tiết & bảng giá mục 1",
          emoji: "💎",
          responseTitle: "### 💎 SẢN PHẨM MẪU 1",
          responseBody: "• Gói 1 tháng: ...\n• Bảo hành đầy đủ.\n• Tạo ticket để đặt hàng!"
        }
      ]
    }
  },

  "tuyen-nhan-vien": {
    id: "tuyen-nhan-vien",
    name: "📢 Tuyển Nhân Viên (Mẫu ảnh 2)",
    color: "#5865F2",
    imagePosition: "bottom",
    divider: false,
    title: "### 🐱 TUYỂN NHÂN VIÊN CHO STORE",
    content:
      "> 💼 **Vị trí & việc làm:**\n" +
      "✦ Lên đơn hàng, rep ticket\n" +
      "✦ Hướng dẫn cho các bạn mới\n" +
      "✦ Kiểm tra & xác nhận bill, thông báo tiến độ & bảo hành.\n\n" +
      "> 🎁 **Quyền lợi:**\n" +
      "✦ Có thưởng nếu làm tốt trong tháng\n" +
      "✦ Lương thưởng thay đổi theo mùa và tổng đơn hàng\n" +
      "---\n" +
      "# [BẤM VÀO ĐÂY ĐỂ ĐĂNG KÝ](https://discord.com)\n" +
      "Bọn mình xét duyệt rất chặt khâu tuyển nhân sự nên nếu chưa được nhận thì đừng buồn nhé!",
    footer: ""
  },

  "uu-dai-moi": {
    id: "uu-dai-moi",
    name: "🎁 Ưu Đãi Mua Hàng Lần Đầu (Mẫu ảnh 3)",
    color: "#38BDF8",
    imagePosition: "top",
    divider: false,
    title: "# ƯU ĐÃI MUA HÀNG LẦN ĐẦU 🎁",
    content:
      "🎈 Trời ơi... Bạn chưa mua hàng ở shop lần nào ư? Thế thì đây chính là cơ hội tuyệt vời để bạn sắm cho mình đơn hàng đầu tiên với giá siêu ưu đãi dành cho khách hàng mới đó nha.\n\n" +
      "✨ Chương trình Khách hàng mới giúp bạn dễ dàng tiếp cận sản phẩm và trải nghiệm dịch vụ hơn.",
    footer: ""
  }
};

export function getMessagePreset(id) {
  if (!id || !Object.hasOwn(MESSAGE_PRESETS, id)) return null;
  return structuredClone(MESSAGE_PRESETS[id]);
}
