export const dynamic = 'force-dynamic';
import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { slugify } from "@/lib/utils";
import { normalizeProfileType } from "@/lib/profile-type";
import { isAdminAuthorized, unauthorized } from "@/lib/adminAuth";

const ACCOUNT_ID = process.env.CLOUDFLARE_D1_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID || "b07234f65853d0f9f8e6fa1896cf06db";
const DB_ID = process.env.CLOUDFLARE_D1_DATABASE_ID || "9914bf44-9661-4a24-903f-d49c73d6b1fe";
const D1_TOKEN = process.env.CLOUDFLARE_D1_TOKEN;

const toBit = (v: any) => (v === true || v === 1 || v === "1" || v === "true" ? 1 : 0);

const R2_PUBLIC_URL = process.env.CLOUDFLARE_R2_PUBLIC_URL || "https://pub-aa01e6dca81f482ab084275e93025a99.r2.dev";

/** Resolve a stored image path to a fully-qualified URL. */
function resolveImageUrl(path: string | null | undefined): string {
  if (!path) return "/placeholder.svg";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (path.startsWith("/storage/")) return `${R2_PUBLIC_URL}${path}`;
  if (path.startsWith("/")) return `${R2_PUBLIC_URL}${path}`;
  return `${R2_PUBLIC_URL}/storage/${path}`;
}

function resolveImageArray(raw: any): string[] {
  const arr: string[] = typeof raw === "string" ? JSON.parse(raw) : (raw || []);
  return arr.map(resolveImageUrl).filter(Boolean);
}

