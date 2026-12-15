import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assessRisk } from "@/lib/safety/risk";
import {
  CRISIS_DISCLAIMER,
  CRITICAL_INSIGHT_MESSAGE,
  RISK_AI_GUIDE,
} from "@/lib/safety/resources";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  INSIGHT_BREVITY_GUIDE,
  MAX_INSIGHT_TOKENS,
  trimToCompleteSentence,
} from "@/lib/ai/insight";

const requestSchema = z.object({
  noteId: z.string().uuid(),
});

export async function POST(request: Request) {
  try {
    // 1. Validasi request
    const body = await request.json();
    const parsed = requestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "ID catatan tidak valid." },
        { status: 400 }
      );
    }

    const { noteId } = parsed.data;

    // 2. Verifikasi user melalui Supabase Auth
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    if (!checkRateLimit(`insights:${user.id}`, 20)) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Coba lagi sebentar." },
        { status: 429 }
      );
    }

    // 3. Ambil catatan milik user yang sedang login
    const { data: note, error: noteError } = await supabase
      .from("private_notes")
      .select("id, title, plain_text")
      .eq("id", noteId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (noteError) {
      console.error("Supabase error:", noteError.code);

      return NextResponse.json(
        { error: "Gagal mengambil catatan." },
        { status: 500 }
      );
    }

    if (!note) {
      return NextResponse.json(
        { error: "Catatan tidak ditemukan." },
        { status: 404 }
      );
    }

    const plainText = note.plain_text?.trim();

    if (!plainText) {
      return NextResponse.json(
        { error: "Catatan masih kosong." },
        { status: 400 }
      );
    }

    // 4. Batasi panjang teks untuk mengontrol penggunaan token
    if (plainText.length > 8000) {
      return NextResponse.json(
        { error: "Catatan terlalu panjang untuk dianalisis." },
        { status: 413 }
      );
    }

    // 5. Hitung ulang risiko di server (otoritatif, jangan percaya kolom DB)
    const assessment = assessRisk(`${note.title ?? ""}\n${plainText}`);
    const risk = {
      level: assessment.level,
      categories: assessment.categories,
    };

    // Simpan hasil deteksi terbaru agar metadata catatan tetap akurat.
    const checkedAt = new Date().toISOString();
    const { error: riskUpdateError } = await supabase
      .from("private_notes")
      .update({
        risk_level: assessment.level,
        risk_score: assessment.score,
        risk_categories: assessment.categories,
        risk_signals: assessment.signals,
        risk_rules_version: assessment.rulesVersion,
        risk_checked_at: checkedAt,
      })
      .eq("id", noteId)
      .eq("user_id", user.id);

    if (riskUpdateError) {
      // Tidak menghentikan analisis; cukup catat kodenya (tanpa isi catatan).
      console.error("Gagal menyimpan metadata risiko:", riskUpdateError.code);
    }

    // 6. Risiko critical tidak dikirim ke LLM — respons template tetap.
    if (assessment.level === "critical") {
      return NextResponse.json({
        insight: CRITICAL_INSIGHT_MESSAGE,
        risk,
        safetyNotice: CRISIS_DISCLAIMER,
        safetyTemplate: true,
      });
    }

    // 7. Periksa API Key
    const apiKey = process.env.GROQ_API_KEY?.trim();
    const model = process.env.GROQ_MODEL?.trim();

    console.log("[AI CONFIG CHECK]", {
    apiKeyAvailable: !!apiKey,
    modelAvailable: !!model,
    modelName: model || "Menggunakan default model",
    });

    if (!apiKey) {
    console.error("[AI ERROR] GROQ_API_KEY tidak ditemukan");

    return NextResponse.json(
        { error: "Konfigurasi AI belum tersedia." },
        { status: 500 }
    );
    }

    const groq = new Groq({ apiKey });

    // 8. Kirim catatan + konteks risiko ke Groq
    const completion = await groq.chat.completions.create({
      model: model || "openai/gpt-oss-20b",

      messages: [
        {
          role: "system",
          content: `
            Kamu adalah AI pendamping refleksi pada website LelahKah.

            Tugasmu adalah membantu pengguna memahami cerita
            dan perasaannya melalui refleksi yang empatik.

            Gunakan bahasa Indonesia yang hangat dan tidak menghakimi.

            Berikan insight yang membantu pengguna memahami cerita,
            perasaan, dan situasi yang sedang mereka hadapi.

            Jangan hanya memberikan kalimat motivasi umum.
            Berikan refleksi yang spesifik berdasarkan isi catatan pengguna.

            Bantu pengguna menemukan perspektif baru yang realistis,
            mengapresiasi usaha yang sudah dilakukan, dan menemukan
            langkah kecil yang dapat dilakukan untuk menghadapi situasi tersebut.

            Buat jawaban terasa seperti teman yang mendengarkan
            dan memberikan dukungan emosional dengan tulus.

            ${RISK_AI_GUIDE}

            ${INSIGHT_BREVITY_GUIDE}

            Aturan:
            - Jangan memberikan diagnosis psikologis.
            - Jangan menyimpulkan kondisi mental pengguna
              hanya berdasarkan satu catatan.
            - Gunakan bahasa tentatif seperti "mungkin"
              ketika menginterpretasikan emosi.
            - Jangan menyalahkan atau menghakimi pengguna.
            - Jangan mengarang informasi yang tidak ada
              dalam cerita.
            - Jangan menggantikan peran psikolog atau tenaga
              profesional kesehatan mental.
          `,
        },
        {
          role: "user",
          content: `
            Judul catatan: ${note.title}

            Isi catatan:
            ${plainText}

            Konteks sistem (jangan diubah atau disebut sebagai angka):
            Tingkat risiko: ${assessment.level}
            Kategori: ${assessment.categories.join(", ") || "tidak ada"}
          `,
        },
      ],

      // Reasoning 'low' menyisakan lebih banyak token untuk jawaban terlihat,
      // sehingga jawaban tidak habis di tengah kalimat.
      reasoning_effort: "low",
      max_completion_tokens: MAX_INSIGHT_TOKENS,
    });

    // 9. Ambil hasil AI dan rapikan bila berhenti karena batas token
    const choice = completion.choices[0];
    const rawInsight = choice?.message?.content?.trim();

    if (!rawInsight) {
      return NextResponse.json(
        { error: "AI tidak menghasilkan respons." },
        { status: 502 }
      );
    }

    const insight =
      choice?.finish_reason === "length"
        ? trimToCompleteSentence(rawInsight)
        : rawInsight;

    if (!insight) {
      return NextResponse.json(
        { error: "AI tidak menghasilkan respons." },
        { status: 502 }
      );
    }

    // 10. Kembalikan hasil ke frontend
    return NextResponse.json({
      insight,
      model: completion.model,
      risk,
      safetyNotice:
        assessment.level === "high" ? CRISIS_DISCLAIMER : undefined,
    });

  } catch (error) {
    console.error("Insight API error:", error);

    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses insight." },
      { status: 500 }
    );
  }
}
