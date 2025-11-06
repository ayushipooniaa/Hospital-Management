import { GoogleGenerativeAI } from "@google/generative-ai";
import connectDB from "../../../../lib/mongodb";
import Patient from "../../models/Patient";
import Doctor from "../../models/Doctors"; // ✅ correct name
import Staff from "../../models/Staff";

export async function POST(req) {
  try {
    const { prompt } = await req.json();
    if (!prompt) {
      return Response.json({ error: "Prompt is required" }, { status: 400 });
    }

    // ✅ Step 1: Connect to MongoDB
    await connectDB();

    // ✅ Step 2: Initialize Gemini using API key
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is missing in environment variables");
    }

    const genAI = new GoogleGenerativeAI(apiKey);

    // ✅ Step 3: Classify schema type
    const classifyModel = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });
    const classifyResult = await classifyModel.generateContent(
      `Given this input: "${prompt}", reply with exactly one of these words only:
       "PatientSchema", "DoctorSchema", "StaffSchema", or "noThing".`
    );

    const schemaType = classifyResult.response.text().trim();
    console.log("🧠 Schema Type:", schemaType);

    if (schemaType === "noThing") {
      return Response.json({ output: "No valid schema detected" });
    }

    // ✅ Step 4: Extract JSON data
    const extractModel = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });
    const extractResult = await extractModel.generateContent(
      `Extract data for ${schemaType} in **valid JSON format** from this text:
       "${prompt}". Only include fields relevant to ${schemaType}.
       Make sure it's pure JSON (no markdown, no text before/after).`
    );

    const extractedText = extractResult.response.text().trim();
    console.log("🧩 Extracted Text:", extractedText);

    // ✅ Step 5: Safely parse JSON
    let parsedData;
    try {
      // Sometimes Gemini wraps JSON in ```json ... ```
      const cleaned = extractedText
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();

      parsedData = JSON.parse(cleaned);
    } catch (e) {
      console.error("❌ JSON Parse Error:", e);
      return Response.json({ error: "Invalid JSON returned by AI" }, { status: 500 });
    }

    // ✅ Step 6: Save to MongoDB
    let savedDoc;
    if (schemaType === "PatientSchema") savedDoc = await Patient.create(parsedData);
    else if (schemaType === "DoctorSchema") savedDoc = await Doctor.create(parsedData);
    else if (schemaType === "StaffSchema") savedDoc = await Staff.create(parsedData);
    else return Response.json({ output: "No valid schema detected" });

    // ✅ Step 7: Return success
    return Response.json({
      success: true,
      output: `Data saved successfully to ${schemaType}`,
      data: savedDoc,
    });
  } catch (error) {
    console.error("🚨 API Error:", error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}