import { NextResponse } from "next/server";
import {
  buildOwnerStoragePath,
  ensureSiteImagesBucket,
  resolveImageUrl,
} from "@/lib/saas/site-images";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Upload a 4K still, GIF or looping video before a store id exists. */
export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("background");
    if (!(file instanceof File) || file.size <= 0) {
      return NextResponse.json(
        { error: "Envie uma imagem, GIF ou vídeo para o fundo 4K." },
        { status: 400 },
      );
    }
    if (file.size > 25 * 1024 * 1024) {
      return NextResponse.json(
        { error: "O fundo 4K precisa ter no máximo 25 MB." },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const bucket = await ensureSiteImagesBucket(supabase);
    const authUser = await getSupabaseAuthUser();
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const isVideo =
      file.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(file.name);
    const isGif = file.type === "image/gif" || /\.gif$/i.test(file.name);
    const buffer = Buffer.from(await file.arrayBuffer());
    let contentType = file.type || (isVideo ? "video/mp4" : "image/jpeg");
    if (!isVideo) {
      const { assertSafeUpload } = await import("@/lib/security/uploadGuard");
      contentType = assertSafeUpload({
        buffer,
        filename: file.name,
        declaredType: file.type,
      }).mime;
    } else if (buffer.length > 8 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Arquivo maior que 8 MB." },
        { status: 400 },
      );
    }
    const resolved = await resolveImageUrl({
      supabase,
      buffer,
      contentType,
      path: buildOwnerStoragePath({
        ownerId: authUser?.id || "",
        siteId: "fundo-4k",
        filename: `background-${Date.now()}.${ext}`,
      }),
      storageEnabled: bucket.ok,
    });

    return NextResponse.json({
      url: resolved.url,
      background_type: isVideo || isGif ? "video" : "photo",
      background_theme: isVideo
        ? "custom_gif_video"
        : isGif
          ? "custom_gif"
          : "custom_upload",
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Não foi possível guardar o fundo 4K.";
    const status = /arquivo|jpeg|png|webp|gif|pdf|8 MB|bloqueado/i.test(message)
      ? 400
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
