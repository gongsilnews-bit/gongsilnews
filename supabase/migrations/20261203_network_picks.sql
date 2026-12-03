-- 네트워크공실 홍보 — 회원이 가져온 남의 물건 (2026-12-03 회의, docs/2026-12-03_network_promo_meeting.md)
--
-- 뉴스·SNS자동화 [네트워크공실]에서 [＋ 물건 가져오기]로 건별로 가져온 공실네트워크 물건.
-- 가져온 물건은 내 홈페이지 링크(/gongsil/detail/물건번호)로 블로그·SNS에 홍보하고,
-- 채널별 글 주소는 vacancy_promos 표(회원마다 따로)에 그대로 둔다.
-- 물건이 거래 끝·광고종료돼도 줄은 남긴다 — 카드에 "거래 끝남"으로 보이고 회원이 [빼기]로 지운다.

CREATE TABLE IF NOT EXISTS network_picks (
  id BIGSERIAL PRIMARY KEY,
  member_id UUID NOT NULL,             -- 가져온 회원 (홍보하는 부동산)
  vacancy_id UUID NOT NULL REFERENCES vacancies(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (member_id, vacancy_id)
);
COMMENT ON TABLE network_picks IS '네트워크공실 홍보 — 회원이 가져온 공실네트워크 물건';
CREATE INDEX IF NOT EXISTS network_picks_member_idx ON network_picks (member_id);
CREATE INDEX IF NOT EXISTS network_picks_vacancy_idx ON network_picks (vacancy_id);

-- 서버(서비스 키)만 읽고 쓴다
ALTER TABLE network_picks ENABLE ROW LEVEL SECURITY;
