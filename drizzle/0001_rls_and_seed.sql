-- AD-3: 모든 테이블은 RLS를 켜고 정책을 두지 않는다.
-- 앱은 DATABASE_URL(postgres 역할, RLS 우회)로만 접근한다. anon·authenticated 역할은 정책이 없어 모두 거부된다.
ALTER TABLE "exam" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "exam_round" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "admin_action" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- 1차 릴리스 대상 시험 시드.
INSERT INTO "exam" ("code", "name") VALUES
  ('ADSP', 'ADsP (데이터분석 준전문가)'),
  ('TOEIC', 'TOEIC')
ON CONFLICT ("code") DO NOTHING;
