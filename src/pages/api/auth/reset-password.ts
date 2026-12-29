import type { APIRoute } from "astro";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { validateResetPasswordInput } from "@/lib/auth/validation";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { errorCode: "supabaseNotConfigured" },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ errorCode: "unexpected" }, { status: 400 });
  }

  const validated = validateResetPasswordInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const supabase = createSupabaseServerClient({ request, cookies });
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return Response.json(
      { error: "Recovery session expired or unauthorized." },
      { status: 401 }
    );
  }

  const { error } = await supabase.auth.updateUser({
    password: validated.data.password,
  });

  if (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  return Response.json({
    ok: true,
    redirectTo: "/dashboard",
  });
};
