-- 공실뉴스 기사 가져오기 — 회원이 가져온 남의 공실뉴스 기사 (2026-12-10 사장님 회의)
--
-- 뉴스·SNS자동화 [공실뉴스 기사]에서 [＋ 기사 가져오기]로 건별로 가져온 기사.
--  · 가져온 기사는 그 회원 홈페이지 [기사·칼럼]에 내 기사와 한 목록으로 나온다 ("공실뉴스" 딱지, 원본은 공실뉴스로 표시)
--  · 블로그·SNS 글의 링크는 내 홈페이지의 그 기사로 건다
--  · 매물 기사(공실을 붙인 기사)·내가 쓴 기사는 가져올 수 없다 (서버가 막는다)
-- 기사가 지워지면 줄도 같이 지운다.

CREATE TABLE IF NOT EXISTS article_picks (
  id BIGSERIAL PRIMARY KEY,
  member_id UUID NOT NULL,             -- 가져온 회원 (홈페이지 주인)
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (member_id, article_id)
);
COMMENT ON TABLE article_picks IS '공실뉴스 기사 가져오기 — 회원이 가져온 남의 공실뉴스 기사 (홈페이지·SNS)';
CREATE INDEX IF NOT EXISTS article_picks_member_idx ON article_picks (member_id);
CREATE INDEX IF NOT EXISTS article_picks_article_idx ON article_picks (article_id);

-- 서버(서비스 키)만 읽고 쓴다
ALTER TABLE article_picks ENABLE ROW LEVEL SECURITY;
