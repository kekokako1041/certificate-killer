import { createBrowserClient } from "@supabase/ssr";
import { supabaseEnv } from "./env";

/**
 * 브라우저용 Supabase 클라이언트. **인증 전용**(Google 로그인 시작).
 * 브라우저에서 DB를 직접 조회하지 않는다 (AD-3).
 */
export function createClient() {
  const { url, key } = supabaseEnv();
  return createBrowserClient(url, key);
}
