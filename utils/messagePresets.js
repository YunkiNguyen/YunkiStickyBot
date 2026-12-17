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
      "🎁 **Chúc tất cả tín đồ:**\n" +
      "✦ Một mùa **Giáng Sinh an lành, ấm áp** bên gia đình, người thương và bạn bè.\n" +
      "✦ Có những ngày cuối năm **thật nhiều niềm vui, tiếng cười** và thật trọn vẹn.\n" +
      "✦ Gác lại mọi bộn bề, mệt mỏi của năm cũ để nạp đầy năng lượng tích cực.\n" +
      "✦ Mọi dự định còn dang dở trong **tháng 12/2026** đều hoàn thành suôn sẻ, rực rỡ!\n" +
      "---\n" +
      "💖 Cảm ơn các tín đồ đã luôn đồng hành, gắn bó và tạo nên thật nhiều khoảnh khắc tuyệt vời cùng nhau suốt năm 2026 vừa qua. Chúc cả server mình một tháng cuối năm thật hạnh phúc và đáng nhớ! ⛄🔔",
    footer: "-# 🎅 Merry Christmas & Happy December 2026 ✨"
  },

  "noi-quy": {
    id: "noi-quy",
    name: "📜 Nội Quy Cộng Đồng",
    color: "#FFFFFF",
    imagePosition: "middle",
    divider: true,
    title: "### 📜 NỘI QUY SERVER CỘNG ĐỒNG",
    content:
      "• Tôn trọng tất cả thành viên, không toxic, phân biệt hay gây war.\n" +
      "• Không spam tin nhắn, ping bừa bãi hoặc quảng cáo link lạ.\n" +
      "• Sử dụng đúng kênh theo chủ đề và tuân thủ Discord Terms of Service.\n" +
      "---\n" +
      "💬 Nếu gặp sự cố, hãy liên hệ đội ngũ **Staff** để được hỗ trợ kịp thời!",
    footer: "-# ✨ Chúc bạn có khoảng thời gian vui vẻ tại server!",
    select: {
      placeholder: "Xem chi tiết từng mục...",
      options: [
        {
          label: "Quy định Chat & Voice",
          value: "chat-voice",
          description: "Lưu ý khi nhắn tin và vào kênh thoại",
          emoji: "💬",
          responseTitle: "### 💬 QUY ĐỊNH CHAT & VOICE",
          responseBody:
            "✦ Không spam chữ, emoji hoặc soundboard gây ồn ào.\n" +
            "✦ Không chia sẻ nội dung NSFW/nhạy cảm ngoài kênh cho phép."
        },
        {
          label: "Báo cáo vi phạm",
          value: "report",
          description: "Cách liên hệ Staff khi có vấn đề",
          emoji: "🛡️",
          responseTitle: "### 🛡️ BÁO CÁO VI PHẠM",
          responseBody:
            "✦ Chụp lại bằng chứng (ảnh/tin nhắn) và nhắn cho Moderator đang online."
        }
      ]
    }
  },

  "tuyen-staff": {
    id: "tuyen-staff",
    name: "📢 Tuyển Staff Cộng Đồng",
    color: "#5865F2",
    imagePosition: "bottom",
    divider: false,
    title: "### 🛡️ TUYỂN STAFF CỘNG ĐỒNG",
    content:
      "> 💼 **Nhiệm vụ chính:**\n" +
      "✦ Hỗ trợ giải đáp thắc mắc cho thành viên mới\n" +
      "✦ Giữ gìn không khí vui vẻ, nhắc nhở khi có vi phạm nội quy\n" +
      "✦ Phối hợp tổ chức sự kiện & giveaway cho server\n\n" +
      "> 🎁 **Quyền lợi:**\n" +
      "✦ Role riêng nổi bật trong cộng đồng\n" +
      "✦ Đồng hành cùng team quản trị xây dựng server\n" +
      "---\n" +
      "Bọn mình ưu tiên các bạn hoạt động tích cực, hòa đồng và có trách nhiệm nhé!",
    footer: ""
  },

  "su-kien": {
    id: "su-kien",
    name: "🎉 Thông Báo Sự Kiện / Giveaway",
    color: "#38BDF8",
    imagePosition: "top",
    divider: false,
    title: "# 🎉 SỰ KIỆN CỘNG ĐỒNG",
    content:
      "🎈 Server sắp tổ chức sự kiện giao lưu dành cho toàn bộ thành viên!\n\n" +
      "✦ **Thời gian:** [Điền thời gian]\n" +
      "✦ **Địa điểm:** <#ID_KÊNH>\n" +
      "✦ **Phần quà:** [Điền phần thưởng]\n\n" +
      "✨ Hẹn gặp mọi người đông đủ nhé!",
    footer: ""
  }
};

export function getMessagePreset(id) {
  if (!id || !Object.hasOwn(MESSAGE_PRESETS, id)) return null;
  return structuredClone(MESSAGE_PRESETS[id]);
}
