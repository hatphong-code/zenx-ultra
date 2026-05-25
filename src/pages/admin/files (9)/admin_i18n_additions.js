// i18n additions for Admin UI
// Add these to vi.js and en.js under the "admin" namespace

// ─── en.js ─── add inside the exported object:
export const adminEN = {
  admin: {
    title: "Admin",
    denied: "Access denied",
    deniedHint: "This area requires admin role.",
    bootstrapHint: "To bootstrap: set role: \"admin\" in users/{uid} via Firebase Console.",
    loading: "Checking permissions…",

    tabs: {
      races: "Races",
      gear: "Gear Registry",
      users: "Users",
    },

    // Users tab
    users: {
      count: "users",
      email: "User",
      role: "Role",
      displayName: "Display Name",
      action: "Action",
      makeAdmin: "Make Admin",
      removeAdmin: "Remove Admin",
    },

    // Races tab
    races: {
      events: "events",
      editions: "editions",
      newEvent: "+ Event",
      newEdition: "+ Edition",
      editEvent: "Edit",
      deleteEvent: "Delete",
      editEdition: "Edit Edition",
      deleteEdition: "Delete",
      saveEvent: "Save Event",
      saveEdition: "Save Edition",
      cancel: "Cancel",
      distances: "Distances",
      mandatoryGear: "Mandatory Gear",
      recommendedGear: "Recommended",
      bumpVersion: "↑ Bump version",
      noDistances: "No distances defined for this edition.",
      noMandatory: "No mandatory gear defined.",
      noEvents: "No events. Click + Event to add.",
      selectEvent: "Select a race event to manage editions.",
      postponed: "↷ postponed",
    },

    // Gear tab
    gear: {
      allCategories: "All",
      items: "items",
      products: "Products",
      noProducts: "No products linked",
      affiliate: "AFFILIATE",
      noLink: "no link",
      noItems: "No items in registry.",
    },
  },
};

// ─── vi.js ─── add inside the exported object:
export const adminVI = {
  admin: {
    title: "Quản trị",
    denied: "Truy cập bị từ chối",
    deniedHint: "Khu vực này yêu cầu quyền admin.",
    bootstrapHint: "Để cấp quyền: set role: \"admin\" trong users/{uid} qua Firebase Console.",
    loading: "Đang kiểm tra quyền…",

    tabs: {
      races: "Giải chạy",
      gear: "Danh mục đồ",
      users: "Người dùng",
    },

    users: {
      count: "người dùng",
      email: "Người dùng",
      role: "Quyền",
      displayName: "Tên hiển thị",
      action: "Thao tác",
      makeAdmin: "Cấp Admin",
      removeAdmin: "Thu hồi Admin",
    },

    races: {
      events: "sự kiện",
      editions: "phiên bản",
      newEvent: "+ Giải chạy",
      newEdition: "+ Phiên bản",
      editEvent: "Sửa",
      deleteEvent: "Xóa",
      editEdition: "Sửa phiên bản",
      deleteEdition: "Xóa",
      saveEvent: "Lưu giải chạy",
      saveEdition: "Lưu phiên bản",
      cancel: "Hủy",
      distances: "Cự ly",
      mandatoryGear: "Đồ bắt buộc",
      recommendedGear: "Đồ khuyến nghị",
      bumpVersion: "↑ Tăng phiên bản",
      noDistances: "Chưa có cự ly nào cho phiên bản này.",
      noMandatory: "Chưa có đồ bắt buộc.",
      noEvents: "Chưa có giải chạy. Nhấn + Giải chạy để thêm.",
      selectEvent: "Chọn một giải chạy để quản lý phiên bản.",
      postponed: "↷ dời ngày",
    },

    gear: {
      allCategories: "Tất cả",
      items: "sản phẩm",
      products: "Sản phẩm",
      noProducts: "Chưa có sản phẩm liên kết",
      affiliate: "AFFILIATE",
      noLink: "chưa có link",
      noItems: "Registry trống.",
    },
  },
};
