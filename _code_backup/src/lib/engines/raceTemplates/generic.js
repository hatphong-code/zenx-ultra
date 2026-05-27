/**
 * generic.js
 * ZenX Ultra — Race Template: Generic Fallback
 * D3-F1b: Race Template System
 * Version: v1.0
 *
 * Used when no org-specific template is available.
 * Covers ITRA/UTMB standard mandatory items as baseline.
 * Engine-computed conditional items still apply on top.
 */

import { templateItem, PENALTY } from "./templateSchema.js";

const GENERIC_MANDATORY = [
  templateItem({
    id: "race_vest",
    label: "Race vest / backpack",
    labelVi: "Vest / ba lô chạy trail",
    category: "mandatory",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Check race mandatory list for minimum capacity",
    noteVi: "Kiểm tra danh sách bắt buộc của race để biết dung tích tối thiểu",
  }),
  templateItem({
    id: "hydration_capacity",
    label: "Hydration capacity (race-specific minimum)",
    labelVi: "Sức chứa nước (theo quy định race)",
    category: "hydration",
    quantity: 1000,
    unit: "ml",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Typically 500ml–1500ml depending on distance and race org",
    noteVi: "Thường từ 500ml–1500ml tùy cự ly và ban tổ chức",
  }),
  templateItem({
    id: "headlamp",
    label: "Headlamp + spare batteries",
    labelVi: "Đèn đầu + pin dự phòng",
    category: "mandatory",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Check if second backup headlamp is required",
    noteVi: "Kiểm tra xem có cần đèn đầu dự phòng thứ 2 không",
  }),
  templateItem({
    id: "emergency_blanket",
    label: "Emergency thermal blanket",
    labelVi: "Chăn bạc cứu thương",
    category: "safety",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Standard ITRA requirement",
    noteVi: "Yêu cầu chuẩn ITRA",
  }),
  templateItem({
    id: "whistle",
    label: "Whistle",
    labelVi: "Còi",
    category: "safety",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "6 blasts = distress signal",
    noteVi: "6 hồi còi = tín hiệu cần cứu trợ",
  }),
  templateItem({
    id: "first_aid",
    label: "Basic first aid kit",
    labelVi: "Bộ sơ cứu cơ bản",
    category: "safety",
    priority: "critical",
    penalty: PENALTY.DSQ,
  }),
  templateItem({
    id: "phone",
    label: "Mobile phone (charged)",
    labelVi: "Điện thoại di động (đủ pin)",
    category: "mandatory",
    priority: "critical",
    penalty: PENALTY.DSQ,
  }),
  templateItem({
    id: "rain_jacket",
    label: "Waterproof / wind jacket",
    labelVi: "Áo khoác chống nước / chống gió",
    category: "clothing",
    priority: "critical",
    penalty: PENALTY.DSQ,
    note: "Check race rules — waterproof vs windproof requirement varies",
    noteVi: "Kiểm tra quy định race — yêu cầu chống nước vs chống gió khác nhau",
  }),
  templateItem({
    id: "hat_buff",
    label: "Hat / Buff / Neck gaiter",
    labelVi: "Mũ / Khăn ống đa năng",
    category: "clothing",
    priority: "high",
    penalty: PENALTY.DSQ,
  }),
];

export const GENERIC_TEMPLATE = {
  org: "generic",
  orgName: "Generic / Other",
  orgNameVi: "Generic / Khác",
  website: null,
  kcalPerHourRequired: null,

  distanceBands: [
    { key: "default", minKm: 0, label: "All distances" },
  ],

  distances: {
    default: {
      label: "All distances",
      hydrationMinMl: 1000,
      mandatoryItems: GENERIC_MANDATORY,
      recommendedItems: [],
      notes: [
        "Always verify mandatory list with official race rules before race day",
      ],
      notesVi: [
        "Luôn kiểm tra danh sách bắt buộc với quy định chính thức của race trước ngày thi đấu",
      ],
    },
  },
};
