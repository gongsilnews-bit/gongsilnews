
export type SectionType = 'grid' | 'list' | 'table' | 'sns';

export type TransactionType = '매매' | '전세' | '월세' | '단기임대';

export interface SectionItem {
  id: string;
  text: string;      
  title?: string;    
  imageKey: string;
}

export interface FlyerSection {
  id: string;
  type: SectionType;
  intro?: string;       
  title: string;        
  description?: string; 
  items: SectionItem[];
}

export interface PropertyInfo {
  coverStatusText?: string;
  // Page 1: Overview
  address: string;
  subTitle: string;
  propertyNumber?: string;
  priceMain: string;
  overviewTitle?: string;
  overviewSubtitle?: string;
  investmentTitle?: string;
  investmentSubtitle?: string;
  overviewTable: {
    location?: string;
    zoning?: string;
    landArea?: string;
    totalArea?: string;
    buildingScale?: string;
    mainPurpose?: string;
    parking?: string;
    elevator?: string;
    completionYear?: string;
    [key: string]: any;
  } | {
    label: string;
    value: string;
  }[];
  agentName: string;
  /** 임대인(일반회원)이 본인 이름으로 직접 낸 매물 — 중개사무소 칸 대신 집주인 칸 (2026-10-29 사장님) */
  isOwnerDirect?: boolean;
  agentLabel?: string;
  qrLabel?: string;
  agentRegistrationNumber?: string;
  agentRepresentative: string;
  agencyRepresentative?: string;
  agentPhone: string;
  agentMobile: string;
  agentAddress?: string;
  /** 1쪽 부동산 칸에 넣을 항목 (체크) — 없으면 AGENT_SHOW_DEFAULT (2026-12-22) */
  agentShow?: Record<string, boolean>;
  investmentSummary: {
    box1Title: string; box1Text: string;
    box2Title: string; box2Text: string;
    box3Title: string; box3Text: string;
  };

  // Page 2: Status & Valuation
  floorStatus: {
    floor: string; purpose: string; lease: string; status: string; note: string;
  }[];
  floorStatusNotice: string;
  highlights: string[];
  valuationText: string;
  chartAdviseText?: string;

  // Page 3: Photos (Images are in FlyerState, just add captions if needed)
  photoCaptions: {
    main: string;
    sub1: string;
    sub2: string;
    feat1: string;
    feat2: string;
  };

  // Page 4: Area Analysis
  areaTargetName: string;
  areaTargetDesc: string;
  areaBox1Title: string; areaBox1Text: string;
  areaBox2Title: string; areaBox2Text: string;
  areaBox3Title: string; areaBox3Text: string;

  // Page 5: Roadmap
  roadmap: {
    box1Title: string; box1Text: string;
    box2Title: string; box2Text: string;
    box3Title: string; box3Text: string;
    box4Title: string; box4Text: string;
  };

  pageBadges?: {
    page1?: string;
    page2?: string;
    page3?: string;
    page4?: string;
    page5?: string;
    page6?: string;
  };

  leaseTable?: {
    headers: string[];
    rows: string[][];
    widths?: number[];
  };
  leaseNotice?: string;
  leaseRightTitle?: string;
  leaseRightText?: string;

  page2Title?: string;
  page2Subtitle?: string;
  page2TableHeader?: string;
  page2HighlightHeader?: string;
  page2HighlightBoxTitle?: string;
  page3Title?: string;
  page3Subtitle?: string;
  page4Title?: string;
  page4Subtitle?: string;
  page4TargetLocationHeader?: string;
  page4TargetTitle?: string;
  page5Title?: string;
  page5Subtitle?: string;
  page6Title?: string;
  page6Subtitle?: string;
  page6FooterQuote?: string;
  mapType?: 'kakao' | 'google' | 'upload';

  // Backward compatibility fields
  promotionText?: string;
  transactionType?: TransactionType;
  priceSub?: string;
  managementFee?: string;
  area?: string;
  floor?: string;
  direction?: string;
  roomCount?: string;
  parking?: string;
  moveInDate?: string;
  options?: string;
  sections?: FlyerSection[];
  consultationUrl?: string;
  agentAdditionalInfo?: string[];
  noticeTitle?: string;
  noticeContent?: string;

  // New fields for Cover & Ending Pages (Brochure Design)
  coverTitle?: string;
  coverSubtitle?: string;
  coverQRLink?: string;
  hideCoverQR?: boolean; // 표지·개요 QR 빼기 (체크 해제 시 true)
  contactYoutube?: string;
  contactBlog?: string;
  contactWebsite?: string;
  contactQRLink?: string;
  agentPhotoKey?: string;
  agencyLogoKey?: string;
  agentCardFront?: string;
  agentCardBack?: string;
  isAdClosed?: boolean;
  hideRentRoll?: boolean;
  hideRoadmap?: boolean;
  propertyType?: 'commercial_sales' | 'commercial_rent' | 'residential' | 'other';
  propertyCategory?: 'apartment' | 'officetel' | 'building' | 'shop' | 'office' | 'land' | 'house' | 'studio';
  subCategory?: string;
  visiblePages?: number[];
}

export interface GeneratedContent {
  promotionText: string;
  summary: string;
  gridInfo?: {
    title: string;
    intro: string;
    features: string[];
  };
  listInfo?: {
    title: string;
    intro: string;
    description: string;
    items: { title: string; description: string }[];
  };
}

export interface FlyerColor {
  id: string;
  name: string;
  primary: string;   // Main Brand Color
  secondary: string; // Lighter Accent
  dark: string;      // Darker shade for gradients/backgrounds
}

export interface FlyerLayout {
  id: string;
  name: string;
  type: 'type1' | 'type2' | 'type3' | 'type4' | 'type5';
  headingFont: string; // Tailwind class for headings
  bodyFont: string;    // Tailwind class for body text
}

export interface FlyerState {
  info: PropertyInfo;
  generated: GeneratedContent;
  mainImage: string | null;
  colorTheme: FlyerColor;
  layoutTheme: FlyerLayout;
  [key: string]: any;
}
