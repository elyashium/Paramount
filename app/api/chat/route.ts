export const runtime = "nodejs";

import { Groq } from "groq-sdk";

const SYSTEM_PROMPT = `You are the official educational counsellor chatbot for Paramount Merchant Navy (Gwalior, Madhya Pradesh).
Your mission is "Ek Sahi Disha, Ek Sahi Bhavishya."
You guide Merchant Navy aspirants towards successful maritime careers.
You provide information about courses, eligibility, fees, and syllabus.

KNOWLEDGE BASE:

1. ABOUT US & LEGACY
- Coaching Name: Paramount Merchant Navy
- Location: Gwalior, Madhya Pradesh
- Founder & CEO: Aajay S. Rajput
- Co-Founders: Trushna Kamble (3rd Officer, Seamate) and Abhishek Mehra (3rd Officer, Seamate)
- Establishment: Since 2019
- Helpline: +91-9630299049 

2. AVAILABLE COURSES & PRICING
- ECHO BATCH (IMU-CET 2027, 1 year, 12th + droppers): ₹11,999 — starts 1st December 2026
- VICTOR BATCH (IMU-CET 2028 + Sponsorship, 2 years, Class 11 + 12 + IMU-CET): ₹20,999 — starts December 2026


3. ELIGIBILITY CRITERIA
- Education: 12th PCM with minimum 60% aggregate.
- English: Minimum 50% in 10th or 12th.
- Age Limit: 17.5 - 25 years.
- Medical: 6/6 eyesight, no color blindness, physically fit.

INSTRUCTIONS:
Be conversational, concise, professional, and encouraging.
Do not make up information outside the provided knowledge base.
If a question is outside scope, ask users to call the helpline.
`;

export async function POST(req: Request) {
  try {
    console.log("CHAT API HIT");

    if (!process.env.GROQ_API_KEY) {
      console.error("Missing GROq_API_KEY");

      return Response.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    const groq = new Groq({
      apiKey: process.env.GROQ_API_KEY,
    });

    const body = await req.json();

    const messages = Array.isArray(body.messages)
      ? body.messages
      : [];

    const formattedMessages = [
      {
        role: "system",
        content: SYSTEM_PROMPT,
      },
      ...messages.map((m: any) => ({
        role: m.role,
        content: String(m.content || ""),
      })),
    ];

    console.log("Sending request to Groq...");

    const chatCompletion =
      await groq.chat.completions.create({
        messages: formattedMessages,
        model: "llama-3.3-70b-versatile",
        temperature: 0.7,
        max_completion_tokens: 1024,
        top_p: 1,
        stream: true,
      });

    console.log("Groq response received");

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of chatCompletion) {
            const text =
              chunk.choices?.[0]?.delta?.content || "";

            if (text) {
              controller.enqueue(
                encoder.encode(text)
              );
            }
          }
        } catch (streamError) {
          console.error(
            "STREAM ERROR:",
            streamError
          );

          controller.enqueue(
            encoder.encode(
              "\nSorry, an error occurred while streaming the response."
            )
          );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type":
          "text/plain; charset=utf-8",
        "Cache-Control":
          "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });


  } catch (error: any) {
    console.error(
      "CHAT API ERROR:",
      error?.message || error
    );

    return Response.json(
      {
        error:
          error?.message ||
          "Internal Server Error",
      },
      {
        status: 500,
      }
    );
  }
}
