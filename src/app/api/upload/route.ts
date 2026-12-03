import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import fs from "fs";
import path from "path";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 Mo
const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "produits";

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
};

function isVercel(): boolean {
  return process.env.VERCEL === "1";
}

/** Écrit le fichier dans public/uploads pour les environnements locaux. */
function writeLocalUpload(buffer: Buffer, ext: string): { url: string; fileName: string } {
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const fileName = `${Date.now()}_${randomUUID()}${ext}`;
  fs.writeFileSync(path.join(uploadsDir, fileName), buffer);

  return { url: `/uploads/${fileName}`, fileName };
}

async function ensurePublicBucket(): Promise<void> {
  if (!supabaseAdmin) {
    throw new Error("Client Supabase serveur non configuré.");
  }

  const { data: bucket } = await supabaseAdmin.storage.getBucket(STORAGE_BUCKET);

  if (!bucket) {
    const { error } = await supabaseAdmin.storage.createBucket(STORAGE_BUCKET, {
      public: true,
    });
    if (error && !/already exists/i.test(error.message)) {
      throw error;
    }
    return;
  }

  if (!bucket.public) {
    const { error } = await supabaseAdmin.storage.updateBucket(STORAGE_BUCKET, {
      public: true,
    });
    if (error) {
      throw error;
    }
  }
}

async function uploadToSupabase(buffer: Buffer, ext: string, contentType: string) {
  if (!supabaseAdmin) {
    throw new Error("Client Supabase serveur non configuré.");
  }

  await ensurePublicBucket();

  const objectPath = `produits/${Date.now()}-${randomUUID()}${ext}`;
  const { error: uploadError } = await supabaseAdmin.storage
    .from(STORAGE_BUCKET)
    .upload(objectPath, buffer, {
      contentType,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadError) {
    throw uploadError;
  }

  const { data } = supabaseAdmin.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(objectPath);

  return {
    url: data.publicUrl,
    fileName: path.basename(objectPath),
  };
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "Aucun fichier fourni" },
        { status: 400 },
      );
    }

    const ext = MIME_TO_EXT[file.type.toLowerCase()];
    if (!ext) {
      return NextResponse.json(
        {
          success: false,
          error: "Format non supporté. Utilisez une image JPG, PNG, WebP, GIF ou AVIF.",
        },
        { status: 400 },
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        { success: false, error: "Le fichier image est vide." },
        { status: 400 },
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: "L'image ne doit pas dépasser 5 Mo." },
        { status: 413 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // Stockage principal : Supabase Storage (obligatoire sur Vercel, disque en lecture seule).
    if (supabaseAdmin) {
      try {
        const uploaded = await uploadToSupabase(buffer, ext, file.type);
        return NextResponse.json({
          success: true,
          ...uploaded,
          storage: "supabase",
        });
      } catch (error) {
        console.error("Erreur upload Supabase:", error);
        return NextResponse.json(
          {
            success: false,
            error:
              "Impossible d'enregistrer l'image dans le stockage distant. Vérifiez la configuration Supabase Storage.",
          },
          { status: 502 },
        );
      }
    }

    // Sans Supabase, le disque local reste utilisable en développement.
    if (isVercel()) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Stockage d'images non configuré. Ajoutez SUPABASE_URL et SUPABASE_SECRET_KEY dans les variables d'environnement Vercel.",
        },
        { status: 503 },
      );
    }

    const uploaded = writeLocalUpload(buffer, ext);
    return NextResponse.json({
      success: true,
      ...uploaded,
      storage: "local",
    });
  } catch (error) {
    console.error("Erreur Upload Image:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors du téléchargement de l'image",
      },
      { status: 500 },
    );
  }
}
