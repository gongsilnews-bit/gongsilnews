-- ============================================
-- 공실홈페이지 공지사항 (2026-12-15 사장님 회의)
--  회원(부동산)마다 자기 홈페이지에 올리는 공지. 손님은 읽기만.
--  공실뉴스 게시판(boards·board_posts)과 섞지 않는다 — 최고관리자 게시판 목록에 회원 게시판이 쌓이지 않게
--  서버(서비스 키)로만 읽고 쓴다 → RLS 켜고 정책 없음
-- Supabase SQL Editor 에서 한 번 실행
-- ============================================

CREATE TABLE IF NOT EXISTS site_notices (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  notice_no   BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
  owner_id    UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  content     TEXT,
  image_url   TEXT,
  is_pinned   BOOLEAN NOT NULL DEFAULT FALSE,
  is_deleted  BOOLEAN NOT NULL DEFAULT FALSE,
  view_count  INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_site_notices_owner ON site_notices(owner_id, is_deleted, is_pinned DESC, created_at DESC);

ALTER TABLE site_notices ENABLE ROW LEVEL SECURITY;