async function executeD1Query(sql: string, params: any[] = []) {
  if (!ACCOUNT_ID || !DB_ID || !D1_TOKEN) {
    throw new Error("Cloudflare D1 credentials missing");
  }
  const D1_URI = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/d1/database/${DB_ID}/query`;
  const res = await fetch(D1_URI, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${D1_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql, params }),
    cache: "no-store",
  });
  const data = await res.json();
  if (!data.success) {
    throw new Error(data.errors?.[0]?.message || "D1 Query execution failed");
  }
  return data.result?.[0]?.results || [];
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    // (2026-12-19 SECURITY) `admin=true` includes profile PASSCODES, which are
    // the credential for the "Edit my profile" flow. That must never be
    // readable anonymously. Any unauthenticated admin=true request is rejected;
    // the public listing (no admin param) keeps working unchanged.
    const wantsAdmin = searchParams.get("admin") === "true";
    if (wantsAdmin && !isAdminAuthorized(req)) {
      return unauthorized();
    }
    const isAdmin = wantsAdmin;

    const sql = isAdmin
      ? "SELECT * FROM profiles ORDER BY is_boosted DESC, is_pinned DESC, created_at DESC;"
      : "SELECT * FROM profiles WHERE is_archived = 0 ORDER BY is_boosted DESC, is_pinned DESC, created_at DESC;";

    const results = await executeD1Query(sql);
    const dbProfiles = results.map((p: any) => {
      const images = resolveImageArray(p.images);
      const adImages = resolveImageArray(p.ad_images);
      const isAd = Boolean(p.is_ad || adImages.length > 0);

      return {
        id: String(p.id),
        name: p.name,
        age: p.age ?? undefined,
        height: p.height ?? undefined,
        bodyType: p.body_type ?? undefined,
        complexion: p.complexion ?? undefined,
        location: p.location,
        rating: Number(p.rating) || 4.5,
        profileImage: resolveImageUrl(p.profile_image),
        images,
        videos: typeof p.videos === "string" ? JSON.parse(p.videos) : (p.videos || []),
        shortBio: p.short_bio || "",
        description: p.description || "",
        phone: p.phone ?? undefined,
        whatsapp: p.whatsapp ?? undefined,
        email: p.email ?? undefined,
        instagram: p.instagram ?? undefined,
        services: typeof p.services === "string" ? JSON.parse(p.services) : (p.services || []),
        isPinned: Boolean(p.is_pinned),
        isBoosted: Boolean(p.is_boosted),
        isArchived: Boolean(p.is_archived),
        isVip: Boolean(p.is_vip),
        isPremium: Boolean(p.is_premium),
        isAd,
        isVerified: Boolean(p.is_verified),
        adImages,
        profileType: normalizeProfileType(p.profile_type, { name: p.name, isAd, adImages }),
        createdAt: p.created_at ?? undefined,
        updatedAt: p.updated_at ?? undefined,
        ...(isAdmin ? { passcode: p.passcode || "" } : {}),
      };
    });
    return NextResponse.json(dbProfiles, {
      headers: {
        "Cache-Control": isAdmin
          ? "no-store, no-cache, must-revalidate, proxy-revalidate"
          : "public, max-age=60, s-maxage=180, stale-while-revalidate=86400",
        "Cloudflare-CDN-Cache-Control": isAdmin
          ? "no-store"
          : "public, max-age=180, stale-while-revalidate=86400",
        "CDN-Cache-Control": isAdmin
          ? "no-store"
          : "public, max-age=180, stale-while-revalidate=86400",
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to fetch profiles from D1" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!isAdminAuthorized(req)) return unauthorized();
  try {
    const body = await req.json();
    const id = body.id || `prof-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    
    const sql = `
      INSERT INTO profiles (
        id, name, age, height, body_type, complexion, location, rating,
        profile_image, images, videos, short_bio, description, phone, whatsapp,
        email, instagram, services, is_pinned, is_archived, is_vip, is_premium,
        is_ad, profile_type, is_verified, ad_images, is_boosted, passcode, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        age = excluded.age,
        height = excluded.height,
        body_type = excluded.body_type,
        complexion = excluded.complexion,
        location = excluded.location,
        rating = excluded.rating,
        profile_image = excluded.profile_image,
        images = excluded.images,
        videos = excluded.videos,
        short_bio = excluded.short_bio,
        description = excluded.description,
        phone = excluded.phone,
        whatsapp = excluded.whatsapp,
        email = excluded.email,
        instagram = excluded.instagram,
        services = excluded.services,
        is_pinned = excluded.is_pinned,
        is_archived = excluded.is_archived,
        is_vip = excluded.is_vip,
        is_premium = excluded.is_premium,
        is_ad = excluded.is_ad,
        profile_type = excluded.profile_type,
        is_verified = excluded.is_verified,
        ad_images = excluded.ad_images,
        is_boosted = excluded.is_boosted,
        passcode = COALESCE(excluded.passcode, profiles.passcode),
        updated_at = datetime('now');
    `;

    const params = [
      id,
      body.name || "Anonymous",
      body.age ? Number(body.age) : null,
      body.height || body.height_type || null,
      body.body_type || body.bodyType || null,
      body.complexion || null,
      body.location || "Kampala",
      body.rating ? Number(body.rating) : 4.5,
      body.profile_image || body.profileImage || "/placeholder.svg",
      JSON.stringify(body.images || []),
      JSON.stringify(body.videos || []),
      body.short_bio || body.shortBio || "",
      body.description || "",
      body.phone || null,
      body.whatsapp || body.phone || null,
      body.email || null,
      body.instagram || null,
      JSON.stringify(body.services || []),
      toBit(body.is_pinned ?? body.isPinned),
      toBit(body.is_archived ?? body.isArchived),
      toBit(body.is_vip ?? body.isVip),
      toBit(body.is_premium ?? body.isPremium),
      toBit(body.is_ad ?? body.isAd ?? ((body.ad_images || body.adImages)?.length > 0)),
      normalizeProfileType(body.profile_type ?? body.profileType, {
        name: body.name,
        isAd: body.is_ad ?? body.isAd ?? ((body.ad_images || body.adImages)?.length > 0),
        adImages: body.ad_images || body.adImages || [],
      }),
      toBit(body.is_verified ?? body.isVerified),
      JSON.stringify(body.ad_images || body.adImages || []),
      toBit(body.is_boosted ?? body.isBoosted),
      body.passcode ? String(body.passcode).trim() : null,
    ];

    await executeD1Query(sql, params);

    // Instantly purge Next.js internal server data cache & page routes
    try {
      revalidateTag("profiles");
      revalidatePath("/", "layout");
      revalidatePath("/api/profiles");
      revalidatePath("/vip");
      revalidatePath("/spas");
      revalidatePath("/escorts-agency");
      revalidatePath("/sitemap.xml");
      const profileSlug = slugify(body.name);
      if (profileSlug) revalidatePath(`/profile/${profileSlug}`);
    } catch (revalErr) {
      console.warn("Next.js cache revalidation warning:", revalErr);
    }

    return NextResponse.json({
      success: true,
      id,
      name: body.name || null,
      location: body.location || body.location_name || null,
      isVip: Boolean(body.is_vip ?? body.isVip),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to save profile to D1" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  if (!isAdminAuthorized(req)) return unauthorized();
  try {
    const { id, field, value } = await req.json();
    if (!id || !field) {
      return NextResponse.json({ error: "Missing id or field" }, { status: 400 });
    }

    const validFields: Record<string, string> = {
      is_pinned: "is_pinned",
      isPinned: "is_pinned",
      is_archived: "is_archived",
      isArchived: "is_archived",
      is_vip: "is_vip",
      isVip: "is_vip",
      is_verified: "is_verified",
      isVerified: "is_verified",
      is_ad: "is_ad",
      isAd: "is_ad",
      is_boosted: "is_boosted",
      isBoosted: "is_boosted",
    };

    const dbField = validFields[field];
    if (!dbField) {
      return NextResponse.json({ error: "Invalid toggle field" }, { status: 400 });
    }

    // Needed so Next.js and the edge worker can purge the real slug/pages,
    // not just the opaque profile id.
    let profileName = "";
    let profileLocation = "";
    try {
      const rows = await executeD1Query(
        "SELECT name, location FROM profiles WHERE id = ? LIMIT 1;",
        [id]
      );
      profileName = rows?.[0]?.name || "";
      profileLocation = rows?.[0]?.location || "";
    } catch {}

    const revalidateProfilePages = () => {
      try {
        revalidateTag("profiles");
        revalidatePath("/", "layout");
        revalidatePath("/api/profiles");
        revalidatePath("/vip");
        revalidatePath("/spas");
        revalidatePath("/escorts-agency");
        revalidatePath("/sitemap.xml");
        const profileSlug = slugify(profileName);
        if (profileSlug) revalidatePath(`/profile/${profileSlug}`);
        const locationSlug = slugify(profileLocation);
        if (locationSlug) revalidatePath(`/escorts-in/${locationSlug}`);
      } catch {}
    };

    const responseBody = {
      success: true,
      name: profileName || null,
      location: profileLocation || null,
      isVip: dbField === "is_vip" || dbField === "is_pinned" ? Boolean(value) : undefined,
    };

    if (dbField === "is_pinned" || dbField === "is_vip") {
      const bit = value ? 1 : 0;
      const sql = `UPDATE profiles SET is_pinned = ?, is_vip = ?, is_premium = ?, updated_at = datetime('now') WHERE id = ?;`;
      await executeD1Query(sql, [bit, bit, bit, id]);
      revalidateProfilePages();
      return NextResponse.json(responseBody);
    }

    const sql = `UPDATE profiles SET ${dbField} = ?, updated_at = datetime('now') WHERE id = ?;`;
    const params = [value ? 1 : 0, id];

    await executeD1Query(sql, params);
    revalidateProfilePages();
    return NextResponse.json(responseBody);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to update profile" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  if (!isAdminAuthorized(req)) return unauthorized();
  try {
    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Missing profile ID" }, { status: 400 });
    }

    let profileName = "";
    let profileLocation = "";
    try {
      const rows = await executeD1Query(
        "SELECT name, location FROM profiles WHERE id = ? LIMIT 1;",
        [id]
      );
      profileName = rows?.[0]?.name || "";
      profileLocation = rows?.[0]?.location || "";
    } catch {}

    const sql = `DELETE FROM profiles WHERE id = ?;`;
    await executeD1Query(sql, [id]);
    try {
      revalidateTag("profiles");
      revalidatePath("/", "layout");
      revalidatePath("/api/profiles");
      revalidatePath("/vip");
      revalidatePath("/spas");
      revalidatePath("/escorts-agency");
      revalidatePath("/sitemap.xml");
      const profileSlug = slugify(profileName);
      if (profileSlug) revalidatePath(`/profile/${profileSlug}`);
      const locationSlug = slugify(profileLocation);
      if (locationSlug) revalidatePath(`/escorts-in/${locationSlug}`);
    } catch {}
    return NextResponse.json({
      success: true,
      name: profileName || null,
      location: profileLocation || null,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to delete profile" }, { status: 500 });
  }
}
