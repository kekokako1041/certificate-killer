import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser, isAdminEmail } from "@/modules/account";
import { signOutAction } from "../actions";
import { GoogleLoginButton } from "./google-login-button";

export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-4 py-16">
      <h1 className="text-2xl font-bold">관리자 로그인</h1>
      <div className="mt-6">
        <Suspense fallback={<p className="text-sm text-neutral-500">확인 중…</p>}>
          <LoginState searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function LoginState({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const { error } = await searchParams;
  const user = await getCurrentUser();

  if (user && user.provider === "google" && isAdminEmail(user.email)) redirect("/admin");

  if (user) {
    return (
      <div className="flex flex-col gap-4 text-sm">
        <p role="alert" className="text-red-600">
          {user.email} 계정은 관리자가 아닙니다.
        </p>
        <form action={signOutAction}>
          <button type="submit" className="underline underline-offset-2">
            로그아웃하고 다른 계정으로 로그인
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error === "auth" && (
        <p role="alert" className="text-sm text-red-600">
          로그인에 실패했습니다. 다시 시도하세요.
        </p>
      )}
      <GoogleLoginButton />
    </div>
  );
}
