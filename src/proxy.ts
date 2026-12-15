import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Next 16에서 middleware는 proxy로 이름이 바뀌었다. 여기서는 Supabase 세션 쿠키만 갱신한다.
// 관리자 판정은 화면과 Action이 매 요청 직접 한다 (AD-10).
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // 토큰 검증·갱신. 이 호출과 응답 반환 사이에 다른 로직을 넣지 않는다.
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  // 공개 일정 화면(`/`)은 세션이 필요 없다. 인증이 쓰이는 경로만 돈다.
  matcher: ["/admin/:path*", "/auth/:path*"],
};
