import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import crypto from "crypto";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const MAX_SIZE = 5 * 1024 * 1024; // 5MB per return photo

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Please log in to upload photos." }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Unsupported file type. Please upload a JPG, PNG, WEBP, GIF or AVIF image." },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "Each photo must be under 5MB." }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const base64Data = buffer.toString("base64");

    // 1. Use Cloudinary when credentials are configured
    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY || process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (cloudName && cloudName !== "shopora" && apiKey && apiSecret) {
      try {
        const timestamp = Math.round(Date.now() / 1000);
        const signature = crypto
          .createHash("sha1")
          .update(`timestamp=${timestamp}${apiSecret}`)
          .digest("hex");

        const cldFormData = new FormData();
        cldFormData.append("file", `data:${file.type};base64,${base64Data}`);
        cldFormData.append("api_key", apiKey);
        cldFormData.append("timestamp", timestamp.toString());
        cldFormData.append("signature", signature);

        const cldRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
          method: "POST",
          body: cldFormData,
        });

        if (cldRes.ok) {
          const cldData = await cldRes.json();
          if (cldData.secure_url) {
            return NextResponse.json({ url: cldData.secure_url });
          }
        }
      } catch (error) {
        console.warn("Cloudinary return upload failed, falling back to database storage:", error);
      }
    }

    // 2. Store in PostgreSQL (works on serverless / read-only filesystems)
    const ext = file.type === "image/png" ? ".png" : file.type === "image/webp" ? ".webp" : file.type === "image/gif" ? ".gif" : file.type === "image/avif" ? ".avif" : ".jpg";
    const uniqueId = `return_${Date.now()}_${crypto.randomBytes(6).toString("hex")}${ext}`;

    await db.uploadedImage.create({
      data: {
        id: uniqueId,
        mimeType: file.type,
        data: base64Data,
      },
    });

    return NextResponse.json({ url: `/api/uploads/${uniqueId}` });
  } catch (error: any) {
    console.error("Return upload route error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to upload photo" },
      { status: 500 }
    );
  }
}
